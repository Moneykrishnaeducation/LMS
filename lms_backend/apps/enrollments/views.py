from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Q
from .emails import send_course_enrollment_email
from .models import Enrollment
from .serializers import EnrollmentSerializer


class EnrollmentViewSet(viewsets.ModelViewSet):
    queryset = Enrollment.objects.all().order_by('-enrolled_at')
    serializer_class = EnrollmentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Enrollment.objects.none()

        if user.is_staff or getattr(user, 'role', '') in ['admin', 'staff', 'instructor']:
            qs = Enrollment.objects.all().select_related(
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
        if course_id:
            qs = qs.filter(course_id=course_id)

        # Status filtering (?status=active)
        status_param = params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)

        # Search filtering (?search=react)
        search = params.get('search')
        if search:
            qs = qs.filter(
                Q(course__title__icontains=search) |
                Q(course__subtitle__icontains=search) |
                Q(course__category__name__icontains=search) |
                Q(student__first_name__icontains=search) |
                Q(student__last_name__icontains=search) |
                Q(student__email__icontains=search) |
                Q(student__username__icontains=search)
            )

        return qs.order_by('-enrolled_at')

    def perform_create(self, serializer):
        user = self.request.user
        student = user
        if user.is_staff or getattr(user, 'role', '') in ['admin', 'staff', 'instructor']:
            student_id = self.request.data.get('student_id') or self.request.data.get('student')
            if student_id:
                from django.contrib.auth import get_user_model
                UserModel = get_user_model()
                target_student = UserModel.objects.filter(id=student_id).first()
                if target_student:
                    student = target_student
        enrollment = serializer.save(student=student)
        send_course_enrollment_email(enrollment=enrollment)
        try:
            from apps.notifications.services import send_notification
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
                from apps.certificates.services import generate_certificate_for_enrollment
                generate_certificate_for_enrollment(instance)
            except Exception:
                pass

    @action(detail=True, methods=['post', 'patch'], url_path='reset-progress')
    def reset_progress(self, request, pk=None):
        enrollment = Enrollment.objects.filter(pk=pk).first() if pk else self.get_object()
        if not enrollment:
            return Response({'error': 'Enrollment not found'}, status=status.HTTP_404_NOT_FOUND)
        enrollment.progress_percentage = 0.00
        enrollment.status = 'active'
        enrollment.completed_at = None
        enrollment.save()
        try:
            from apps.learning_progress.models import LessonProgress
            LessonProgress.objects.filter(
                student=enrollment.student,
                lesson__section__course=enrollment.course
            ).delete()
        except Exception:
            pass
        return Response(EnrollmentSerializer(enrollment).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post', 'patch'], url_path='revoke')
    def revoke(self, request, pk=None):
        enrollment = Enrollment.objects.filter(pk=pk).first() if pk else self.get_object()
        if not enrollment:
            return Response({'error': 'Enrollment not found'}, status=status.HTTP_404_NOT_FOUND)
        enrollment.status = 'cancelled'
        enrollment.save()
        return Response(EnrollmentSerializer(enrollment).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post', 'patch'], url_path='reactivate')
    def reactivate(self, request, pk=None):
        enrollment = Enrollment.objects.filter(pk=pk).first() if pk else self.get_object()
        if not enrollment:
            return Response({'error': 'Enrollment not found'}, status=status.HTTP_404_NOT_FOUND)
        enrollment.status = 'active'
        enrollment.save()
        return Response(EnrollmentSerializer(enrollment).data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='tab-summary', permission_classes=[permissions.AllowAny])
    def tab_summary(self, request):
        """
        Returns real count metrics for all tabs (all, in_progress, completed).
        GET /api/v1/enrollments/enrollments/tab-summary/
        """
        user = request.user
        if not user or not user.is_authenticated:
            return Response({'all': 0, 'in_progress': 0, 'completed': 0})

        if user.is_staff or getattr(user, 'role', '') in ['admin', 'staff', 'instructor']:
            base_qs = Enrollment.objects.all()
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

    @action(detail=False, methods=['get'], url_path='tab_summary', permission_classes=[permissions.AllowAny])
    def tab_summary_alias(self, request):
        """Alias for tab_summary supporting underscore notation"""
        return self.tab_summary(request)

    @action(detail=False, methods=['get'], url_path='check', permission_classes=[permissions.AllowAny])
    def check(self, request):
        """
        Check if user is enrolled in a given course.
        GET /api/v1/enrollments/enrollments/check/?course_id=1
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
