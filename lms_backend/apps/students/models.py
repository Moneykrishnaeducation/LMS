from django.conf import settings
from django.db import models


class CommunityPost(models.Model):
    id = models.BigAutoField(primary_key=True)
    group_name = models.CharField(max_length=200, blank=True, default='Global Community & Discussions Hub')
    group_description = models.TextField(blank=True, null=True)
    group_privacy = models.CharField(max_length=30, default='public')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='community_posts')
    title = models.CharField(max_length=255)
    content = models.TextField()
    category = models.CharField(max_length=150, default='Architecture & Security', blank=True, null=True)
    upvotes = models.IntegerField(default=0)
    is_pinned = models.BooleanField(default=False)
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    comments = models.JSONField(default=list, blank=True)
    status = models.CharField(max_length=30, default='published')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'community_posts'
        verbose_name = 'Community Post'
        verbose_name_plural = 'Community Posts'

    def __str__(self):
        return self.title


class Enrollment(models.Model):
    STATUS_CHOICES = (
        ('active', 'Active'),
        ('completed', 'Completed'),
        ('expired', 'Expired'),
        ('cancelled', 'Cancelled'),
    )

    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='enrollments')
    course = models.ForeignKey('instructors.Course', on_delete=models.CASCADE, related_name='enrollments')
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


class LessonProgress(models.Model):
    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='lesson_progress')
    course = models.ForeignKey('instructors.Course', on_delete=models.CASCADE, null=True, blank=True, related_name='lesson_progress')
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
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user'], name='idx_notif_user'),
            models.Index(fields=['user', 'is_read'], name='idx_notif_user_read'),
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
    webinars_enabled = models.BooleanField(default=True)
    assignments_enabled = models.BooleanField(default=True)
    community_enabled = models.BooleanField(default=True)
    security_enabled = models.BooleanField(default=True)
    marketing_enabled = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'notification_preferences'
        verbose_name = 'Notification Preference'
        verbose_name_plural = 'Notification Preferences'

    def __str__(self):
        return f"Preferences of {self.user.email}"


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


class StudentVerification(models.Model):
    DOCUMENT_TYPES = (
        ('passport', 'Passport'),
        ('national_id', 'National Identity Card (Aadhaar / National ID)'),
        ('driving_license', "Driver's License"),
        ('voter_id', 'Voter Identity Card'),
        ('other', 'Other Government Issued Photo ID'),
    )

    ADDRESS_TYPES = (
        ('utility_bill', 'Utility Bill (Electricity, Water, Gas, Internet)'),
        ('bank_statement', 'Bank Account Statement'),
        ('rental_agreement', 'Rental / Lease Agreement'),
        ('resident_cert', 'Residence Certificate / Tax Receipt'),
        ('other', 'Other Official Address Proof'),
    )

    STATUS_CHOICES = (
        ('pending', 'Pending Review'),
        ('approved', 'Approved & Verified'),
        ('rejected', 'Rejected'),
    )

    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='verification_requests')

    # ID Proof
    id_proof_type = models.CharField(max_length=50, choices=DOCUMENT_TYPES, default='national_id')
    id_proof_number = models.CharField(max_length=100, blank=True, null=True)
    id_proof_file = models.FileField(upload_to='verifications/id_proofs/', blank=True, null=True)
    id_proof_url = models.TextField(blank=True, null=True)
    id_proof_name = models.CharField(max_length=255, blank=True, null=True)

    # Address Proof
    address_proof_type = models.CharField(max_length=50, choices=ADDRESS_TYPES, default='utility_bill')
    address_proof_file = models.FileField(upload_to='verifications/address_proofs/', blank=True, null=True)
    address_proof_url = models.TextField(blank=True, null=True)
    address_proof_name = models.CharField(max_length=255, blank=True, null=True)

    # Address Details
    residential_address = models.TextField(blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    country = models.CharField(max_length=100, blank=True, null=True)
    postal_code = models.CharField(max_length=20, blank=True, null=True)

    # Status & Audit
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    admin_notes = models.TextField(blank=True, null=True)
    rejection_reason = models.TextField(blank=True, null=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_verifications'
    )
    reviewed_at = models.DateTimeField(blank=True, null=True)

    submitted_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_verifications'
        verbose_name = 'Student Verification Request'
        verbose_name_plural = 'Student Verification Requests'
        ordering = ['-submitted_at']

    def __str__(self):
        return f"Verification for {self.user.email} [{self.status}]"
