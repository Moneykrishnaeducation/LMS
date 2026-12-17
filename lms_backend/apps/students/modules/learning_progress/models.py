from django.conf import settings
from django.db import models


class LessonProgress(models.Model):
    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='lesson_progress')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, null=True, blank=True, related_name='lesson_progress')
    lesson_id = models.BigIntegerField()
    last_position_seconds = models.IntegerField(default=0)
    watched_seconds = models.IntegerField(default=0)
    is_completed = models.BooleanField(default=False)
    completed_at = models.DateTimeField(blank=True, null=True)
    last_accessed_at = models.DateTimeField(auto_now=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'lesson_progress'
        verbose_name = 'Lesson Progress'
        verbose_name_plural = 'Lesson Progresses'
        constraints = [
            models.UniqueConstraint(fields=['student', 'lesson_id'], name='unique_student_lesson_progress')
        ]
        indexes = [
            models.Index(fields=['student'], name='idx_lprogress_student'),
        ]

    def __str__(self):
        return f"{self.student.email} - Lesson {self.lesson_id}: {'Completed' if self.is_completed else 'In Progress'}"
