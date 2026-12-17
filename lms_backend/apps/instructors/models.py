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


class InstructorProfile(models.Model):
    """Instructor-specific professional and operational profile."""
    id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='instructor_profile'
    )
    instructor_code = models.CharField(max_length=50, unique=True)
    qualification = models.CharField(max_length=200, blank=True)
    specialization = models.CharField(max_length=200, blank=True)
    years_experience = models.PositiveSmallIntegerField(default=0)
    biography = models.TextField(blank=True)
    status = models.CharField(max_length=30, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'instructor_profiles'
        verbose_name = 'Instructor Profile'
        verbose_name_plural = 'Instructor Profiles'

    def __str__(self):
        return f"{self.instructor_code} - {self.user.email}"
