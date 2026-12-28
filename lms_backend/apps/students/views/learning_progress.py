from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response\nfrom django.db.models import Q
from django.utils import timezone
from ..models import LessonProgress
from ..serializers.learning_progress import LessonProgressSerializer
from apps.staff.models import Course
from apps.students.models import Enrollment
from apps.roles_permissions.roles_permissions__permissions import is_staff_or_admin_user, is_account_manager_user, is_instructor_or_admin_user, is_admin_user


class LessonProgressViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = LessonProgress.objects.all()
    serializer_class = LessonProgressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return LessonProgress.objects.none()
        if is_admin_user(user):
            return LessonProgress.objects.all()
        if is_instructor_or_admin_user(user):
            return LessonProgress.objects.filter(
                Q(course__instructor=user) |
                Q(course__staff_assignments__staff=user, course__staff_assignments__status='active')
            ).distinct()
        return LessonProgress.objects.filter(student=user)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def toggle(self, request):
        enrollment_id = request.data.get('enrollment_id')
        lesson_id = request.data.get('lesson_id')

        if not lesson_id:
            return Response({'error': 'lesson_id is required'}, status=400)

        matched_course = None
        matched_lesson = None
        for c in Course.objects.all().only('id', 'sections'):
            _, les = c.find_lesson(lesson_id)
            if les:
                matched_course = c
                matched_lesson = les
                break

        if not matched_lesson or not matched_course:
            return Response({'error': 'Lesson not found'}, status=404)
        if not is_staff_or_admin_user(request.user):
            if matched_course.approval_status != 'approved' or not matched_lesson.get('is_published', True):
                return Response({'error': 'This lesson is not available.'}, status=status.HTTP_404_NOT_FOUND)

        enrollment = None
        if enrollment_id:
            enrollment = Enrollment.objects.filter(
                id=enrollment_id,
                student=request.user,
                course=matched_course,
            ).first()
            if not enrollment:
                return Response({'error': 'Enrollment does not belong to this course or user.'}, status=status.HTTP_404_NOT_FOUND)
        else:
            enrollment = Enrollment.objects.filter(
                course=matched_course,
                student=request.user,
            ).first()

        if not enrollment and matched_course.access_type != 'free' and not matched_lesson.get('is_preview', False) and not is_staff_or_admin_user(request.user):
            return Response({'error': 'An active course enrollment is required to update lesson progress.'}, status=status.HTTP_403_FORBIDDEN)
        if enrollment and enrollment.status not in ('active', 'completed'):
            return Response({'error': 'This enrollment is not active.'}, status=status.HTTP_403_FORBIDDEN)

        try:
            raw_dur = int(matched_lesson.get('duration_seconds') or 0)
        except (TypeError, ValueError):
            raw_dur = 0
        duration = raw_dur if raw_dur > 0 else 1800
        progress, created = LessonProgress.objects.get_or_create(
            student=request.user,
            lesson_id=int(lesson_id),
            defaults={
                'course': matched_course,
                'is_completed': True,
                'completed_at': timezone.now(),
                'watched_seconds': duration,
            },
        )
        if not created:
            progress.course = matched_course
            progress.is_completed = not progress.is_completed
            progress.completed_at = timezone.now() if progress.is_completed else None
            if progress.is_completed and (not progress.watched_seconds or progress.watched_seconds == 0):
                progress.watched_seconds = duration
            progress.save()

        new_progress = 0.0
        if enrollment and enrollment.course:
            total_lessons = enrollment.course.total_lessons_count()
            if total_lessons > 0:
                completed_count = LessonProgress.objects.filter(
                    student=request.user,
                    course=enrollment.course,
                    is_completed=True,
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
                        from apps.staff.certificates__services import generate_certificate_for_enrollment
                        generate_certificate_for_enrollment(enrollment)
                    except Exception:
                        pass

        return Response({
            'completed': progress.is_completed,
            'newProgress': new_progress,
        })


class CourseBookmarkViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated]

    def list(self, request):
        user = request.user
        if not user.is_authenticated:
            return Response([])
        is_priv = is_account_manager_user(user)
        items = []
        for c in Course.objects.all().only('id', 'bookmarks'):
            for b in (c.bookmarks or []):
                if is_priv or b.get('student') == user.id:
                    items.append(b)
        return Response(items)


__all__ = ['LessonProgressViewSet', 'CourseBookmarkViewSet']
