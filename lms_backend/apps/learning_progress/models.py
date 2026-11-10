from django.conf import settings
from django.db import models


class LessonProgress(models.Model):
    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='lesson_progress')
    lesson = models.ForeignKey('lessons.CourseLesson', on_delete=models.CASCADE, related_name='student_progress')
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
            models.UniqueConstraint(fields=['student', 'lesson'], name='unique_student_lesson_progress')
        ]
        indexes = [
            models.Index(fields=['student'], name='idx_lprogress_student'),
        ]

    def __str__(self):
        return f"{self.student.email} - Lesson {self.lesson.title}: {'Completed' if self.is_completed else 'In Progress'}"


class CourseBookmark(models.Model):
    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='bookmarks')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='bookmarks')
    lesson = models.ForeignKey('lessons.CourseLesson', on_delete=models.SET_NULL, null=True, blank=True, related_name='bookmarks')
    note = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'course_bookmarks'
        verbose_name = 'Course Bookmark'
        verbose_name_plural = 'Course Bookmarks'

    def __str__(self):
        return f"Bookmark by {self.student.email} in {self.course.title}"
