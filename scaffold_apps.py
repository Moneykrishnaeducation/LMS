"""
Scaffolder script to generate complete Django models, serializers, views, admin, and urls
for all 29 apps and 66 core tables of the LMS Backend platform.
"""

import os
from pathlib import Path

BASE_DIR = Path("D:/LMS/lms_backend")
APPS_DIR = BASE_DIR / "apps"

APPS_CONFIG = {
    "accounts": {
        "verbose_name": "Accounts Management",
        "models_code": '''from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    def create_user(self, email, username, password=None, **extra_fields):
        if not email:
            raise ValueError('Email address is required')
        if not username:
            raise ValueError('Username is required')
        email = self.normalize_email(email)
        user = self.model(email=email, username=username, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(self, email, username, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)
        extra_fields.setdefault('is_verified', True)
        return self.create_user(email, username, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    GENDER_CHOICES = (
        ('male', 'Male'),
        ('female', 'Female'),
        ('other', 'Other'),
        ('prefer_not_to_say', 'Prefer not to say'),
    )

    id = models.BigAutoField(primary_key=True)
    email = models.EmailField(max_length=255, unique=True, db_index=True)
    username = models.CharField(max_length=150, unique=True)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=20, blank=True, null=True)
    profile_image = models.CharField(max_length=500, blank=True, null=True)
    date_of_birth = models.DateField(blank=True, null=True)
    gender = models.CharField(max_length=20, choices=GENDER_CHOICES, blank=True, null=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_verified = models.BooleanField(default=False)
    is_staff = models.BooleanField(default=False)
    is_superuser = models.BooleanField(default=False)
    last_login = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username', 'first_name', 'last_name']

    class Meta:
        db_table = 'users'
        verbose_name = 'User'
        verbose_name_plural = 'Users'
        indexes = [
            models.Index(fields=['email'], name='idx_users_email'),
            models.Index(fields=['is_active'], name='idx_users_active'),
        ]

    def __str__(self):
        return f"{self.email} ({self.get_full_name()})"

    def get_full_name(self):
        return f"{self.first_name} {self.last_name}".strip()


class UserProfile(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    bio = models.TextField(blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    country = models.CharField(max_length=100, blank=True, null=True)
    postal_code = models.CharField(max_length=20, blank=True, null=True)
    website = models.CharField(max_length=255, blank=True, null=True)
    linkedin_url = models.CharField(max_length=255, blank=True, null=True)
    timezone = models.CharField(max_length=100, default='UTC')
    language = models.CharField(max_length=20, default='en')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'user_profiles'
        verbose_name = 'User Profile'
        verbose_name_plural = 'User Profiles'

    def __str__(self):
        return f"Profile of {self.user.email}"
''',
    },
    "authentication": {
        "verbose_name": "Authentication & Sessions",
        "models_code": '''from django.conf import settings
from django.db import models


class UserSession(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='sessions')
    session_token_hash = models.CharField(max_length=255)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    user_agent = models.TextField(blank=True, null=True)
    device_name = models.CharField(max_length=150, blank=True, null=True)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'user_sessions'
        verbose_name = 'User Session'
        verbose_name_plural = 'User Sessions'

    def __str__(self):
        return f"Session {self.id} for {self.user.email}"


class EmailVerification(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='email_verifications')
    token_hash = models.CharField(max_length=255)
    expires_at = models.DateTimeField()
    verified_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'email_verifications'
        verbose_name = 'Email Verification'
        verbose_name_plural = 'Email Verifications'

    def __str__(self):
        return f"Email Verification for {self.user.email}"


class PasswordResetToken(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='password_reset_tokens')
    token_hash = models.CharField(max_length=255)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'password_reset_tokens'
        verbose_name = 'Password Reset Token'
        verbose_name_plural = 'Password Reset Tokens'

    def __str__(self):
        return f"Reset token for {self.user.email}"
''',
    },
    "roles_permissions": {
        "verbose_name": "Roles & Permissions",
        "models_code": '''from django.conf import settings
from django.db import models


class Role(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=100)
    code = models.CharField(max_length=50, unique=True)
    description = models.TextField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'roles'
        verbose_name = 'Role'
        verbose_name_plural = 'Roles'

    def __str__(self):
        return f"{self.name} ({self.code})"


class Permission(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=150)
    code = models.CharField(max_length=100, unique=True)
    module = models.CharField(max_length=100)
    description = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'permissions'
        verbose_name = 'Permission'
        verbose_name_plural = 'Permissions'

    def __str__(self):
        return f"{self.code} - {self.name}"


class RolePermission(models.Model):
    id = models.BigAutoField(primary_key=True)
    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name='role_permissions')
    permission = models.ForeignKey(Permission, on_delete=models.CASCADE, related_name='role_permissions')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'role_permissions'
        verbose_name = 'Role Permission'
        verbose_name_plural = 'Role Permissions'
        constraints = [
            models.UniqueConstraint(fields=['role', 'permission'], name='unique_role_permission')
        ]

    def __str__(self):
        return f"{self.role.code} -> {self.permission.code}"


class UserRole(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='user_roles')
    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name='user_roles')
    assigned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_roles')
    assigned_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        db_table = 'user_roles'
        verbose_name = 'User Role'
        verbose_name_plural = 'User Roles'
        constraints = [
            models.UniqueConstraint(fields=['user', 'role'], name='unique_user_role')
        ]

    def __str__(self):
        return f"{self.user.email} as {self.role.code}"
''',
    },
    "organizations": {
        "verbose_name": "Organizations",
        "models_code": '''from django.conf import settings
from django.db import models


class Organization(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=200, unique=True)
    logo = models.CharField(max_length=500, blank=True, null=True)
    email = models.CharField(max_length=255, blank=True, null=True)
    phone = models.CharField(max_length=20, blank=True, null=True)
    website = models.CharField(max_length=255, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=30, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'organizations'
        verbose_name = 'Organization'
        verbose_name_plural = 'Organizations'

    def __str__(self):
        return self.name


class OrganizationUser(models.Model):
    id = models.BigAutoField(primary_key=True)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='members')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='organization_memberships')
    designation = models.CharField(max_length=100, blank=True, null=True)
    joined_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=30, default='active')

    class Meta:
        db_table = 'organization_users'
        verbose_name = 'Organization User'
        verbose_name_plural = 'Organization Users'
        constraints = [
            models.UniqueConstraint(fields=['organization', 'user'], name='unique_organization_user')
        ]

    def __str__(self):
        return f"{self.user.email} at {self.organization.name}"
''',
    },
    "students": {
        "verbose_name": "Students Management",
        "models_code": '''from django.conf import settings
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
''',
    },
    "staff": {
        "verbose_name": "Staff Management",
        "models_code": '''from django.conf import settings
from django.db import models


class StaffProfile(models.Model):
    EMPLOYMENT_CHOICES = (
        ('full_time', 'Full Time'),
        ('part_time', 'Part Time'),
        ('contract', 'Contract'),
    )

    id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='staff_profile')
    employee_code = models.CharField(max_length=50, unique=True)
    department = models.CharField(max_length=100, blank=True, null=True)
    designation = models.CharField(max_length=100, blank=True, null=True)
    joining_date = models.DateField(blank=True, null=True)
    employment_type = models.CharField(max_length=50, choices=EMPLOYMENT_CHOICES, default='full_time')
    manager = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='subordinates')
    status = models.CharField(max_length=30, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'staff_profiles'
        verbose_name = 'Staff Profile'
        verbose_name_plural = 'Staff Profiles'

    def __str__(self):
        return f"{self.employee_code} - {self.user.email}"
''',
    },
    "instructors": {
        "verbose_name": "Instructors Management",
        "models_code": '''from django.conf import settings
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
''',
    },
    "courses": {
        "verbose_name": "Course Management",
        "models_code": '''from django.conf import settings
from django.db import models


class CourseCategory(models.Model):
    id = models.BigAutoField(primary_key=True)
    parent = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='subcategories')
    name = models.CharField(max_length=150)
    slug = models.SlugField(max_length=180, unique=True)
    description = models.TextField(blank=True, null=True)
    image = models.CharField(max_length=500, blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'course_categories'
        verbose_name = 'Course Category'
        verbose_name_plural = 'Course Categories'

    def __str__(self):
        return self.name


class Course(models.Model):
    LEVEL_CHOICES = (
        ('beginner', 'Beginner'),
        ('intermediate', 'Intermediate'),
        ('advanced', 'Advanced'),
        ('all_levels', 'All Levels'),
    )
    ACCESS_CHOICES = (
        ('free', 'Free'),
        ('paid', 'Paid'),
        ('membership', 'Membership'),
    )
    STATUS_CHOICES = (
        ('draft', 'Draft'),
        ('pending', 'Pending'),
        ('published', 'Published'),
        ('rejected', 'Rejected'),
        ('archived', 'Archived'),
    )

    id = models.BigAutoField(primary_key=True)
    category = models.ForeignKey(CourseCategory, on_delete=models.SET_NULL, null=True, blank=True, related_name='courses')
    instructor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='courses_instructed')
    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    subtitle = models.CharField(max_length=500, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    thumbnail = models.CharField(max_length=500, blank=True, null=True)
    preview_video = models.CharField(max_length=500, blank=True, null=True)
    course_level = models.CharField(max_length=50, choices=LEVEL_CHOICES, default='beginner')
    language = models.CharField(max_length=50, default='English')
    duration_minutes = models.IntegerField(default=0)
    price = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    discount_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    access_type = models.CharField(max_length=30, choices=ACCESS_CHOICES, default='paid')
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='draft', db_index=True)
    approval_status = models.CharField(max_length=30, default='draft')
    published_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'courses'
        verbose_name = 'Course'
        verbose_name_plural = 'Courses'
        indexes = [
            models.Index(fields=['status'], name='idx_courses_status'),
            models.Index(fields=['category'], name='idx_courses_category'),
        ]

    def __str__(self):
        return self.title
''',
    },
    "lessons": {
        "verbose_name": "Lessons & Sections",
        "models_code": '''from django.db import models


class CourseSection(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='sections')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    sort_order = models.IntegerField(default=0)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'course_sections'
        verbose_name = 'Course Section'
        verbose_name_plural = 'Course Sections'
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f"{self.course.title} - Section: {self.title}"


class CourseLesson(models.Model):
    LESSON_TYPES = (
        ('video', 'Video'),
        ('text', 'Text'),
        ('pdf', 'PDF'),
        ('audio', 'Audio'),
        ('quiz', 'Quiz'),
        ('live', 'Live'),
    )

    id = models.BigAutoField(primary_key=True)
    section = models.ForeignKey(CourseSection, on_delete=models.CASCADE, related_name='lessons')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    lesson_type = models.CharField(max_length=30, choices=LESSON_TYPES, default='video')
    video_url = models.CharField(max_length=1000, blank=True, null=True)
    content = models.TextField(blank=True, null=True)
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    duration_seconds = models.IntegerField(default=0)
    sort_order = models.IntegerField(default=0)
    is_preview = models.BooleanField(default=False)
    is_downloadable = models.BooleanField(default=False)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'course_lessons'
        verbose_name = 'Course Lesson'
        verbose_name_plural = 'Course Lessons'
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f"{self.section.title} - Lesson: {self.title}"


class CourseResource(models.Model):
    id = models.BigAutoField(primary_key=True)
    lesson = models.ForeignKey(CourseLesson, on_delete=models.CASCADE, related_name='resources')
    title = models.CharField(max_length=255)
    file_url = models.CharField(max_length=1000)
    file_type = models.CharField(max_length=50, blank=True, null=True)
    file_size = models.BigIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'course_resources'
        verbose_name = 'Course Resource'
        verbose_name_plural = 'Course Resources'

    def __str__(self):
        return self.title
''',
    },
    "enrollments": {
        "verbose_name": "Enrollments",
        "models_code": '''from django.conf import settings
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

    def __str__(self):
        return f"{self.student.email} in {self.course.title} ({self.status})"
''',
    },
    "learning_progress": {
        "verbose_name": "Learning Progress & Bookmarks",
        "models_code": '''from django.conf import settings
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
''',
    },
    "assignments": {
        "verbose_name": "Assignments Management",
        "models_code": '''from django.conf import settings
from django.db import models


class Assignment(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='assignments')
    lesson = models.ForeignKey('lessons.CourseLesson', on_delete=models.SET_NULL, null=True, blank=True, related_name='assignments')
    instructor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='created_assignments')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    total_marks = models.DecimalField(max_digits=8, decimal_places=2, default=100.00)
    passing_marks = models.DecimalField(max_digits=8, decimal_places=2, default=40.00)
    due_date = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=30, default='published')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'assignments'
        verbose_name = 'Assignment'
        verbose_name_plural = 'Assignments'

    def __str__(self):
        return f"{self.course.title} - {self.title}"


class AssignmentSubmission(models.Model):
    id = models.BigAutoField(primary_key=True)
    assignment = models.ForeignKey(Assignment, on_delete=models.CASCADE, related_name='submissions')
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='assignment_submissions')
    submission_text = models.TextField(blank=True, null=True)
    submitted_file = models.CharField(max_length=1000, blank=True, null=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
    marks_obtained = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    feedback = models.TextField(blank=True, null=True)
    graded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='graded_assignments')
    graded_at = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=30, default='submitted')

    class Meta:
        db_table = 'assignment_submissions'
        verbose_name = 'Assignment Submission'
        verbose_name_plural = 'Assignment Submissions'

    def __str__(self):
        return f"Submission by {self.student.email} for {self.assignment.title}"


class AssignmentSubmissionFile(models.Model):
    id = models.BigAutoField(primary_key=True)
    submission = models.ForeignKey(AssignmentSubmission, on_delete=models.CASCADE, related_name='files')
    file_name = models.CharField(max_length=255)
    file_url = models.CharField(max_length=1000)
    file_size = models.BigIntegerField(default=0)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'assignment_submission_files'
        verbose_name = 'Assignment Submission File'
        verbose_name_plural = 'Assignment Submission Files'

    def __str__(self):
        return self.file_name
''',
    },
    "quizzes": {
        "verbose_name": "Quiz & Examination",
        "models_code": '''from django.conf import settings
from django.db import models


class Quiz(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='quizzes')
    lesson = models.ForeignKey('lessons.CourseLesson', on_delete=models.SET_NULL, null=True, blank=True, related_name='quizzes')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    total_marks = models.DecimalField(max_digits=8, decimal_places=2, default=100.00)
    pass_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=50.00)
    duration_minutes = models.IntegerField(default=30)
    attempts_allowed = models.IntegerField(default=1)
    shuffle_questions = models.BooleanField(default=False)
    status = models.CharField(max_length=30, default='published')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'quizzes'
        verbose_name = 'Quiz'
        verbose_name_plural = 'Quizzes'

    def __str__(self):
        return f"{self.course.title} - {self.title}"


class QuizQuestion(models.Model):
    TYPE_CHOICES = (
        ('mcq', 'Single Choice'),
        ('multiple_select', 'Multiple Select'),
        ('true_false', 'True/False'),
        ('short_answer', 'Short Answer'),
        ('essay', 'Essay'),
    )

    id = models.BigAutoField(primary_key=True)
    quiz = models.ForeignKey(Quiz, on_delete=models.CASCADE, related_name='questions')
    question_text = models.TextField()
    question_type = models.CharField(max_length=30, choices=TYPE_CHOICES, default='mcq')
    marks = models.DecimalField(max_digits=8, decimal_places=2, default=1.00)
    explanation = models.TextField(blank=True, null=True)
    sort_order = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'quiz_questions'
        verbose_name = 'Quiz Question'
        verbose_name_plural = 'Quiz Questions'
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f"Q: {self.question_text[:50]}"


class QuizOption(models.Model):
    id = models.BigAutoField(primary_key=True)
    question = models.ForeignKey(QuizQuestion, on_delete=models.CASCADE, related_name='options')
    option_text = models.TextField()
    is_correct = models.BooleanField(default=False)
    sort_order = models.IntegerField(default=0)

    class Meta:
        db_table = 'quiz_options'
        verbose_name = 'Quiz Option'
        verbose_name_plural = 'Quiz Options'
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f"Opt: {self.option_text[:30]} ({self.is_correct})"


class QuizAttempt(models.Model):
    id = models.BigAutoField(primary_key=True)
    quiz = models.ForeignKey(Quiz, on_delete=models.CASCADE, related_name='attempts')
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='quiz_attempts')
    attempt_number = models.IntegerField(default=1)
    started_at = models.DateTimeField(auto_now_add=True)
    submitted_at = models.DateTimeField(blank=True, null=True)
    score = models.DecimalField(max_digits=8, decimal_places=2, default=0.00)
    percentage = models.DecimalField(max_digits=5, decimal_places=2, default=0.00)
    passed = models.BooleanField(default=False)
    status = models.CharField(max_length=30, default='in_progress')

    class Meta:
        db_table = 'quiz_attempts'
        verbose_name = 'Quiz Attempt'
        verbose_name_plural = 'Quiz Attempts'

    def __str__(self):
        return f"Attempt {self.attempt_number} by {self.student.email} on {self.quiz.title}"


class QuizAnswer(models.Model):
    id = models.BigAutoField(primary_key=True)
    attempt = models.ForeignKey(QuizAttempt, on_delete=models.CASCADE, related_name='answers')
    question = models.ForeignKey(QuizQuestion, on_delete=models.CASCADE, related_name='answers')
    selected_option = models.ForeignKey(QuizOption, on_delete=models.SET_NULL, null=True, blank=True, related_name='answers')
    answer_text = models.TextField(blank=True, null=True)
    marks_awarded = models.DecimalField(max_digits=8, decimal_places=2, default=0.00)
    is_correct = models.BooleanField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'quiz_answers'
        verbose_name = 'Quiz Answer'
        verbose_name_plural = 'Quiz Answers'

    def __str__(self):
        return f"Answer for Q{self.question.id} in Attempt {self.attempt.id}"
''',
    },
    "certificates": {
        "verbose_name": "Certificates Management",
        "models_code": '''from django.conf import settings
from django.db import models


class CertificateTemplate(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=150)
    template_file = models.CharField(max_length=500, blank=True, null=True)
    design_config = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'certificate_templates'
        verbose_name = 'Certificate Template'
        verbose_name_plural = 'Certificate Templates'

    def __str__(self):
        return self.name


class Certificate(models.Model):
    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='certificates')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='certificates')
    template = models.ForeignKey(CertificateTemplate, on_delete=models.SET_NULL, null=True, blank=True, related_name='issued_certificates')
    certificate_number = models.CharField(max_length=100, unique=True)
    certificate_url = models.CharField(max_length=1000, blank=True, null=True)
    issued_at = models.DateTimeField(auto_now_add=True)
    verification_code = models.CharField(max_length=100, unique=True)
    status = models.CharField(max_length=30, default='issued')

    class Meta:
        db_table = 'certificates'
        verbose_name = 'Certificate'
        verbose_name_plural = 'Certificates'

    def __str__(self):
        return f"Certificate {self.certificate_number} for {self.student.email}"
''',
    },
    "live_classes": {
        "verbose_name": "Live Classes",
        "models_code": '''from django.conf import settings
from django.db import models


class LiveClass(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='live_classes')
    instructor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='hosted_live_classes')
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    meeting_provider = models.CharField(max_length=50, default='zoom')
    meeting_url = models.CharField(max_length=1000, blank=True, null=True)
    scheduled_start = models.DateTimeField()
    scheduled_end = models.DateTimeField()
    recording_url = models.CharField(max_length=1000, blank=True, null=True)
    status = models.CharField(max_length=30, default='scheduled')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'live_classes'
        verbose_name = 'Live Class'
        verbose_name_plural = 'Live Classes'

    def __str__(self):
        return f"{self.title} ({self.course.title})"


class LiveClassParticipant(models.Model):
    id = models.BigAutoField(primary_key=True)
    live_class = models.ForeignKey(LiveClass, on_delete=models.CASCADE, related_name='participants')
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='live_class_participations')
    joined_at = models.DateTimeField(blank=True, null=True)
    left_at = models.DateTimeField(blank=True, null=True)
    attendance_minutes = models.IntegerField(default=0)
    status = models.CharField(max_length=30, default='registered')

    class Meta:
        db_table = 'live_class_participants'
        verbose_name = 'Live Class Participant'
        verbose_name_plural = 'Live Class Participants'

    def __str__(self):
        return f"{self.student.email} in {self.live_class.title}"
''',
    },
    "attendance": {
        "verbose_name": "Attendance Tracking",
        "models_code": '''from django.conf import settings
from django.db import models


class AttendanceSession(models.Model):
    id = models.BigAutoField(primary_key=True)
    live_class = models.ForeignKey('live_classes.LiveClass', on_delete=models.SET_NULL, null=True, blank=True, related_name='attendance_sessions')
    instructor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='attendance_sessions')
    session_date = models.DateField()
    total_students = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'attendance_sessions'
        verbose_name = 'Attendance Session'
        verbose_name_plural = 'Attendance Sessions'

    def __str__(self):
        return f"Attendance {self.session_date} by {self.instructor.email}"


class AttendanceRecord(models.Model):
    id = models.BigAutoField(primary_key=True)
    attendance_session = models.ForeignKey(AttendanceSession, on_delete=models.CASCADE, related_name='records')
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='attendance_records')
    attendance_status = models.CharField(max_length=20, default='present')
    remarks = models.TextField(blank=True, null=True)
    marked_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='marked_attendances')
    marked_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'attendance_records'
        verbose_name = 'Attendance Record'
        verbose_name_plural = 'Attendance Records'

    def __str__(self):
        return f"{self.student.email} - {self.attendance_status}"
''',
    },
    "community": {
        "verbose_name": "Community & Discussions",
        "models_code": '''from django.conf import settings
from django.db import models


class CommunityGroup(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.SET_NULL, null=True, blank=True, related_name='community_groups')
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True, null=True)
    image = models.CharField(max_length=500, blank=True, null=True)
    privacy = models.CharField(max_length=30, default='public')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='created_community_groups')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'community_groups'
        verbose_name = 'Community Group'
        verbose_name_plural = 'Community Groups'

    def __str__(self):
        return self.name


class CommunityPost(models.Model):
    id = models.BigAutoField(primary_key=True)
    group = models.ForeignKey(CommunityGroup, on_delete=models.CASCADE, related_name='posts')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='community_posts')
    title = models.CharField(max_length=255)
    content = models.TextField()
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    status = models.CharField(max_length=30, default='published')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'community_posts'
        verbose_name = 'Community Post'
        verbose_name_plural = 'Community Posts'

    def __str__(self):
        return self.title


class CommunityComment(models.Model):
    id = models.BigAutoField(primary_key=True)
    post = models.ForeignKey(CommunityPost, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='community_comments')
    parent = models.ForeignKey('self', on_delete=models.CASCADE, null=True, blank=True, related_name='replies')
    comment = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'community_comments'
        verbose_name = 'Community Comment'
        verbose_name_plural = 'Community Comments'

    def __str__(self):
        return f"Comment by {self.user.email} on Post {self.post.id}"
''',
    },
    "messaging": {
        "verbose_name": "Direct Messaging",
        "models_code": '''from django.conf import settings
from django.db import models


class Conversation(models.Model):
    id = models.BigAutoField(primary_key=True)
    conversation_type = models.CharField(max_length=30, default='direct')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'conversations'
        verbose_name = 'Conversation'
        verbose_name_plural = 'Conversations'

    def __str__(self):
        return f"Conversation {self.id} ({self.conversation_type})"


class Message(models.Model):
    id = models.BigAutoField(primary_key=True)
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name='messages')
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='sent_messages')
    message_text = models.TextField()
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    is_edited = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'messages'
        verbose_name = 'Message'
        verbose_name_plural = 'Messages'

    def __str__(self):
        return f"Message {self.id} by {self.sender.email}"
''',
    },
    "memberships": {
        "verbose_name": "Memberships",
        "models_code": '''from django.db import models


class MembershipPlan(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True, null=True)
    price = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    billing_interval = models.CharField(max_length=30, default='month')
    billing_interval_count = models.IntegerField(default=1)
    trial_days = models.IntegerField(default=0)
    access_rules = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'membership_plans'
        verbose_name = 'Membership Plan'
        verbose_name_plural = 'Membership Plans'

    def __str__(self):
        return self.name


class MembershipCourse(models.Model):
    id = models.BigAutoField(primary_key=True)
    membership = models.ForeignKey(MembershipPlan, on_delete=models.CASCADE, related_name='membership_courses')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='course_memberships')

    class Meta:
        db_table = 'membership_courses'
        verbose_name = 'Membership Course'
        verbose_name_plural = 'Membership Courses'
        constraints = [
            models.UniqueConstraint(fields=['membership', 'course'], name='unique_membership_course')
        ]

    def __str__(self):
        return f"{self.membership.name} includes {self.course.title}"
''',
    },
    "subscriptions": {
        "verbose_name": "Subscriptions",
        "models_code": '''from django.conf import settings
from django.db import models


class Subscription(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='subscriptions')
    membership_plan = models.ForeignKey('memberships.MembershipPlan', on_delete=models.PROTECT, related_name='subscriptions')
    gateway_subscription_id = models.CharField(max_length=255, blank=True, null=True)
    start_date = models.DateTimeField(auto_now_add=True)
    next_billing_date = models.DateTimeField(blank=True, null=True)
    end_date = models.DateTimeField(blank=True, null=True)
    cancelled_at = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=30, default='active')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'subscriptions'
        verbose_name = 'Subscription'
        verbose_name_plural = 'Subscriptions'

    def __str__(self):
        return f"{self.user.email} - {self.membership_plan.name} ({self.status})"


class SubscriptionInvoice(models.Model):
    id = models.BigAutoField(primary_key=True)
    subscription = models.ForeignKey(Subscription, on_delete=models.CASCADE, related_name='invoices')
    invoice_number = models.CharField(max_length=100, unique=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    tax_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    due_date = models.DateTimeField()
    paid_at = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=30, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'subscription_invoices'
        verbose_name = 'Subscription Invoice'
        verbose_name_plural = 'Subscription Invoices'

    def __str__(self):
        return f"Invoice {self.invoice_number} ({self.status})"
''',
    },
    "payments": {
        "verbose_name": "Payments & Orders",
        "models_code": '''from django.conf import settings
from django.db import models


class Order(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='orders')
    order_number = models.CharField(max_length=100, unique=True)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    discount_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    tax_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    currency = models.CharField(max_length=10, default='USD')
    billing_details = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=30, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'orders'
        verbose_name = 'Order'
        verbose_name_plural = 'Orders'

    def __str__(self):
        return f"Order {self.order_number} ({self.status})"


class OrderItem(models.Model):
    id = models.BigAutoField(primary_key=True)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='items')
    course = models.ForeignKey('courses.Course', on_delete=models.SET_NULL, null=True, blank=True, related_name='order_items')
    membership_plan = models.ForeignKey('memberships.MembershipPlan', on_delete=models.SET_NULL, null=True, blank=True, related_name='order_items')
    item_type = models.CharField(max_length=30, default='course')
    item_name = models.CharField(max_length=255)
    quantity = models.IntegerField(default=1)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    total_price = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        db_table = 'order_items'
        verbose_name = 'Order Item'
        verbose_name_plural = 'Order Items'

    def __str__(self):
        return f"{self.item_name} (Order {self.order.order_number})"


class Transaction(models.Model):
    id = models.BigAutoField(primary_key=True)
    order = models.ForeignKey(Order, on_delete=models.SET_NULL, null=True, blank=True, related_name='transactions')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='transactions')
    gateway = models.CharField(max_length=50, default='stripe')
    gateway_transaction_id = models.CharField(max_length=255, blank=True, null=True)
    payment_method = models.CharField(max_length=50, blank=True, null=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    currency = models.CharField(max_length=10, default='USD')
    transaction_type = models.CharField(max_length=30, default='payment')
    status = models.CharField(max_length=30, default='pending', db_index=True)
    gateway_response = models.JSONField(default=dict, blank=True)
    paid_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'transactions'
        verbose_name = 'Transaction'
        verbose_name_plural = 'Transactions'
        indexes = [
            models.Index(fields=['user'], name='idx_transactions_user'),
            models.Index(fields=['status'], name='idx_transactions_status'),
        ]

    def __str__(self):
        return f"Tx {self.id} - {self.gateway} - {self.amount} {self.currency} ({self.status})"
''',
    },
    "coupons": {
        "verbose_name": "Coupons & Discounts",
        "models_code": '''from django.conf import settings
from django.db import models


class Coupon(models.Model):
    id = models.BigAutoField(primary_key=True)
    code = models.CharField(max_length=50, unique=True)
    description = models.TextField(blank=True, null=True)
    discount_type = models.CharField(max_length=20, default='percentage')
    discount_value = models.DecimalField(max_digits=12, decimal_places=2)
    minimum_order_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    maximum_discount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    usage_limit = models.IntegerField(null=True, blank=True)
    per_user_limit = models.IntegerField(default=1)
    valid_from = models.DateTimeField()
    valid_until = models.DateTimeField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'coupons'
        verbose_name = 'Coupon'
        verbose_name_plural = 'Coupons'

    def __str__(self):
        return f"{self.code} ({self.discount_type}: {self.discount_value})"


class CouponUsage(models.Model):
    id = models.BigAutoField(primary_key=True)
    coupon = models.ForeignKey(Coupon, on_delete=models.CASCADE, related_name='usages')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='coupon_usages')
    order = models.ForeignKey('payments.Order', on_delete=models.CASCADE, related_name='coupon_usages')
    discount_amount = models.DecimalField(max_digits=12, decimal_places=2)
    used_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'coupon_usages'
        verbose_name = 'Coupon Usage'
        verbose_name_plural = 'Coupon Usages'

    def __str__(self):
        return f"Coupon {self.coupon.code} used by {self.user.email}"
''',
    },
    "reviews": {
        "verbose_name": "Reviews & Ratings",
        "models_code": '''from django.conf import settings
from django.core.validators import MinValueValidator, MaxValueValidator
from django.db import models


class CourseReview(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='reviews')
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='course_reviews')
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    review_title = models.CharField(max_length=255, blank=True, null=True)
    review_text = models.TextField(blank=True, null=True)
    is_approved = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'course_reviews'
        verbose_name = 'Course Review'
        verbose_name_plural = 'Course Reviews'
        constraints = [
            models.UniqueConstraint(fields=['course', 'student'], name='unique_course_student_review')
        ]

    def __str__(self):
        return f"{self.student.email} rated {self.course.title} {self.rating}/5"
''',
    },
    "notifications": {
        "verbose_name": "Notifications",
        "models_code": '''from django.conf import settings
from django.db import models


class Notification(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=255)
    message = models.TextField()
    notification_type = models.CharField(max_length=50, default='system')
    reference_type = models.CharField(max_length=50, blank=True, null=True)
    reference_id = models.BigIntegerField(null=True, blank=True)
    is_read = models.BooleanField(default=False)
    read_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'
        verbose_name = 'Notification'
        verbose_name_plural = 'Notifications'
        indexes = [
            models.Index(fields=['user'], name='idx_notif_user'),
        ]

    def __str__(self):
        return f"Notification for {self.user.email}: {self.title}"


class NotificationPreference(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notification_preference')
    email_enabled = models.BooleanField(default=True)
    push_enabled = models.BooleanField(default=True)
    in_app_enabled = models.BooleanField(default=True)
    sms_enabled = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'notification_preferences'
        verbose_name = 'Notification Preference'
        verbose_name_plural = 'Notification Preferences'

    def __str__(self):
        return f"Preferences of {self.user.email}"
''',
    },
    "email_marketing": {
        "verbose_name": "Email Marketing",
        "models_code": '''from django.conf import settings
from django.db import models


class EmailCampaign(models.Model):
    id = models.BigAutoField(primary_key=True)
    campaign_name = models.CharField(max_length=255)
    subject = models.CharField(max_length=255)
    email_content = models.TextField()
    audience_type = models.CharField(max_length=50, default='all_students')
    scheduled_at = models.DateTimeField(blank=True, null=True)
    sent_at = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=30, default='draft')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='created_campaigns')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'email_campaigns'
        verbose_name = 'Email Campaign'
        verbose_name_plural = 'Email Campaigns'

    def __str__(self):
        return self.campaign_name


class EmailCampaignRecipient(models.Model):
    id = models.BigAutoField(primary_key=True)
    campaign = models.ForeignKey(EmailCampaign, on_delete=models.CASCADE, related_name='recipients')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='received_campaigns')
    email = models.CharField(max_length=255)
    delivery_status = models.CharField(max_length=30, default='pending')
    opened_at = models.DateTimeField(blank=True, null=True)
    clicked_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'email_campaign_recipients'
        verbose_name = 'Campaign Recipient'
        verbose_name_plural = 'Campaign Recipients'

    def __str__(self):
        return f"{self.email} ({self.delivery_status})"


class EmailTemplate(models.Model):
    id = models.BigAutoField(primary_key=True)
    template_name = models.CharField(max_length=150)
    subject = models.CharField(max_length=255)
    html_content = models.TextField()
    variables = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'email_templates'
        verbose_name = 'Email Template'
        verbose_name_plural = 'Email Templates'

    def __str__(self):
        return self.template_name
''',
    },
    "support": {
        "verbose_name": "Support Ticket Management",
        "models_code": '''from django.conf import settings
from django.db import models


class SupportTicket(models.Model):
    id = models.BigAutoField(primary_key=True)
    ticket_number = models.CharField(max_length=50, unique=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='support_tickets')
    assigned_staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_support_tickets')
    subject = models.CharField(max_length=255)
    description = models.TextField()
    priority = models.CharField(max_length=20, default='medium')
    category = models.CharField(max_length=100, default='general')
    status = models.CharField(max_length=30, default='open')
    resolved_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'support_tickets'
        verbose_name = 'Support Ticket'
        verbose_name_plural = 'Support Tickets'

    def __str__(self):
        return f"Ticket {self.ticket_number} - {self.subject}"


class SupportTicketReply(models.Model):
    id = models.BigAutoField(primary_key=True)
    ticket = models.ForeignKey(SupportTicket, on_delete=models.CASCADE, related_name='replies')
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='support_replies')
    message = models.TextField()
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    is_internal_note = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'support_ticket_replies'
        verbose_name = 'Support Ticket Reply'
        verbose_name_plural = 'Support Ticket Replies'

    def __str__(self):
        return f"Reply on {self.ticket.ticket_number} by {self.sender.email}"
''',
    },
    "cms": {
        "verbose_name": "CMS & Website Management",
        "models_code": '''from django.conf import settings
from django.db import models


class WebsitePage(models.Model):
    id = models.BigAutoField(primary_key=True)
    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    page_content = models.JSONField(default=dict, blank=True)
    meta_title = models.CharField(max_length=255, blank=True, null=True)
    meta_description = models.TextField(blank=True, null=True)
    featured_image = models.CharField(max_length=500, blank=True, null=True)
    status = models.CharField(max_length=30, default='published')
    published_at = models.DateTimeField(blank=True, null=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='created_pages')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'website_pages'
        verbose_name = 'Website Page'
        verbose_name_plural = 'Website Pages'

    def __str__(self):
        return self.title


class BlogPost(models.Model):
    id = models.BigAutoField(primary_key=True)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='blog_posts')
    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    content = models.TextField()
    featured_image = models.CharField(max_length=500, blank=True, null=True)
    meta_title = models.CharField(max_length=255, blank=True, null=True)
    meta_description = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=30, default='published')
    published_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'blog_posts'
        verbose_name = 'Blog Post'
        verbose_name_plural = 'Blog Posts'

    def __str__(self):
        return self.title


class WebsiteMenu(models.Model):
    id = models.BigAutoField(primary_key=True)
    parent = models.ForeignKey('self', on_delete=models.CASCADE, null=True, blank=True, related_name='children')
    title = models.CharField(max_length=150)
    url = models.CharField(max_length=500)
    menu_location = models.CharField(max_length=50, default='header')
    sort_order = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'website_menus'
        verbose_name = 'Website Menu'
        verbose_name_plural = 'Website Menus'
        ordering = ['sort_order', 'id']

    def __str__(self):
        return f"{self.title} ({self.menu_location})"
''',
    },
    "analytics": {
        "verbose_name": "Analytics & Daily Metrics",
        "models_code": '''from django.conf import settings
from django.db import models


class UserActivityLog(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='activity_logs')
    activity_type = models.CharField(max_length=100)
    description = models.TextField(blank=True, null=True)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    user_agent = models.TextField(blank=True, null=True)
    reference_type = models.CharField(max_length=50, blank=True, null=True)
    reference_id = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'user_activity_logs'
        verbose_name = 'User Activity Log'
        verbose_name_plural = 'User Activity Logs'

    def __str__(self):
        return f"{self.activity_type} - {self.user.email if self.user else 'Anonymous'}"


class DailyAnalytics(models.Model):
    id = models.BigAutoField(primary_key=True)
    analytics_date = models.DateField(unique=True)
    total_users = models.IntegerField(default=0)
    new_users = models.IntegerField(default=0)
    active_students = models.IntegerField(default=0)
    total_enrollments = models.IntegerField(default=0)
    completed_courses = models.IntegerField(default=0)
    total_revenue = models.DecimalField(max_digits=14, decimal_places=2, default=0.00)
    total_orders = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'daily_analytics'
        verbose_name = 'Daily Analytics'
        verbose_name_plural = 'Daily Analytics'

    def __str__(self):
        return f"Analytics {self.analytics_date}"
''',
    },
    "audit_logs": {
        "verbose_name": "Audit Logs",
        "models_code": '''from django.conf import settings
from django.db import models


class AuditLog(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='audit_logs')
    action = models.CharField(max_length=100)
    module = models.CharField(max_length=100)
    object_type = models.CharField(max_length=100)
    object_id = models.CharField(max_length=100)
    old_values = models.JSONField(default=dict, blank=True)
    new_values = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'audit_logs'
        verbose_name = 'Audit Log'
        verbose_name_plural = 'Audit Logs'

    def __str__(self):
        return f"Audit {self.action} on {self.module}:{self.object_type}"
''',
    },
}


def scaffold():
    APPS_DIR.mkdir(parents=True, exist_ok=True)
    (APPS_DIR / "__init__.py").touch()

    for app_name, config in APPS_CONFIG.items():
        app_dir = APPS_DIR / app_name
        migrations_dir = app_dir / "migrations"
        app_dir.mkdir(parents=True, exist_ok=True)
        migrations_dir.mkdir(parents=True, exist_ok=True)

        (app_dir / "__init__.py").touch()
        (migrations_dir / "__init__.py").touch()

        # apps.py
        class_name = "".join(part.capitalize() for part in app_name.split("_")) + "Config"
        apps_py_content = f'''from django.apps import AppConfig


class {class_name}(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.{app_name}'
    verbose_name = '{config["verbose_name"]}'
'''
        (app_dir / "apps.py").write_text(apps_py_content, encoding="utf-8")

        # models.py
        (app_dir / "models.py").write_text(config["models_code"].strip() + "\n", encoding="utf-8")

        # admin.py
        admin_py_content = f'''from django.contrib import admin
from .models import *

# Register all models in admin panel
import inspect
import sys

current_module = sys.modules[__name__]
from . import models

for name, obj in inspect.getmembers(models, inspect.isclass):
    if issubclass(obj, models.models.Model) and not obj._meta.abstract:
        try:
            admin.site.register(obj)
        except admin.sites.AlreadyRegistered:
            pass
'''
        (app_dir / "admin.py").write_text(admin_py_content, encoding="utf-8")

        # serializers.py
        serializers_py_content = f'''from rest_framework import serializers
from .models import *

import inspect
import sys
from . import models

# Dynamically export ModelSerializers for all models in the app
__all__ = []

for name, obj in inspect.getmembers(models, inspect.isclass):
    if issubclass(obj, models.models.Model) and not obj._meta.abstract:
        serializer_name = f"{{name}}Serializer"
        meta_cls = type('Meta', (), {{'model': obj, 'fields': '__all__'}})
        ser_cls = type(serializer_name, (serializers.ModelSerializer,), {{'Meta': meta_cls}})
        setattr(sys.modules[__name__], serializer_name, ser_cls)
        __all__.append(serializer_name)
'''
        (app_dir / "serializers.py").write_text(serializers_py_content, encoding="utf-8")

        # views.py
        views_py_content = f'''from rest_framework import viewsets, permissions
from .models import *
from .serializers import *

import inspect
import sys
from . import models

# Dynamically export ModelViewSets for all models in the app
__all__ = []

for name, obj in inspect.getmembers(models, inspect.isclass):
    if issubclass(obj, models.models.Model) and not obj._meta.abstract:
        viewset_name = f"{{name}}ViewSet"
        serializer_name = f"{{name}}Serializer"
        ser_cls = getattr(sys.modules['apps.{app_name}.serializers'], serializer_name, None)
        
        viewset_cls = type(
            viewset_name,
            (viewsets.ModelViewSet,),
            {{
                'queryset': obj.objects.all(),
                'serializer_class': ser_cls,
                'permission_classes': [permissions.IsAuthenticatedOrReadOnly],
            }}
        )
        setattr(sys.modules[__name__], viewset_name, viewset_cls)
        __all__.append(viewset_name)
'''
        (app_dir / "views.py").write_text(views_py_content, encoding="utf-8")

        # urls.py
        urls_py_content = f'''from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views
from . import models
import inspect

router = DefaultRouter()

for name, obj in inspect.getmembers(models, inspect.isclass):
    if issubclass(obj, models.models.Model) and not obj._meta.abstract:
        # Convert CamelCase to kebab-case
        import re
        endpoint = re.sub(r'(?<!^)(?=[A-Z])', '-', name).lower() + 's'
        viewset = getattr(views, f"{{name}}ViewSet", None)
        if viewset:
            router.register(endpoint, viewset)

urlpatterns = [
    path('', include(router.urls)),
]
'''
        (app_dir / "urls.py").write_text(urls_py_content, encoding="utf-8")

    print(f"Successfully scaffolded {len(APPS_CONFIG)} apps!")


if __name__ == "__main__":
    scaffold()
