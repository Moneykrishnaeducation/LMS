from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from django.db.models import Avg, CharField, Q
from django.db.models.functions import Cast
from ..enrollments__emails import send_course_enrollment_email
from ..models import Enrollment
from apps.staff.models import StaffCourseAssignment
from ..serializers.enrollments import EnrollmentSerializer
from apps.roles_permissions.roles_permissions__permissions import IsStaffOrAdmin, IsStudent, IsAccountManager, is_staff_or_admin_user, is_account_manager_user, is_instructor_or_admin_user, is_admin_user


_is_admin_or_staff_user = is_staff_or_admin_user


class EnrollmentPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        payload = {
            'count': self.page.paginator.count,
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data,
        }
        request = getattr(self, 'request', None)
        params = (getattr(request, 'query_params', None) or getattr(request, 'GET', {})) if request else {}
        if str(params.get('include_stats', '')).lower() in ('1', 'true') and is_account_manager_user(getattr(request, 'user', None)):
            base_qs = self.page.paginator.object_list
            avg_prog = base_qs.aggregate(avg=Avg('progress_percentage'))['avg']
            payload['stats'] = {
                'total_count': base_qs.count(),
                'active_count': base_qs.filter(status='active').count(),
                'completed_count': base_qs.filter(Q(status='completed') | Q(progress_percentage__gte=100)).count(),
                'cancelled_count': base_qs.filter(status='cancelled').count(),
                'avg_progress': round(float(avg_prog or 0)),
            }
        return Response(payload)


class EnrollmentViewSet(viewsets.ModelViewSet):
    queryset = Enrollment.objects.all().order_by('-enrolled_at', '-id')
    serializer_class = EnrollmentSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = EnrollmentPagination

    def get_permissions(self):
        if self.action == 'create':
            return [(IsStudent | IsAccountManager)()]
        if self.action in ['reset_progress', 'revoke', 'reactivate', 'destroy', 'update', 'partial_update']:
            return [IsStaffOrAdmin()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Enrollment.objects.none()

        if is_admin_user(user):
            qs = Enrollment.objects.all().select_related(
                'course', 'course__category', 'course__instructor', 'student'
            )
        elif is_instructor_or_admin_user(user):
            qs = Enrollment.objects.filter(
                Q(course__instructor=user) |
                Q(course__staff_assignments__staff=user, course__staff_assignments__status='active')
            ).distinct().select_related(
                'course', 'course__category', 'course__instructor', 'student'
            )
        else:
            qs = Enrollment.objects.filter(student=user).select_related(
                'course', 'course__category', 'course__instructor', 'student'
            )

        params = getattr(self.request, 'query_params', None) or getattr(self.request, 'GET', {})

        # Tab-based filtering (?tab=all | ?tab=in_progress | ?tab=completed)
        tab = str(params.get('tab', 'all')).lower()
        if tab == 'in_progress':
            qs = qs.filter(progress_percentage__lt=100).exclude(status__in=['cancelled', 'completed'])
        elif tab == 'completed':
            qs = qs.filter(Q(progress_percentage__gte=100) | Q(status='completed'))

        # Course filtering (?course=1 or ?course_id=1)
        course_id = params.get('course') or params.get('course_id')
        if course_id and str(course_id) != 'all':
            qs = qs.filter(course_id=course_id)

        # Status filtering (?status=active)
        status_param = params.get('status')
        if status_param and str(status_param) != 'all':
            qs = qs.filter(status=status_param)

        # Search filtering (?search=react)
        search = (params.get('search') or '').strip()
        if search:
            qs = qs.annotate(student_id_str=Cast('student_id', output_field=CharField())).filter(
                Q(course__title__icontains=search) |
                Q(course__subtitle__icontains=search) |
                Q(course__category__name__icontains=search) |
                Q(student__first_name__icontains=search) |
                Q(student__last_name__icontains=search) |
                Q(student__email__icontains=search) |
                Q(student__username__icontains=search) |
                Q(student_id_str__icontains=search)
            )

        # Sorting (?sort_by=newest|oldest|progress-high|progress-low|student)
        sort_by = (params.get('sort_by') or 'newest').strip()
        if sort_by == 'oldest':
            return qs.order_by('enrolled_at', 'id')
        if sort_by == 'progress-high':
            return qs.order_by('-progress_percentage', '-enrolled_at', '-id')
        if sort_by == 'progress-low':
            return qs.order_by('progress_percentage', '-enrolled_at', '-id')
        if sort_by == 'student':
            return qs.order_by('student__first_name', 'student__last_name', 'student__username', '-enrolled_at')

        return qs.order_by('-enrolled_at', '-id')

    def perform_create(self, serializer):
        user = self.request.user
        student = user
        course = serializer.validated_data.get('course')
        if not course:
            raise ValidationError({'course_id': 'A course is required.'})

        if is_account_manager_user(user):
            if not is_admin_user(user) and not (
                course.instructor_id == user.id or
                StaffCourseAssignment.objects.filter(
                    staff=user, course=course, status='active'
                ).exists()
            ):
                raise ValidationError({'course_id': 'You can only manage enrollments for courses assigned to you.'})
            student_id = self.request.data.get('student_id') or self.request.data.get('student')
            if student_id:
                from django.contrib.auth import get_user_model
                UserModel = get_user_model()
                student = UserModel.objects.filter(id=student_id, is_active=True).first()
                if not student:
                    raise ValidationError({'student_id': 'The selected student does not exist or is inactive.'})
                if not is_admin_user(user) and not Enrollment.objects.filter(
                    student=student
                ).filter(
                    Q(course__instructor=user) |
                    Q(course__staff_assignments__staff=user, course__staff_assignments__status='active')
                ).exists() and student != user:
                    raise ValidationError({'student_id': 'You can only manage learners connected to your assigned courses.'})
            enrollment = serializer.save(student=student)
        else:
            if course.status != 'published' or course.approval_status != 'approved':
                raise ValidationError({'course_id': 'Only approved and published courses can be enrolled in.'})
            if float(course.price or 0) > 0:
                raise ValidationError({'course_id': 'Paid courses require a verified payment before enrollment.'})
            enrollment = serializer.save(
                student=user,
                status='active',
                progress_percentage=0,
                completed_at=None,
                started_at=None,
                order_id=None,
                expiry_date=None,
            )
        send_course_enrollment_email(enrollment=enrollment)
        try:
            from apps.students.notifications__services import send_notification
            send_notification(
                enrollment.student,
                title=f"Enrolled in {enrollment.course.title}",
                message=f"You are now enrolled in '{enrollment.course.title}'. Start learning anytime from My Courses.",
                notification_type='enrollment',
                reference_type='course',
                reference_id=enrollment.course_id,
            )
        except Exception:
            pass

    def perform_update(self, serializer):
        instance = serializer.save()
        if instance.status == 'completed' or float(instance.progress_percentage or 0) >= 100:
            try:
                from apps.staff.certificates__services import generate_certificate_for_enrollment
                generate_certificate_for_enrollment(instance)
            except Exception:
                pass

    @action(detail=True, methods=['post', 'patch'], url_path='reset-progress', permission_classes=[IsStaffOrAdmin])
    def reset_progress(self, request, pk=None):
        enrollment = self.get_queryset().filter(pk=pk).first() if pk else self.get_object()
        if not enrollment:
            return Response({'error': 'Enrollment not found'}, status=status.HTTP_404_NOT_FOUND)
        enrollment.progress_percentage = 0.00
        enrollment.status = 'active'
        enrollment.completed_at = None
        enrollment.save()
        try:
            from apps.students.models import LessonProgress
            LessonProgress.objects.filter(
                student=enrollment.student,
                course=enrollment.course
            ).delete()
        except Exception:
            pass
        return Response(EnrollmentSerializer(enrollment).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post', 'patch'], url_path='revoke', permission_classes=[IsStaffOrAdmin])
    def revoke(self, request, pk=None):
        enrollment = self.get_queryset().filter(pk=pk).first() if pk else self.get_object()
        if not enrollment:
            return Response({'error': 'Enrollment not found'}, status=status.HTTP_404_NOT_FOUND)
        enrollment.status = 'cancelled'
        enrollment.save()
        return Response(EnrollmentSerializer(enrollment).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post', 'patch'], url_path='reactivate', permission_classes=[IsStaffOrAdmin])
    def reactivate(self, request, pk=None):
        enrollment = self.get_queryset().filter(pk=pk).first() if pk else self.get_object()
        if not enrollment:
            return Response({'error': 'Enrollment not found'}, status=status.HTTP_404_NOT_FOUND)
        enrollment.status = 'active'
        enrollment.save()
        return Response(EnrollmentSerializer(enrollment).data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='tab-summary', permission_classes=[permissions.IsAuthenticated])
    def tab_summary(self, request):
        """
        Returns real count metrics for all tabs (all, in_progress, completed).
        GET /student/enrollments/enrollments/tab-summary/
        """
        user = request.user
        if not user or not user.is_authenticated:
            return Response({'all': 0, 'in_progress': 0, 'completed': 0})

        if is_account_manager_user(user):
            base_qs = Enrollment.objects.all()
        elif is_instructor_or_admin_user(user):
            base_qs = Enrollment.objects.filter(course__instructor=user)
        else:
            base_qs = Enrollment.objects.filter(student=user)

        all_count = base_qs.count()
        completed_count = base_qs.filter(
            Q(progress_percentage__gte=100) | Q(status='completed')
        ).count()
        in_progress_count = all_count - completed_count

        return Response({
            'all': all_count,
            'in_progress': in_progress_count,
            'completed': completed_count
        })

    @action(detail=False, methods=['get'], url_path='tab_summary', permission_classes=[permissions.IsAuthenticated])
    def tab_summary_alias(self, request):
        """Alias for tab_summary supporting underscore notation"""
        return self.tab_summary(request)

    @action(detail=False, methods=['get'], url_path='check', permission_classes=[permissions.IsAuthenticated])
    def check(self, request):
        """
        Check if user is enrolled in a given course.
        GET /student/enrollments/enrollments/check/?course_id=1
        """
        user = request.user
        course_id = request.query_params.get('course_id') or request.query_params.get('course')
        if not course_id:
            return Response({'error': 'course_id parameter is required'}, status=status.HTTP_400_BAD_REQUEST)

        if not user or not user.is_authenticated:
            return Response({'is_enrolled': False, 'enrollment': None})

        enrollment = Enrollment.objects.filter(student=user, course_id=course_id).select_related(
            'course', 'course__category', 'course__instructor'
        ).first()

        if enrollment:
            return Response({
                'is_enrolled': True,
                'enrollment': EnrollmentSerializer(enrollment).data
            })
        return Response({'is_enrolled': False, 'enrollment': None})


__all__ = ['EnrollmentViewSet']
