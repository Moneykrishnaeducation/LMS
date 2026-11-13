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


class StudentDashboardView(APIView):
    """
    Dedicated Student Dashboard API endpoint.
    GET /api/v1/students/dashboard/
    Returns personalized stats, enrolled courses, upcoming live workshops, and earned certificates.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        user = request.user
        if not user.is_authenticated:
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
                },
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

        # 5. Recent active course to continue learning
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
            },
            'recent_course': recent_course,
            'enrollments': enrollments_data,
            'upcoming_live_classes': live_classes_data,
            'certificates': certificates_data,
        })


__all__ = ['StudentProfileViewSet', 'StudentNoteViewSet', 'StudentDashboardView']
