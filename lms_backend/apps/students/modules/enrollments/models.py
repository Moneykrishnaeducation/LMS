from django.conf import settings
from django.db import models


class Enrollment(models.Model):
    STATUS_CHOICES = (
        ('active', 'Active'),
        ('completed', 'Completed'),
        ('expired', 'Expired'),
        ('cancelled', 'Cancelled'),
    )

    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='enrollments')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='enrollments')
    order_id = models.BigIntegerField(null=True, blank=True)
    enrolled_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(blank=True, null=True)
    completed_at = models.DateTimeField(blank=True, null=True)
    expiry_date = models.DateTimeField(blank=True, null=True)
    progress_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=0.00)
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='active')

    class Meta:
        db_table = 'enrollments'
        verbose_name = 'Enrollment'
        verbose_name_plural = 'Enrollments'
        constraints = [
            models.UniqueConstraint(fields=['student', 'course'], name='unique_student_course_enrollment')
        ]
        indexes = [
            models.Index(fields=['student'], name='idx_enrollment_student'),
            models.Index(fields=['course'], name='idx_enrollment_course'),
        ]

    def save(self, *args, **kwargs):
        if self.progress_percentage is not None and float(self.progress_percentage) < 100 and self.status == 'completed':
            self.status = 'active'
            self.completed_at = None
        elif self.status == 'completed' and (self.progress_percentage is None or float(self.progress_percentage) < 100):
            self.progress_percentage = 100.00
        elif self.progress_percentage is not None and float(self.progress_percentage) >= 100 and self.status in ['active', 'in_progress']:
            self.status = 'completed'
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.student.email} in {self.course.title} ({self.status})"
