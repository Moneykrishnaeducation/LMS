from django.conf import settings
from django.db import models


class StudentProfile(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='student_profile')
    student_code = models.CharField(max_length=50, unique=True)
    qualification = models.CharField(max_length=150, blank=True, null=True)
    occupation = models.CharField(max_length=150, blank=True, null=True)
    learning_goal = models.TextField(blank=True, null=True)
    registration_source = models.CharField(max_length=100, blank=True, null=True)
    status = models.CharField(max_length=30, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_profiles'
        verbose_name = 'Student Profile'
        verbose_name_plural = 'Student Profiles'

    def __str__(self):
        return f"{self.student_code} - {self.user.email}"


class StudentNote(models.Model):
    VISIBILITY_CHOICES = (
        ('private', 'Private'),
        ('staff_only', 'Staff Only'),
        ('student', 'Visible to Student'),
    )

    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='notes')
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='student_notes')
    note = models.TextField()
    visibility = models.CharField(max_length=20, choices=VISIBILITY_CHOICES, default='staff_only')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_notes'
        verbose_name = 'Student Note'
        verbose_name_plural = 'Student Notes'

    def __str__(self):
        return f"Note for {self.student.student_code} by {self.staff.email}"
