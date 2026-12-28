from datetime import timedelta
import re
from django.utils import timezone
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import viewsets, permissions, status
from rest_framework.permissions import BasePermission
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.decorators import action
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from django.db.models import Avg, Count, Q, Sum

from ..models import StudentProfile, StudentNote, StudentVerification, Notification
from ..serializers.students import StudentProfileSerializer, StudentNoteSerializer, StudentVerificationSerializer
from apps.accounts.accounts__emails import send_account_credentials_email
from apps.accounts.models import UserProfile
from apps.admin_operations.models import CourseAccessRequest, Referral
from apps.admin_operations.workflow_models import RewardTier, StarTransaction
from apps.admin.audit_logs__utils import log_audit_event
from apps.staff.models import Course, StaffCourseAssignment
from apps.students.models import Enrollment
from apps.students.serializers.enrollments import EnrollmentSerializer
from apps.staff.models import LiveClass
from apps.staff.serializers.live_classes import LiveClassSerializer
from apps.staff.models import Certificate
from apps.staff.serializers.certificates import CertificateSerializer
from apps.students.models import LessonProgress
from apps.roles_permissions.models import Role, UserRole
from apps.roles_permissions.roles_permissions__permissions import IsStaffOrAdmin, IsAccountManager, IsStudent, get_primary_role, is_staff_or_admin_user, is_account_manager_user, is_instructor_or_admin_user, is_admin_user

User = get_user_model()


_is_staff_or_admin = is_staff_or_admin_user


class StaffStudentPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        queryset = self.page.paginator.object_list
        summary = queryset.aggregate(
            course_enrollment_count=Count('user__enrollments', distinct=True),
            average_progress=Avg('user__enrollments__progress_percentage'),
        )
        return Response({
            'count': self.page.paginator.count,
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data,
            'stats': {
                'active_count': queryset.filter(status='active').count(),
                'course_enrollment_count': summary['course_enrollment_count'] or 0,
                'average_progress': round(float(summary['average_progress'] or 0)),
            },
        })



class IsStudentProfileOwnerOrAccountManager(BasePermission):
    message = "You may only edit your own student profile."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.is_active)

    def has_object_permission(self, request, view, obj):
        return is_account_manager_user(request.user) or obj.user_id == request.user.pk


class StudentProfileViewSet(viewsets.ModelViewSet):
    queryset = StudentProfile.objects.all()
    serializer_class = StudentProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = StaffStudentPagination

    def get_permissions(self):
        if self.action in ['create', 'create_student', 'destroy']:
            return [IsAccountManager()]
        if self.action in ['update', 'partial_update']:
            return [IsStudentProfileOwnerOrAccountManager()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return StudentProfile.objects.none()
        if is_admin_user(user):
            queryset = StudentProfile.objects.select_related('user').order_by('-created_at', '-id')
            search = self.request.query_params.get('search', '').strip()
            status_filter = self.request.query_params.get('status', '').strip()
            if search:
                queryset = queryset.filter(
                    Q(user__first_name__icontains=search)
                    | Q(user__last_name__icontains=search)
                    | Q(user__username__icontains=search)
                    | Q(user__email__icontains=search)
                ).distinct()
            if status_filter in ['active', 'inactive']:
                queryset = queryset.filter(status=status_filter)
            return queryset
        if is_instructor_or_admin_user(user):
            return StudentProfile.objects.filter(
                Q(user__enrollments__course__instructor=user) |
                Q(
                    user__enrollments__course__staff_assignments__staff=user,
                    user__enrollments__course__staff_assignments__status='active',
                )
            ).select_related('user').distinct()
        return StudentProfile.objects.filter(user=user).select_related('user')

    @action(detail=False, methods=['post'], url_path='create-student', permission_classes=[IsAccountManager])
    def create_student(self, request):
        if not is_account_manager_user(request.user):
            return Response(
                {'detail': 'Only staff or administrators can create student accounts.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        data = request.data
        email = (data.get('email') or '').strip().lower()
        first_name = (data.get('first_name') or '').strip()
        last_name = (data.get('last_name') or '').strip()
        raw_username = (data.get('username') or '').strip()
        password = data.get('password') or ''
        phone = (data.get('phone') or '').strip() or None
        qualification = (data.get('qualification') or '').strip() or None
        student_status = (data.get('status') or 'active').strip().lower()
        if student_status not in ['active', 'inactive']:
            student_status = 'active'
        course_id = data.get('course_id') or None

        if not email:
            return Response({'error': 'Email address is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if not first_name:
            return Response({'error': 'First name is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if not last_name:
            return Response({'error': 'Last name is required.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            validate_password(password)
        except DjangoValidationError as exc:
            return Response({'error': ' '.join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(email__iexact=email).exists():
            return Response({'error': 'A user with this email address already exists.'}, status=status.HTTP_400_BAD_REQUEST)

        base_username = re.sub(r'[^a-zA-Z0-9_.-]', '', raw_username or email.split('@')[0]) or 'student'
        username = base_username
        suffix = 1
        while User.objects.filter(username__iexact=username).exists():
            username = f"{base_username}{suffix}"
            suffix += 1

        course_obj = None
        if course_id:
            course_obj = Course.objects.filter(id=course_id).first()
            if not course_obj:
                return Response({'error': 'Selected course could not be found.'}, status=status.HTTP_400_BAD_REQUEST)
            if not is_admin_user(request.user) and not (
                course_obj.instructor_id == request.user.id or
                StaffCourseAssignment.objects.filter(
                    staff=request.user, course=course_obj, status='active'
                ).exists()
            ):
                return Response(
                    {'error': 'You can only enrol a newly created student in a course assigned to you.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

        with transaction.atomic():
            student_user = User.objects.create_user(
                email=email,
                username=username,
                password=password,
                first_name=first_name,
                last_name=last_name,
                phone=phone,
                is_staff=False,
                is_superuser=False,
                is_active=(student_status == 'active'),
            )
            UserProfile.objects.get_or_create(user=student_user)

            student_role, _ = Role.objects.get_or_create(
                code='STUDENT',
                defaults={'name': 'Student', 'description': 'LMS student access', 'is_active': True},
            )
            if not student_role.is_active:
                raise ValidationError({'role': 'The Student role is inactive. Contact an administrator.'})
            UserRole.objects.get_or_create(user=student_user, role=student_role)

            student_profile = StudentProfile.objects.create(
                user=student_user,
                student_code=f"STU-{student_user.id:04d}",
                qualification=qualification,
                registration_source='staff_created',
                status=student_status,
            )

            if course_obj:
                Enrollment.objects.get_or_create(
                    student=student_user,
                    course=course_obj,
                    defaults={'status': 'active'},
                )

            log_audit_event(
                action='STUDENT_CREATED',
                module='students',
                user=request.user,
                request=request,
                object_type='StudentProfile',
                object_id=str(student_profile.id),
                new_values={
                    'email': student_user.email,
                    'student_code': student_profile.student_code,
                    'course_id': course_obj.id if course_obj else None,
                },
            )

        email_sent, email_error = send_account_credentials_email(
            user=student_user,
            password=password,
            role='student',
            course_title=course_obj.title if course_obj else None,
        )

        response_data = dict(StudentProfileSerializer(student_profile).data)
        response_data['email_sent'] = email_sent
        response_data['email_error'] = email_error
        return Response(response_data, status=status.HTTP_201_CREATED)


class StudentNoteViewSet(viewsets.ModelViewSet):
    queryset = StudentNote.objects.all()
    serializer_class = StudentNoteSerializer
    permission_classes = [IsStaffOrAdmin]

    def get_queryset(self):
        user = self.request.user
        qs = StudentNote.objects.select_related('student', 'student__user', 'staff')
        if is_admin_user(user):
            return qs
        if is_instructor_or_admin_user(user):
            return qs.filter(
                Q(student__user__enrollments__course__instructor=user) |
                Q(
                    student__user__enrollments__course__staff_assignments__staff=user,
                    student__user__enrollments__course__staff_assignments__status='active',
                )
            ).distinct()
        return qs.none()

    def perform_create(self, serializer):
        user = self.request.user
        student_profile = serializer.validated_data.get('student')
        if not is_admin_user(user) and not (
            student_profile.user.enrollments.filter(course__instructor=user).exists() or
            student_profile.user.enrollments.filter(
                course__staff_assignments__staff=user,
                course__staff_assignments__status='active',
            ).exists()
        ):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('You can only add notes for students enrolled in your courses.')
        serializer.save(staff=user)


def _lesson_duration_for_progress(prog, course_lesson_map):
    course = prog.course
    if course:
        _, les = course.find_lesson(prog.lesson_id)
        if les:
            return int(les.get('duration_seconds') or 0)
    return course_lesson_map.get(prog.lesson_id, 0)


def _build_lesson_duration_map():
    d_map = {}
    for sec_list in Course.objects.values_list('sections', flat=True):
        for sec in (sec_list or []):
            for les in (sec.get('lessons') or []):
                lid = les.get('id')
                if lid is not None:
                    d_map[lid] = int(les.get('duration_seconds') or 0)
    return d_map


def _compute_student_telemetry(user):
    days_names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    today = timezone.now().date()
    start_of_week = today - timedelta(days=today.weekday())
    duration_map = _build_lesson_duration_map()

    # Weekly Activity (Monday through Sunday)
    weekly_activity = []
    weekly_total_seconds = 0
    daily_seconds_list = []
    for i in range(7):
        d = start_of_week + timedelta(days=i)
        progs = LessonProgress.objects.filter(
            student=user
        ).filter(
            Q(updated_at__date=d) | Q(completed_at__date=d) | Q(last_accessed_at__date=d)
        ).select_related('course')

        day_sec = 0
        for p in progs:
            if p.watched_seconds and p.watched_seconds > 0:
                day_sec += p.watched_seconds
            elif p.is_completed:
                day_sec += _lesson_duration_for_progress(p, duration_map)
            elif p.last_position_seconds > 0:
                day_sec += p.last_position_seconds
            else:
                day_sec += 0

        daily_seconds_list.append(day_sec)
        weekly_total_seconds += day_sec

    max_sec = max(daily_seconds_list) if max(daily_seconds_list) > 0 else 1
    for i in range(7):
        d = start_of_week + timedelta(days=i)
        sec = daily_seconds_list[i]
        day_name = days_names[d.weekday()]
        day_hours = round(sec / 3600, 1)
        raw_pct = round((sec / max_sec) * 100) if max_sec > 1 else 0
        pct = max(14, raw_pct) if sec > 0 else 4
        height_str = f"{pct}%"
        weekly_activity.append({
            'day': day_name,
            'date': d.isoformat(),
            'hours': day_hours,
            'height': height_str
        })

    weekly_study_hours = round(weekly_total_seconds / 3600, 1)

    # Streak Days (consecutive days with activity)
    streak_days = 0
    curr = today
    while True:
        active = LessonProgress.objects.filter(
            student=user
        ).filter(
            Q(updated_at__date=curr) | Q(completed_at__date=curr) | Q(last_accessed_at__date=curr)
        ).exists()
        if active:
            streak_days += 1
            curr -= timedelta(days=1)
        elif curr == today:
            curr -= timedelta(days=1)
            active_yest = LessonProgress.objects.filter(
                student=user
            ).filter(
                Q(updated_at__date=curr) | Q(completed_at__date=curr) | Q(last_accessed_at__date=curr)
            ).exists()
            if active_yest:
                streak_days += 1
                curr -= timedelta(days=1)
            else:
                break
        else:
            break

    return {
        'weekly_activity': weekly_activity,
        'weekly_study_hours': weekly_study_hours,
        'streak_days': streak_days
    }


class StudentDashboardView(APIView):
    """
    Dedicated Student Dashboard API endpoint.
    GET /student/dashboard/
    Returns personalized stats, enrolled courses, upcoming live workshops, and earned certificates.
    """
    permission_classes = [permissions.IsAuthenticated, IsStudent]

    def get(self, request):
        user = request.user
        days_names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        today = timezone.now().date()
        start_of_week = today - timedelta(days=today.weekday())

        if not user.is_authenticated:
            empty_week = [
                {'day': days_names[(start_of_week + timedelta(days=i)).weekday()], 'hours': 0, 'height': '4%'}
                for i in range(7)
            ]
            return Response({
                'user': None,
                'stats': {
                    'total_enrolled': 0,
                    'in_progress': 0,
                    'completed': 0,
                    'certificates_count': 0,
                    'live_classes_count': 0,
                    'average_progress': 0,
                    'completed_lessons_count': 0,
                    'study_hours': 0,
                    'streak_days': 0,
                    'weekly_study_hours': 0,
                    'pending_course_requests': 0,
                    'referrals_count': 0,
                    'star_balance': 0,
                    'unread_notifications': 0,
                    'premium_tier': 'Standard',
                    'is_premium': False,
                },
                'weekly_activity': empty_week,
                'recent_course': None,
                'enrollments': [],
                'upcoming_live_classes': [],
                'certificates': [],
                'reward_tier': None,
                'next_reward_tier': None,
                'stars_to_next_tier': 0,
            })

        # 1. Enrollments
        enrollments_qs = Enrollment.objects.filter(student=user).select_related(
            'course', 'course__category', 'course__instructor'
        ).order_by('-enrolled_at')
        enrollments_data = EnrollmentSerializer(enrollments_qs, many=True).data

        total_enrolled = len(enrollments_data)
        completed_count = sum(
            1 for e in enrollments_data 
            if (float(e.get('progress_percentage') or 0)) >= 100 or e.get('status') == 'completed'
        )
        in_progress_count = total_enrolled - completed_count

        avg_progress = 0
        if total_enrolled > 0:
            avg_progress = round(
                sum(
                    100.0 if e.get('status') == 'completed' else min(100.0, float(e.get('progress_percentage') or 0))
                    for e in enrollments_data
                ) / total_enrolled, 
                1
            )

        # 2. Upcoming registered live classes
        live_classes_qs = LiveClass.objects.filter(
            participants__student=user,
            participants__status='registered'
        ).select_related('course', 'instructor').order_by('scheduled_start')
        live_classes_data = LiveClassSerializer(live_classes_qs, many=True, context={'request': request}).data

        # 3. Certificates (Auto-issue if eligible completed enrollments exist)
        try:
            from apps.staff.certificates__services import auto_issue_eligible_certificates
            auto_issue_eligible_certificates(student=user)
        except Exception:
            pass
        certificates_qs = Certificate.objects.filter(student=user, status__in=['approved', 'issued']).select_related('course', 'student', 'course__instructor').order_by('-issued_at')
        certificates_data = CertificateSerializer(certificates_qs, many=True).data

        # 4. Learning progress telemetry
        duration_map = _build_lesson_duration_map()
        completed_lessons = LessonProgress.objects.filter(student=user, is_completed=True).count()
        all_progs = LessonProgress.objects.filter(student=user).select_related('course')
        total_seconds = 0
        for p in all_progs:
            if p.watched_seconds and p.watched_seconds > 0:
                total_seconds += p.watched_seconds
            elif p.is_completed:
                total_seconds += _lesson_duration_for_progress(p, duration_map)
            elif p.last_position_seconds > 0:
                total_seconds += p.last_position_seconds
        study_hours = round(total_seconds / 3600, 1)

        # 5. Weekly telemetry and streak
        telemetry = _compute_student_telemetry(user)

        # 6. Student engagement: requests, referrals, rewards and notifications
        pending_course_requests = CourseAccessRequest.objects.filter(student_user_id=user.pk, status__in=("pending", "under_review", "needs_info")).count()
        referral_count = Referral.objects.filter(referrer_user_id=user.pk).count()
        star_balance = StarTransaction.objects.filter(student_user_id=user.pk).aggregate(total=Sum("points_delta"))["total"] or 0
        current_reward_tier = RewardTier.objects.filter(is_active=True, minimum_stars__lte=star_balance).order_by("-minimum_stars", "sort_order").first()
        next_reward_tier = RewardTier.objects.filter(is_active=True, minimum_stars__gt=star_balance).order_by("minimum_stars", "sort_order").first()
        unread_notifications = Notification.objects.filter(user=user, is_read=False).count()

        # 7. Recent active course to continue learning
        recent_course = None
        in_progress_list = [e for e in enrollments_data if (float(e.get('progress_percentage') or 0)) < 100]
        if in_progress_list:
            recent_course = in_progress_list[0]
        elif enrollments_data:
            recent_course = enrollments_data[0]

        return Response({
            'user': {
                'id': user.id,
                'email': user.email,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'username': user.username,
                'is_verified': bool(user.is_verified),
                'role': get_primary_role(user),
            },
            'stats': {
                'total_enrolled': total_enrolled,
                'in_progress': in_progress_count,
                'completed': completed_count,
                'certificates_count': len(certificates_data),
                'live_classes_count': len(live_classes_data),
                'average_progress': avg_progress,
                'completed_lessons_count': completed_lessons,
                'study_hours': study_hours,
                'streak_days': telemetry['streak_days'],
                'weekly_study_hours': telemetry['weekly_study_hours'],
                'pending_course_requests': pending_course_requests,
                'referrals_count': referral_count,
                'star_balance': star_balance,
                'unread_notifications': unread_notifications,
                'premium_tier': current_reward_tier.name if current_reward_tier else 'Standard',
                'is_premium': bool(current_reward_tier and current_reward_tier.minimum_stars > 0),
            },
            'weekly_activity': telemetry['weekly_activity'],
            'recent_course': recent_course,
            'enrollments': enrollments_data,
            'upcoming_live_classes': live_classes_data,
            'certificates': certificates_data,
            'reward_tier': ({'code': current_reward_tier.code, 'name': current_reward_tier.name, 'minimum_stars': current_reward_tier.minimum_stars, 'benefits': current_reward_tier.benefits} if current_reward_tier else None),
            'next_reward_tier': ({'code': next_reward_tier.code, 'name': next_reward_tier.name, 'minimum_stars': next_reward_tier.minimum_stars, 'benefits': next_reward_tier.benefits} if next_reward_tier else None),
            'stars_to_next_tier': max(0, next_reward_tier.minimum_stars - star_balance) if next_reward_tier else 0,
        })


class StudentProgressView(APIView):
    """
    Dedicated endpoint for student progress and learning telemetry.
    GET /student/progress/
    Returns streak, weekly study breakdown, overall completion metrics, and course-by-course status.
    """
    permission_classes = [permissions.IsAuthenticated, IsStudent]

    def get(self, request):
        user = request.user
        days_names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        today = timezone.now().date()
        start_of_week = today - timedelta(days=today.weekday())

        if not user.is_authenticated:
            empty_week = [
                {'day': days_names[(start_of_week + timedelta(days=i)).weekday()], 'hours': 0, 'height': '4%'}
                for i in range(7)
            ]
            return Response({
                'stats': {
                    'total_enrolled': 0,
                    'in_progress': 0,
                    'completed': 0,
                    'average_progress': 0,
                    'completed_lessons_count': 0,
                    'study_hours': 0,
                    'streak_days': 0,
                    'weekly_study_hours': 0,
                },
                'weekly_activity': empty_week,
                'course_progress': []
            })

        # Auto-issue certificates for completed enrollments
        try:
            from apps.staff.certificates__services import auto_issue_eligible_certificates
            auto_issue_eligible_certificates(student=user)
        except Exception:
            pass

        enrollments = Enrollment.objects.filter(student=user).select_related(
            'course', 'course__category', 'course__instructor'
        ).order_by('-enrolled_at')

        course_progress_list = []
        for enr in enrollments:
            course = enr.course
            if not course:
                continue
            total_lessons = course.total_lessons_count()
            completed_lessons = LessonProgress.objects.filter(
                student=user,
                course=course,
                is_completed=True
            ).count()
            sorted_sections = sorted(course.sections or [], key=lambda s: (s.get('sort_order') or 0, s.get('id') or 0))
            first_lesson_id = None
            for sec in sorted_sections:
                sorted_lessons = sorted(sec.get('lessons') or [], key=lambda l: (l.get('sort_order') or 0, l.get('id') or 0))
                if sorted_lessons:
                    first_lesson_id = sorted_lessons[0].get('id')
                    break
            last_progress = LessonProgress.objects.filter(
                student=user,
                course=course
            ).order_by('-last_accessed_at').first()
            has_cert = Certificate.objects.filter(student=user, course=course, status__in=['approved', 'issued']).exists()

            raw_progress = float(enr.progress_percentage or 0)
            if enr.status == 'completed' or raw_progress >= 100:
                prog_percent = 100.0
                if total_lessons > 0:
                    completed_lessons = total_lessons
            elif total_lessons > 0:
                if completed_lessons > 0:
                    prog_percent = round((completed_lessons / total_lessons) * 100, 1)
                elif raw_progress > 0:
                    prog_percent = raw_progress
                    completed_lessons = max(1, round((raw_progress / 100) * total_lessons))
                else:
                    prog_percent = 0.0
            else:
                prog_percent = raw_progress

            is_completed = prog_percent >= 100 or enr.status == 'completed'
            status_val = 'completed' if is_completed else ('in_progress' if prog_percent > 0 else (enr.status or 'active'))

            course_progress_list.append({
                'enrollment_id': enr.id,
                'course_id': course.id,
                'course_title': course.title,
                'course_slug': course.slug,
                'course_thumbnail': course.thumbnail or '',
                'category_name': course.category.name if course.category else 'General',
                'enrolled_at': enr.enrolled_at,
                'progress_percentage': prog_percent,
                'status': status_val,
                'total_lessons': total_lessons,
                'completed_lessons': completed_lessons,
                'first_lesson_id': first_lesson_id,
                'last_accessed_at': last_progress.last_accessed_at.isoformat() if last_progress and last_progress.last_accessed_at else None,
                'has_certificate': has_cert,
            })

        total_enrolled = len(course_progress_list)
        completed_count = sum(1 for c in course_progress_list if c['progress_percentage'] >= 100 or c['status'] == 'completed')
        in_progress_count = total_enrolled - completed_count
        avg_progress = round(sum(c['progress_percentage'] for c in course_progress_list) / total_enrolled, 1) if total_enrolled > 0 else 0

        duration_map = _build_lesson_duration_map()
        completed_lessons_count = LessonProgress.objects.filter(student=user, is_completed=True).count()
        all_progs = LessonProgress.objects.filter(student=user).select_related('course')
        total_seconds = 0
        for p in all_progs:
            if p.watched_seconds and p.watched_seconds > 0:
                total_seconds += p.watched_seconds
            elif p.is_completed:
                total_seconds += _lesson_duration_for_progress(p, duration_map)
            elif p.last_position_seconds > 0:
                total_seconds += p.last_position_seconds
        study_hours = round(total_seconds / 3600, 1)

        telemetry = _compute_student_telemetry(user)

        return Response({
            'stats': {
                'total_enrolled': total_enrolled,
                'in_progress': in_progress_count,
                'completed': completed_count,
                'average_progress': avg_progress,
                'completed_lessons_count': completed_lessons_count,
                'study_hours': study_hours,
                'streak_days': telemetry['streak_days'],
                'weekly_study_hours': telemetry['weekly_study_hours'],
            },
            'weekly_activity': telemetry['weekly_activity'],
            'course_progress': course_progress_list
        })


class StudentVerificationViewSet(viewsets.ModelViewSet):
    queryset = StudentVerification.objects.all().select_related('user', 'reviewed_by')
    serializer_class = StudentVerificationSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return StudentVerification.objects.none()
        if is_account_manager_user(user):
            qs = StudentVerification.objects.all().select_related('user', 'reviewed_by')
            status_param = self.request.query_params.get('status')
            if status_param and status_param != 'all':
                qs = qs.filter(status=status_param)
            search_param = self.request.query_params.get('search')
            if search_param:
                qs = qs.filter(
                    Q(user__email__icontains=search_param) |
                    Q(user__first_name__icontains=search_param) |
                    Q(user__last_name__icontains=search_param) |
                    Q(id_proof_number__icontains=search_param)
                )
            return qs
        return StudentVerification.objects.filter(user=user).select_related('user', 'reviewed_by')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user, status='pending')

    def create(self, request, *args, **kwargs):
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)

        if 'id_proof_file' in request.FILES:
            data['id_proof_file'] = request.FILES['id_proof_file']
        if 'address_proof_file' in request.FILES:
            data['address_proof_file'] = request.FILES['address_proof_file']
        
        # Check if user already has an active pending or rejected verification
        existing = StudentVerification.objects.filter(user=request.user, status='pending').first()
        if not existing:
            existing = StudentVerification.objects.filter(user=request.user, status='rejected').first()

        if existing:
            serializer = self.get_serializer(existing, data=data, partial=True)
            serializer.is_valid(raise_exception=True)
            updated = serializer.save(status='pending', rejection_reason=None, reviewed_by=None, reviewed_at=None)
            return Response(self.get_serializer(updated).data, status=status.HTTP_200_OK)

        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'])
    def my_status(self, request):
        user = request.user
        latest = StudentVerification.objects.filter(user=user).first()
        if not latest:
            return Response({
                'is_verified': user.is_verified,
                'status': 'verified' if user.is_verified else 'unverified',
                'verification': None
            })
        serializer = self.get_serializer(latest)
        return Response({
            'is_verified': user.is_verified,
            'status': 'verified' if user.is_verified else latest.status,
            'verification': serializer.data
        })

    @action(detail=True, methods=['post'], permission_classes=[IsAccountManager])
    def approve(self, request, pk=None):
        if not is_account_manager_user(request.user):
            return Response({'detail': 'Only administrators can approve verification requests.'}, status=status.HTTP_403_FORBIDDEN)
        
        verification = self.get_object()
        verification.status = 'approved'
        verification.admin_notes = request.data.get('admin_notes', verification.admin_notes or 'Approved by Administrator')
        verification.rejection_reason = None
        verification.reviewed_by = request.user
        verification.reviewed_at = timezone.now()
        verification.save()

        # Update the target user's is_verified flag
        target_user = verification.user
        target_user.is_verified = True
        target_user.save(update_fields=['is_verified'])

        try:
            from apps.students.notifications__services import send_notification
            send_notification(
                target_user,
                title='Identity & Address Verification Approved',
                message='Your KYC ID and residential address documents have been approved by the admin team.',
                notification_type='verification',
                reference_type='verification',
                reference_id=verification.id,
            )
        except Exception:
            pass

        # Update user profile address if available
        try:
            profile = getattr(target_user, 'profile', None)
            if profile:
                if verification.residential_address:
                    profile.address = verification.residential_address
                if verification.city:
                    profile.city = verification.city
                if verification.state:
                    profile.state = verification.state
                if verification.country:
                    profile.country = verification.country
                if verification.postal_code:
                    profile.postal_code = verification.postal_code
                profile.save()
        except Exception:
            pass

        serializer = self.get_serializer(verification)
        return Response({
            'message': 'Student identity and address verification approved successfully.',
            'verification': serializer.data
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], permission_classes=[IsAccountManager])
    def reject(self, request, pk=None):
        if not is_account_manager_user(request.user):
            return Response({'detail': 'Only administrators can reject verification requests.'}, status=status.HTTP_403_FORBIDDEN)
        
        verification = self.get_object()
        reason = request.data.get('rejection_reason', 'Uploaded documents do not meet verification criteria. Please provide clearer proofs.')
        verification.status = 'rejected'
        verification.rejection_reason = reason
        verification.admin_notes = request.data.get('admin_notes', '')
        verification.reviewed_by = request.user
        verification.reviewed_at = timezone.now()
        verification.save()

        # Update the target user's is_verified flag
        target_user = verification.user
        target_user.is_verified = False
        target_user.save(update_fields=['is_verified'])

        try:
            from apps.students.notifications__services import send_notification
            send_notification(
                target_user,
                title='Verification Update Required',
                message=f"Your KYC verification request needs attention: {reason}",
                notification_type='verification',
                reference_type='verification',
                reference_id=verification.id,
            )
        except Exception:
            pass

        serializer = self.get_serializer(verification)
        return Response({
            'message': 'Student identity verification request rejected.',
            'verification': serializer.data
        }, status=status.HTTP_200_OK)


__all__ = [
    'StudentProfileViewSet', 
    'StudentNoteViewSet', 
    'StudentDashboardView', 
    'StudentProgressView',
    'StudentVerificationViewSet'
]
