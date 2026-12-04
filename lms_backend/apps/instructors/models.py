from django.conf import settings
from django.db import models


class StaffCourseAssignment(models.Model):
    ROLE_CHOICES = (
        ('instructor', 'Instructor'),
        ('assistant', 'Teaching Assistant'),
        ('grader', 'Grader'),
        ('reviewer', 'Reviewer'),
    )

    id = models.BigAutoField(primary_key=True)
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='assigned_courses')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='staff_assignments')
    assigned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='course_assignments_created')
    assignment_role = models.CharField(max_length=50, choices=ROLE_CHOICES, default='instructor')
    assigned_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=30, default='active')

    class Meta:
        db_table = 'staff_course_assignments'
        verbose_name = 'Staff Course Assignment'
        verbose_name_plural = 'Staff Course Assignments'

    def __str__(self):
        return f"{self.staff.email} assigned to {self.course.title} ({self.assignment_role})"
