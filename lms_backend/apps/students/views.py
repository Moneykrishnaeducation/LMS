from datetime import timedelta
from django.utils import timezone
from rest_framework import viewsets, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.db.models import Sum

from .models import StudentProfile, StudentNote
from .serializers import StudentProfileSerializer, StudentNoteSerializer
from apps.enrollments.models import Enrollment
from apps.enrollments.serializers import EnrollmentSerializer
from apps.live_classes.models import LiveClass
from apps.live_classes.serializers import LiveClassSerializer
from apps.certificates.models import Certificate
from apps.certificates.serializers import CertificateSerializer
from apps.learning_progress.models import LessonProgress
from apps.lessons.models import CourseLesson


class StudentProfileViewSet(viewsets.ModelViewSet):
    queryset = StudentProfile.objects.all()
    serializer_class = StudentProfileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return StudentProfile.objects.none()
        if user.is_staff or getattr(user, 'role', '') in ['admin', 'staff']:
            return StudentProfile.objects.all()
        return StudentProfile.objects.filter(user=user)


class StudentNoteViewSet(viewsets.ModelViewSet):
    queryset = StudentNote.objects.all()
    serializer_class = StudentNoteSerializer
    permission_classes = [permissions.IsAuthenticated]


def _compute_student_telemetry(user):
    days_names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    today = timezone.now().date()
    start_of_week = today - timedelta(days=today.weekday())

    # Weekly Activity (Monday through Sunday)
    weekly_activity = []
    weekly_total_seconds = 0
    daily_seconds_list = []
    for i in range(7):
        d = start_of_week + timedelta(days=i)
        sec = LessonProgress.objects.filter(
            student=user,
            updated_at__date=d
        ).aggregate(Sum('watched_seconds'))['watched_seconds__sum'] or 0
        daily_seconds_list.append(sec)
        weekly_total_seconds += sec

    max_sec = max(daily_seconds_list) if max(daily_seconds_list) > 0 else 1
    for i in range(7):
        d = start_of_week + timedelta(days=i)
        sec = daily_seconds_list[i]
        day_name = days_names[d.weekday()]
        day_hours = round(sec / 3600, 1)
        pct = round((sec / max_sec) * 100) if max_sec > 1 else 0
        height_str = f"{pct}%" if sec > 0 else "4%"
        weekly_activity.append({
            'day': day_name,
            'date': d.isoformat(),
            'hours': day_hours,
            'height': height_str
        })

    weekly_study_hours = round(weekly_total_seconds / 3600, 1)

    # Streak Days
    streak_days = 0
    curr = today
    while True:
        active = LessonProgress.objects.filter(student=user, updated_at__date=curr).exists()
        if active:
            streak_days += 1
            curr -= timedelta(days=1)
        elif curr == today:
            curr -= timedelta(days=1)
            active_yest = LessonProgress.objects.filter(student=user, updated_at__date=curr).exists()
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
    GET /api/v1/students/dashboard/
    Returns personalized stats, enrolled courses, upcoming live workshops, and earned certificates.
    """
    permission_classes = [permissions.AllowAny]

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
                },
                'weekly_activity': empty_week,
                'recent_course': None,
                'enrollments': [],
                'upcoming_live_classes': [],
                'certificates': [],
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
                sum(float(e.get('progress_percentage') or 0) for e in enrollments_data) / total_enrolled, 
                1
            )

        # 2. Upcoming registered live classes
        live_classes_qs = LiveClass.objects.filter(
            participants__student=user,
            participants__status='registered'
        ).select_related('course', 'instructor').order_by('scheduled_start')
        live_classes_data = LiveClassSerializer(live_classes_qs, many=True, context={'request': request}).data

        # 3. Certificates
        certificates_qs = Certificate.objects.filter(student=user).select_related('course', 'student', 'course__instructor').order_by('-issued_at')
        certificates_data = CertificateSerializer(certificates_qs, many=True).data

        # 4. Learning progress telemetry
        completed_lessons = LessonProgress.objects.filter(student=user, is_completed=True).count()
        total_seconds = LessonProgress.objects.filter(student=user).aggregate(Sum('watched_seconds'))['watched_seconds__sum'] or 0
        study_hours = round(total_seconds / 3600, 1)

        # 5. Weekly telemetry and streak
        telemetry = _compute_student_telemetry(user)

        # 6. Recent active course to continue learning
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
                'role': 'admin' if user.is_superuser else ('instructor' if user.is_staff else 'student'),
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
            },
            'weekly_activity': telemetry['weekly_activity'],
            'recent_course': recent_course,
            'enrollments': enrollments_data,
            'upcoming_live_classes': live_classes_data,
            'certificates': certificates_data,
        })


class StudentProgressView(APIView):
    """
    Dedicated endpoint for student progress and learning telemetry.
    GET /api/v1/students/progress/
    Returns streak, weekly study breakdown, overall completion metrics, and course-by-course status.
    """
    permission_classes = [permissions.AllowAny]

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

        enrollments = Enrollment.objects.filter(student=user).select_related(
            'course', 'course__category', 'course__instructor'
        ).order_by('-enrolled_at')

        course_progress_list = []
        for enr in enrollments:
            course = enr.course
            if not course:
                continue
            total_lessons = CourseLesson.objects.filter(section__course=course).count()
            completed_lessons = LessonProgress.objects.filter(
                student=user,
                lesson__section__course=course,
                is_completed=True
            ).count()
            first_lesson = CourseLesson.objects.filter(section__course=course).order_by('section__sort_order', 'sort_order').first()
            last_progress = LessonProgress.objects.filter(
                student=user,
                lesson__section__course=course
            ).order_by('-last_accessed_at').first()
            has_cert = Certificate.objects.filter(student=user, course=course).exists()

            course_progress_list.append({
                'enrollment_id': enr.id,
                'course_id': course.id,
                'course_title': course.title,
                'course_slug': course.slug,
                'course_thumbnail': course.thumbnail or '',
                'category_name': course.category.name if course.category else 'General',
                'enrolled_at': enr.enrolled_at,
                'progress_percentage': float(enr.progress_percentage or 0),
                'status': enr.status,
                'total_lessons': total_lessons,
                'completed_lessons': completed_lessons,
                'first_lesson_id': first_lesson.id if first_lesson else None,
                'last_accessed_at': last_progress.last_accessed_at.isoformat() if last_progress and last_progress.last_accessed_at else None,
                'has_certificate': has_cert,
            })

        total_enrolled = len(course_progress_list)
        completed_count = sum(1 for c in course_progress_list if c['progress_percentage'] >= 100 or c['status'] == 'completed')
        in_progress_count = total_enrolled - completed_count
        avg_progress = round(sum(c['progress_percentage'] for c in course_progress_list) / total_enrolled, 1) if total_enrolled > 0 else 0

        completed_lessons_count = LessonProgress.objects.filter(student=user, is_completed=True).count()
        total_seconds = LessonProgress.objects.filter(student=user).aggregate(Sum('watched_seconds'))['watched_seconds__sum'] or 0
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


__all__ = ['StudentProfileViewSet', 'StudentNoteViewSet', 'StudentDashboardView', 'StudentProgressView']
