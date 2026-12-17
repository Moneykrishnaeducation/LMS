from django.db import models


class Quiz(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='quizzes')
    lesson_id = models.BigIntegerField(null=True, blank=True)
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    total_marks = models.DecimalField(max_digits=8, decimal_places=2, default=100.00)
    pass_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=50.00)
    duration_minutes = models.IntegerField(default=30)
    attempts_allowed = models.IntegerField(default=1)
    shuffle_questions = models.BooleanField(default=False)
    questions = models.JSONField(default=list, blank=True)
    attempts = models.JSONField(default=list, blank=True)
    status = models.CharField(max_length=30, default='published')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'quizzes'
        verbose_name = 'Quiz'
        verbose_name_plural = 'Quizzes'

    def __str__(self):
        return f"{self.course.title} - {self.title}"
