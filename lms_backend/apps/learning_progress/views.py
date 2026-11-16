from rest_framework import viewsets, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from .models import LessonProgress, CourseBookmark
from .serializers import LessonProgressSerializer, CourseBookmarkSerializer
from apps.lessons.models import CourseLesson
from apps.enrollments.models import Enrollment


class LessonProgressViewSet(viewsets.ModelViewSet):
    queryset = LessonProgress.objects.all()
    serializer_class = LessonProgressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return LessonProgress.objects.none()
        if user.is_staff or getattr(user, 'role', '') in ['admin', 'staff', 'instructor']:
            return LessonProgress.objects.all()
        return LessonProgress.objects.filter(student=user)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def toggle(self, request):
        enrollment_id = request.data.get('enrollment_id')
        lesson_id = request.data.get('lesson_id')

        if not lesson_id:
            return Response({'error': 'lesson_id is required'}, status=400)

        lesson = CourseLesson.objects.filter(id=lesson_id).first()
        if not lesson:
            return Response({'error': 'Lesson not found'}, status=404)

        duration = lesson.duration_seconds if (lesson.duration_seconds and lesson.duration_seconds > 0) else 1800
        progress, created = LessonProgress.objects.get_or_create(
            student=request.user,
            lesson=lesson,
            defaults={'is_completed': True, 'completed_at': timezone.now(), 'watched_seconds': duration}
        )
        if not created:
            progress.is_completed = not progress.is_completed
            progress.completed_at = timezone.now() if progress.is_completed else None
            if progress.is_completed and (not progress.watched_seconds or progress.watched_seconds == 0):
                progress.watched_seconds = duration
            progress.save()

        # Recalculate enrollment progress if enrollment_id provided or inferred
        enrollment = None
        if enrollment_id:
            enrollment = Enrollment.objects.filter(id=enrollment_id, student=request.user).first()
        elif hasattr(lesson, 'section') and hasattr(lesson.section, 'course'):
            enrollment = Enrollment.objects.filter(course=lesson.section.course, student=request.user).first()

        new_progress = 0.0
        if enrollment and enrollment.course:
            total_lessons = CourseLesson.objects.filter(section__course=enrollment.course).count()
            if total_lessons > 0:
                completed_count = LessonProgress.objects.filter(
                    student=request.user,
                    lesson__section__course=enrollment.course,
                    is_completed=True
                ).count()
                new_progress = round((completed_count / total_lessons) * 100, 2)
                enrollment.progress_percentage = new_progress
                if new_progress >= 100:
                    enrollment.status = 'completed'
                    if not enrollment.completed_at:
                        enrollment.completed_at = timezone.now()
                enrollment.save()

                if new_progress >= 100 or enrollment.status == 'completed':
                    try:
                        from apps.certificates.services import generate_certificate_for_enrollment
                        generate_certificate_for_enrollment(enrollment)
                    except Exception:
                        pass

        return Response({
            'completed': progress.is_completed,
            'newProgress': new_progress
        })


class CourseBookmarkViewSet(viewsets.ModelViewSet):
    queryset = CourseBookmark.objects.all()
    serializer_class = CourseBookmarkSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return CourseBookmark.objects.none()
        if user.is_staff or getattr(user, 'role', '') in ['admin', 'staff', 'instructor']:
            return CourseBookmark.objects.all()
        return CourseBookmark.objects.filter(student=user)


__all__ = ['LessonProgressViewSet', 'CourseBookmarkViewSet']
