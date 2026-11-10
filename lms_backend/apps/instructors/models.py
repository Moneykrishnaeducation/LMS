from django.conf import settings
from django.db import models


class InstructorProfile(models.Model):
    APPROVAL_CHOICES = (
        ('pending', 'Pending'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    )

    id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='instructor_profile')
    instructor_code = models.CharField(max_length=50, unique=True)
    specialization = models.CharField(max_length=200, blank=True, null=True)
    qualification = models.TextField(blank=True, null=True)
    experience_years = models.DecimalField(max_digits=4, decimal_places=1, default=0.0)
    hourly_rate = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    biography = models.TextField(blank=True, null=True)
    approval_status = models.CharField(max_length=30, choices=APPROVAL_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'instructor_profiles'
        verbose_name = 'Instructor Profile'
        verbose_name_plural = 'Instructor Profiles'

    def __str__(self):
        return f"{self.instructor_code} - {self.user.email}"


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
