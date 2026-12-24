import uuid

from django.db import models
from django.db.models import Q
from django.utils import timezone


def generate_referral_code():
    return uuid.uuid4().hex[:12].upper()


class RegistrationRequest(models.Model):
    STATUS_CHOICES = (
        ("pending", "Pending"),
        ("under_review", "Under Review"),
        ("approved", "Approved"),
        ("rejected", "Rejected"),
        ("withdrawn", "Withdrawn"),
    )
    ROLE_CHOICES = (("student", "Student"), ("staff", "Staff"))

    id = models.BigAutoField(primary_key=True)
    applicant_user_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100, blank=True, default="")
    email = models.EmailField(max_length=255, db_index=True)
    phone = models.CharField(max_length=30, blank=True, default="")
    requested_role = models.CharField(max_length=20, choices=ROLE_CHOICES, default="student")
    course_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    message = models.TextField(blank=True, default="")
    source = models.CharField(max_length=100, blank=True, default="")
    referral_code = models.CharField(max_length=24, blank=True, default="")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending", db_index=True)
    reviewed_by_id = models.BigIntegerField(null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    decision_reason = models.TextField(blank=True, default="")
    provisioned_user_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "admin_registration_requests"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "created_at"], name="adm_reg_status_created"),
            models.Index(fields=["email", "status"], name="adm_reg_email_status"),
        ]

    def __str__(self):
        return f"{self.email} ({self.status})"


class Referral(models.Model):
    STATUS_CHOICES = (
        ("created", "Created"),
        ("registered", "Registered"),
        ("enrolled", "Enrolled"),
        ("rewarded", "Rewarded"),
        ("rejected", "Rejected"),
    )

    id = models.BigAutoField(primary_key=True)
    referral_code = models.CharField(max_length=24, unique=True, default=generate_referral_code)
    referrer_user_id = models.BigIntegerField(db_index=True)
    referred_user_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    referred_email = models.EmailField(max_length=255, blank=True, default="", db_index=True)
    source = models.CharField(max_length=100, blank=True, default="")
    course_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="created", db_index=True)
    converted_at = models.DateTimeField(null=True, blank=True)
    reward_reference = models.CharField(max_length=120, blank=True, default="")
    reward_points = models.PositiveIntegerField(default=0)
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "admin_referrals"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["referrer_user_id", "referred_email"], condition=~Q(referred_email=""), name="adm_referrer_email_uniq"),
        ]

    def __str__(self):
        return f"{self.referral_code} ({self.status})"


class CourseBatch(models.Model):
    STATUS_CHOICES = (
        ("draft", "Draft"),
        ("scheduled", "Scheduled"),
        ("active", "Active"),
        ("completed", "Completed"),
        ("cancelled", "Cancelled"),
    )

    id = models.BigAutoField(primary_key=True)
    course_id = models.BigIntegerField(db_index=True)
    name = models.CharField(max_length=180)
    code = models.CharField(max_length=40, unique=True)
    instructor_user_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    starts_on = models.DateField(null=True, blank=True)
    ends_on = models.DateField(null=True, blank=True)
    timezone = models.CharField(max_length=64, default="Asia/Kolkata")
    capacity = models.PositiveIntegerField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="draft", db_index=True)
    notes = models.TextField(blank=True, default="")
    created_by_id = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "admin_course_batches"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["course_id", "status"], name="adm_batch_course_status")]

    def __str__(self):
        return f"{self.code} - {self.name}"


class BatchSchedule(models.Model):
    batch_id = models.BigIntegerField(db_index=True)
    title = models.CharField(max_length=180, blank=True, default="")
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    timezone = models.CharField(max_length=64, default="Asia/Kolkata")
    recurrence_rule = models.CharField(max_length=255, blank=True, default="")
    meeting_provider = models.CharField(max_length=40, blank=True, default="")
    meeting_url = models.URLField(max_length=1000, blank=True, default="")
    instructor_user_id = models.BigIntegerField(null=True, blank=True)
    is_cancelled = models.BooleanField(default=False)
    created_by_id = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "admin_batch_schedules"
        ordering = ["starts_at"]
        indexes = [models.Index(fields=["batch_id", "starts_at"], name="adm_sched_batch_start")]

    def __str__(self):
        return self.title or f"Batch {self.batch_id} - {self.starts_at}"


class BatchEnrollment(models.Model):
    STATUS_CHOICES = (
        ("active", "Active"),
        ("completed", "Completed"),
        ("withdrawn", "Withdrawn"),
    )

    id = models.BigAutoField(primary_key=True)
    batch_id = models.BigIntegerField(db_index=True)
    student_user_id = models.BigIntegerField(db_index=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="active")
    enrolled_at = models.DateTimeField(default=timezone.now)
    completed_at = models.DateTimeField(null=True, blank=True)

    def save(self, *args, **kwargs):
        if self.status == "completed" and not self.completed_at:
            self.completed_at = timezone.now()
        elif self.status != "completed":
            self.completed_at = None
        super().save(*args, **kwargs)

    class Meta:
        db_table = "admin_batch_enrollments"
        constraints = [
            models.UniqueConstraint(fields=["batch_id", "student_user_id"], name="adm_batch_student_uniq"),
        ]
        indexes = [models.Index(fields=["student_user_id", "status"], name="adm_batch_student_status")]


class VideoCategory(models.Model):
    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)
    created_by_id = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "admin_video_categories"
        ordering = ["name"]

    def __str__(self):
        return self.name


class VideoAsset(models.Model):
    SOURCE_CHOICES = (
        ("upload", "Uploaded File"),
        ("youtube", "YouTube"),
        ("external", "External URL"),
        ("hosted", "Managed Streaming Provider"),
    )
    VISIBILITY_CHOICES = (("private", "Private"), ("enrolled", "Enrolled Students"), ("public", "Public"))
    PROCESSING_CHOICES = (
        ("pending", "Pending"),
        ("processing", "Processing"),
        ("ready", "Ready"),
        ("failed", "Failed"),
    )

    id = models.BigAutoField(primary_key=True)
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")
    category_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    course_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    lesson_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    source_type = models.CharField(max_length=20, choices=SOURCE_CHOICES, default="upload")
    provider = models.CharField(max_length=80, blank=True, default="")
    provider_asset_id = models.CharField(max_length=180, blank=True, default="")
    source_url = models.URLField(max_length=1500, blank=True, default="")
    storage_key = models.CharField(max_length=1000, blank=True, default="")
    mime_type = models.CharField(max_length=120, blank=True, default="")
    file_size = models.BigIntegerField(default=0)
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    visibility = models.CharField(max_length=20, choices=VISIBILITY_CHOICES, default="enrolled")
    processing_status = models.CharField(max_length=20, choices=PROCESSING_CHOICES, default="pending", db_index=True)
    uploaded_by_id = models.BigIntegerField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "admin_video_assets"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["course_id", "visibility"], name="adm_video_course_vis"),
            models.Index(fields=["processing_status", "created_at"], name="adm_video_status_created"),
        ]

    def __str__(self):
        return self.title


class EmailProvisioningRequest(models.Model):
    STATUS_CHOICES = (
        ("pending", "Pending"),
        ("approved", "Approved"),
        ("provisioning", "Provisioning"),
        ("provisioned", "Provisioned"),
        ("rejected", "Rejected"),
        ("failed", "Failed"),
    )

    id = models.BigAutoField(primary_key=True)
    requested_by_id = models.BigIntegerField(null=True, blank=True, db_index=True)
    requested_email = models.EmailField(max_length=255, unique=True)
    display_name = models.CharField(max_length=180)
    provider = models.CharField(max_length=80, default="google_workspace")
    department = models.CharField(max_length=120, blank=True, default="")
    reason = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending", db_index=True)
    external_reference = models.CharField(max_length=180, blank=True, default="")
    reviewed_by_id = models.BigIntegerField(null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    provisioned_at = models.DateTimeField(null=True, blank=True)
    decision_notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "admin_email_provisioning_requests"
        ordering = ["-created_at"]

    def __str__(self):
        return self.requested_email


class KYCReviewEvent(models.Model):
    DECISION_CHOICES = (("approved", "Approved"), ("rejected", "Rejected"), ("needs_info", "Needs Information"))

    id = models.BigAutoField(primary_key=True)
    verification_id = models.BigIntegerField(db_index=True)
    student_user_id = models.BigIntegerField(db_index=True)
    reviewer_user_id = models.BigIntegerField()
    decision = models.CharField(max_length=20, choices=DECISION_CHOICES)
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "admin_kyc_review_events"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["verification_id", "created_at"], name="adm_kyc_verif_created")]

    def __str__(self):
        return f"KYC {self.verification_id}: {self.decision}"


# Register the additional Staff/Student workflow models with Django's app registry.
from .workflow_models import CourseAccessRequest, QuizStarRewardRule, RewardTier, StarTransaction  # noqa: E402,F401
