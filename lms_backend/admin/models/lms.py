"""Normalized LMS domain models.

All persistent LMS models are defined in the admin app's model layer so the
Admin, Staff and Student APIs share one consistent schema.
"""

import uuid
from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class TimestampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class SignupRequest(TimestampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        REVIEWING = "reviewing", "Under review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    full_name = models.CharField(max_length=180)
    email = models.EmailField(db_index=True)
    phone_number = models.CharField(max_length=25, blank=True)
    requested_role = models.CharField(max_length=20, choices=[("student", "Student"), ("staff", "Staff")], default="student")
    message = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="reviewed_signup_requests")
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_note = models.TextField(blank=True)
    provisioned_user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="signup_request_source")

    class Meta:
        db_table = "signup_requests"
        ordering = ("-created_at",)
        indexes = [models.Index(fields=["status", "created_at"]), models.Index(fields=["email", "status"])]


class CourseCategory(TimestampedModel):
    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True)
    image_url = models.URLField(max_length=1000, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "course_categories"
        ordering = ("display_order", "name")


class Course(TimestampedModel):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        REVIEW = "review", "Pending review"
        PUBLISHED = "published", "Published"
        ARCHIVED = "archived", "Archived"

    class AccessType(models.TextChoices):
        FREE = "free", "Free"
        PAID = "paid", "Paid"
        INVITE = "invite", "Invite only"

    category = models.ForeignKey(CourseCategory, on_delete=models.PROTECT, related_name="courses")
    title = models.CharField(max_length=220)
    slug = models.SlugField(max_length=240, unique=True)
    short_description = models.CharField(max_length=500, blank=True)
    description = models.TextField(blank=True)
    thumbnail_url = models.URLField(max_length=1000, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT, db_index=True)
    access_type = models.CharField(max_length=20, choices=AccessType.choices, default=AccessType.FREE)
    price = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"), validators=[MinValueValidator(Decimal("0.00"))])
    currency = models.CharField(max_length=3, default="INR")
    estimated_duration_minutes = models.PositiveIntegerField(default=0)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_courses")
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "courses"
        ordering = ("-created_at",)
        indexes = [models.Index(fields=["status", "category"]), models.Index(fields=["created_by", "status"])]

    def __str__(self):
        return self.title


class CourseStaff(TimestampedModel):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="staff_assignments")
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="course_assignments")
    assigned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="course_staff_assignments_made")
    is_primary = models.BooleanField(default=False)

    class Meta:
        db_table = "course_staff"
        constraints = [models.UniqueConstraint(fields=["course", "staff"], name="uq_course_staff")]
        indexes = [models.Index(fields=["staff", "course"])]


class CourseSection(TimestampedModel):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="sections")
    title = models.CharField(max_length=220)
    description = models.TextField(blank=True)
    position = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=False)

    class Meta:
        db_table = "course_sections"
        ordering = ("course_id", "position")
        constraints = [models.UniqueConstraint(fields=["course", "position"], name="uq_section_course_position")]


class VideoAsset(TimestampedModel):
    class StorageProvider(models.TextChoices):
        LOCAL = "local", "Local server"
        S3 = "s3", "Amazon S3"
        CLOUDINARY = "cloudinary", "Cloudinary"
        OTHER = "other", "Other"

    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="uploaded_video_assets")
    title = models.CharField(max_length=220)
    storage_provider = models.CharField(max_length=20, choices=StorageProvider.choices, default=StorageProvider.LOCAL)
    storage_key = models.CharField(max_length=1000, blank=True)
    source_url = models.URLField(max_length=2000, blank=True)
    mime_type = models.CharField(max_length=120, blank=True)
    file_size_bytes = models.PositiveBigIntegerField(default=0)
    duration_seconds = models.PositiveIntegerField(default=0)
    checksum_sha256 = models.CharField(max_length=64, blank=True, db_index=True)
    is_processed = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "video_assets"


class Lesson(TimestampedModel):
    section = models.ForeignKey(CourseSection, on_delete=models.CASCADE, related_name="lessons")
    title = models.CharField(max_length=220)
    description = models.TextField(blank=True)
    video = models.ForeignKey(VideoAsset, null=True, blank=True, on_delete=models.SET_NULL, related_name="lessons")
    content_url = models.URLField(max_length=2000, blank=True)
    duration_seconds = models.PositiveIntegerField(default=0)
    position = models.PositiveIntegerField(default=0)
    is_preview = models.BooleanField(default=False)
    is_published = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "lessons"
        ordering = ("section_id", "position")
        constraints = [models.UniqueConstraint(fields=["section", "position"], name="uq_lesson_section_position")]


class CourseEnrollment(TimestampedModel):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"
        SUSPENDED = "suspended", "Suspended"

    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="course_enrollments")
    course = models.ForeignKey(Course, on_delete=models.PROTECT, related_name="enrollments")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE, db_index=True)
    enrolled_at = models.DateTimeField(default=timezone.now)
    completed_at = models.DateTimeField(null=True, blank=True)
    enrolled_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="created_enrollments")

    class Meta:
        db_table = "course_enrollments"
        constraints = [models.UniqueConstraint(fields=["student", "course"], name="uq_student_course_enrollment")]
        indexes = [models.Index(fields=["student", "status"]), models.Index(fields=["course", "status"])]


class StudentCourseProgress(TimestampedModel):
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="course_progress")
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="student_progress")
    completed_lessons = models.PositiveIntegerField(default=0)
    total_lessons = models.PositiveIntegerField(default=0)
    progress_percent = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("0.00"), validators=[MinValueValidator(0), MaxValueValidator(100)])
    last_accessed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "student_course_progress"
        constraints = [models.UniqueConstraint(fields=["student", "course"], name="uq_student_course_progress")]
        indexes = [models.Index(fields=["course", "progress_percent"])]


class LessonProgress(TimestampedModel):
    class Status(models.TextChoices):
        NOT_STARTED = "not_started", "Not started"
        IN_PROGRESS = "in_progress", "In progress"
        COMPLETED = "completed", "Completed"

    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="lesson_progress")
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name="student_progress")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NOT_STARTED)
    watched_seconds = models.PositiveIntegerField(default=0)
    last_position_seconds = models.PositiveIntegerField(default=0)
    started_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "lesson_progress"
        constraints = [models.UniqueConstraint(fields=["student", "lesson"], name="uq_student_lesson_progress")]


class Quiz(TimestampedModel):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="quizzes")
    title = models.CharField(max_length=220)
    description = models.TextField(blank=True)
    pass_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("50.00"), validators=[MinValueValidator(0), MaxValueValidator(100)])
    time_limit_seconds = models.PositiveIntegerField(default=0)
    max_attempts = models.PositiveIntegerField(default=0, help_text="0 means unlimited")
    is_published = models.BooleanField(default=False, db_index=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_quizzes")

    class Meta:
        db_table = "quizzes"


class QuizQuestion(TimestampedModel):
    class QuestionType(models.TextChoices):
        SINGLE = "single", "Single choice"
        MULTIPLE = "multiple", "Multiple choice"
        TRUE_FALSE = "true_false", "True or false"
        SHORT = "short", "Short answer"

    quiz = models.ForeignKey(Quiz, on_delete=models.CASCADE, related_name="questions")
    question_text = models.TextField()
    question_type = models.CharField(max_length=20, choices=QuestionType.choices, default=QuestionType.SINGLE)
    points = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("1.00"), validators=[MinValueValidator(0)])
    position = models.PositiveIntegerField(default=0)
    explanation = models.TextField(blank=True)

    class Meta:
        db_table = "quiz_questions"
        ordering = ("quiz_id", "position")
        constraints = [models.UniqueConstraint(fields=["quiz", "position"], name="uq_quiz_question_position")]


class QuizOption(TimestampedModel):
    question = models.ForeignKey(QuizQuestion, on_delete=models.CASCADE, related_name="options")
    option_text = models.TextField()
    is_correct = models.BooleanField(default=False)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "quiz_options"
        ordering = ("question_id", "position")


class QuizAttempt(TimestampedModel):
    class Status(models.TextChoices):
        IN_PROGRESS = "in_progress", "In progress"
        SUBMITTED = "submitted", "Submitted"
        GRADED = "graded", "Graded"
        EXPIRED = "expired", "Expired"

    quiz = models.ForeignKey(Quiz, on_delete=models.PROTECT, related_name="attempts")
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="quiz_attempts")
    attempt_number = models.PositiveIntegerField(default=1)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.IN_PROGRESS, db_index=True)
    score = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    percentage = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    started_at = models.DateTimeField(default=timezone.now)
    submitted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "quiz_attempts"
        constraints = [models.UniqueConstraint(fields=["quiz", "student", "attempt_number"], name="uq_quiz_student_attempt")]
        indexes = [models.Index(fields=["student", "status"])]


class QuizAnswer(TimestampedModel):
    attempt = models.ForeignKey(QuizAttempt, on_delete=models.CASCADE, related_name="answers")
    question = models.ForeignKey(QuizQuestion, on_delete=models.PROTECT, related_name="answers")
    selected_options = models.ManyToManyField(QuizOption, blank=True, related_name="selected_answers")
    answer_text = models.TextField(blank=True)
    is_correct = models.BooleanField(null=True, blank=True)
    awarded_points = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)

    class Meta:
        db_table = "quiz_answers"
        constraints = [models.UniqueConstraint(fields=["attempt", "question"], name="uq_attempt_question_answer")]


class Game(TimestampedModel):
    title = models.CharField(max_length=180)
    slug = models.SlugField(max_length=200, unique=True)
    description = models.TextField(blank=True)
    game_url = models.URLField(max_length=2000)
    is_active = models.BooleanField(default=True, db_index=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_games")

    class Meta:
        db_table = "games"


class GameSession(TimestampedModel):
    game = models.ForeignKey(Game, on_delete=models.PROTECT, related_name="sessions")
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="game_sessions")
    score = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    duration_seconds = models.PositiveIntegerField(default=0)
    result_data = models.JSONField(default=dict, blank=True)
    started_at = models.DateTimeField(default=timezone.now)
    ended_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "game_sessions"
        indexes = [models.Index(fields=["student", "created_at"])]


class LiveSession(TimestampedModel):
    class Status(models.TextChoices):
        SCHEDULED = "scheduled", "Scheduled"
        LIVE = "live", "Live"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    course = models.ForeignKey(Course, null=True, blank=True, on_delete=models.SET_NULL, related_name="live_sessions")
    title = models.CharField(max_length=220)
    description = models.TextField(blank=True)
    host = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="hosted_live_sessions")
    zoom_meeting_id = models.CharField(max_length=80, blank=True, db_index=True)
    join_url = models.URLField(max_length=2000, blank=True)
    start_url = models.URLField(max_length=2000, blank=True)
    starts_at = models.DateTimeField(db_index=True)
    ends_at = models.DateTimeField()
    timezone_name = models.CharField(max_length=64, default="UTC")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SCHEDULED, db_index=True)
    recording_url = models.URLField(max_length=2000, blank=True)

    class Meta:
        db_table = "live_sessions"
        indexes = [models.Index(fields=["status", "starts_at"])]


class LiveSessionRegistration(TimestampedModel):
    session = models.ForeignKey(LiveSession, on_delete=models.CASCADE, related_name="registrations")
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="live_session_registrations")
    registered_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "live_session_registrations"
        constraints = [models.UniqueConstraint(fields=["session", "student"], name="uq_live_session_student")]


class LiveSessionAttendance(TimestampedModel):
    registration = models.OneToOneField(LiveSessionRegistration, on_delete=models.CASCADE, related_name="attendance")
    joined_at = models.DateTimeField(null=True, blank=True)
    left_at = models.DateTimeField(null=True, blank=True)
    duration_seconds = models.PositiveIntegerField(default=0)
    attendance_status = models.CharField(max_length=20, default="absent")

    class Meta:
        db_table = "live_session_attendance"


class ZoomLiveParticipant(TimestampedModel):
    """Tracks every Zoom attendee, including hosts and guests without LMS accounts."""
    session = models.ForeignKey(LiveSession, on_delete=models.CASCADE, related_name="zoom_participants")
    participant_key = models.CharField(max_length=160)
    display_name = models.CharField(max_length=255, blank=True)
    email = models.EmailField(blank=True)
    is_host = models.BooleanField(default=False)
    is_present = models.BooleanField(default=True, db_index=True)
    joined_at = models.DateTimeField(default=timezone.now)
    left_at = models.DateTimeField(null=True, blank=True)
    duration_seconds = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "zoom_live_participants"
        constraints = [models.UniqueConstraint(fields=["session", "participant_key"], name="uq_zoom_session_participant")]
        indexes = [models.Index(fields=["session", "is_present"])]


class ReferralCode(TimestampedModel):
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="referral_code_record")
    code = models.CharField(max_length=32, unique=True, db_index=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "referral_codes"


class Referral(TimestampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        QUALIFIED = "qualified", "Qualified"
        REWARDED = "rewarded", "Rewarded"
        REJECTED = "rejected", "Rejected"

    referrer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="referrals_made")
    referred_user = models.OneToOneField(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="referral_received")
    signup_request = models.OneToOneField(SignupRequest, null=True, blank=True, on_delete=models.SET_NULL, related_name="referral")
    referral_code = models.ForeignKey(ReferralCode, on_delete=models.PROTECT, related_name="referrals")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    qualified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "referrals"
        indexes = [models.Index(fields=["referrer", "status"])]


class ReferralReward(TimestampedModel):
    referral = models.ForeignKey(Referral, on_delete=models.PROTECT, related_name="rewards")
    reward_type = models.CharField(max_length=40)
    amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    points = models.PositiveIntegerField(default=0)
    currency = models.CharField(max_length=3, default="INR")
    is_issued = models.BooleanField(default=False)
    issued_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "referral_rewards"


class RewardTransaction(TimestampedModel):
    class TransactionType(models.TextChoices):
        CREDIT = "credit", "Credit"
        DEBIT = "debit", "Debit"
        REVERSAL = "reversal", "Reversal"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="reward_transactions")
    reward = models.ForeignKey(ReferralReward, null=True, blank=True, on_delete=models.PROTECT, related_name="transactions")
    transaction_type = models.CharField(max_length=20, choices=TransactionType.choices)
    points = models.IntegerField()
    description = models.CharField(max_length=255, blank=True)
    reference = models.CharField(max_length=100, blank=True, db_index=True)

    class Meta:
        db_table = "reward_transactions"
        indexes = [models.Index(fields=["user", "created_at"])]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "reference"],
                condition=~models.Q(reference=""),
                name="uq_reward_user_reference_nonempty",
            ),
        ]


class RewardRule(TimestampedModel):
    """Admin-configurable rules for automatically awarding learning stars."""
    code = models.SlugField(max_length=60, unique=True)
    name = models.CharField(max_length=120)
    description = models.CharField(max_length=255, blank=True)
    points = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "reward_rules"
        ordering = ("name",)

    def __str__(self):
        return f"{self.name} ({self.points} stars)"

class Assignment(TimestampedModel):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="assignments")
    lesson = models.ForeignKey(Lesson, null=True, blank=True, on_delete=models.SET_NULL, related_name="assignments")
    title = models.CharField(max_length=220)
    instructions = models.TextField()
    attachment_url = models.URLField(max_length=2000, blank=True)
    assigned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_assignments")
    due_at = models.DateTimeField(null=True, blank=True)
    max_score = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("100.00"), validators=[MinValueValidator(0)])
    allow_late_submission = models.BooleanField(default=False)
    is_published = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "assignments"
        indexes = [models.Index(fields=["course", "is_published"])]


class AssignmentSubmission(TimestampedModel):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        LATE = "late", "Late"
        GRADED = "graded", "Graded"
        RETURNED = "returned", "Returned"

    assignment = models.ForeignKey(Assignment, on_delete=models.PROTECT, related_name="submissions")
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="assignment_submissions")
    text_answer = models.TextField(blank=True)
    file_url = models.URLField(max_length=2000, blank=True)
    submitted_at = models.DateTimeField(default=timezone.now)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SUBMITTED, db_index=True)

    class Meta:
        db_table = "assignment_submissions"
        constraints = [models.UniqueConstraint(fields=["assignment", "student"], name="uq_assignment_student_submission")]
        indexes = [models.Index(fields=["assignment", "status"])]


class AssignmentGrade(TimestampedModel):
    submission = models.OneToOneField(AssignmentSubmission, on_delete=models.CASCADE, related_name="grade")
    graded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="assignment_grades_given")
    score = models.DecimalField(max_digits=8, decimal_places=2, validators=[MinValueValidator(0)])
    feedback = models.TextField(blank=True)
    graded_at = models.DateTimeField(default=timezone.now)



class IdentityVerification(TimestampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    class DocumentType(models.TextChoices):
        AADHAAR = "aadhaar", "Aadhaar"
        PAN = "pan", "PAN"
        PASSPORT = "passport", "Passport"
        DRIVING_LICENCE = "driving_licence", "Driving licence"
        VOTER_ID = "voter_id", "Voter ID"
        OTHER = "other", "Other government ID"

    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="identity_verifications")
    document_type = models.CharField(max_length=24, choices=DocumentType.choices)
    document = models.FileField(upload_to="private/identity_proofs/%Y/%m/")
    original_filename = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PENDING, db_index=True)
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="identity_proofs_uploaded")
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="identity_proofs_reviewed")
    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = "identity_verifications"
        ordering = ("-created_at",)
        indexes = [models.Index(fields=["student", "status"]), models.Index(fields=["status", "created_at"])]

class CertificateTemplate(TimestampedModel):
    course = models.ForeignKey(Course, null=True, blank=True, on_delete=models.SET_NULL, related_name="certificate_templates")
    name = models.CharField(max_length=180)
    template_url = models.URLField(max_length=2000, blank=True)
    background_url = models.URLField(max_length=2000, blank=True)
    subtitle = models.CharField(max_length=240, blank=True, default="Certificate of Completion")
    body_text = models.TextField(blank=True, default="This is to certify that {student_name} has successfully completed {course_title}.")
    accent_color = models.CharField(max_length=32, blank=True, default="#0f766e")
    signatory_name = models.CharField(max_length=160, blank=True, default="Program Director")
    signatory_title = models.CharField(max_length=160, blank=True, default="MoneyKrishna Education")
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "certificate_templates"


class Certificate(TimestampedModel):
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="certificates")
    course = models.ForeignKey(Course, on_delete=models.PROTECT, related_name="certificates")
    template = models.ForeignKey(CertificateTemplate, null=True, blank=True, on_delete=models.SET_NULL, related_name="certificates")
    certificate_number = models.CharField(max_length=64, unique=True)
    verification_code = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    issued_at = models.DateTimeField(default=timezone.now)
    file_url = models.URLField(max_length=2000, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)
    revoked_reason = models.TextField(blank=True)

    class Meta:
        db_table = "certificates"
        constraints = [models.UniqueConstraint(fields=["student", "course"], name="uq_student_course_certificate")]


class RequestType(TimestampedModel):
    name = models.CharField(max_length=100, unique=True)
    code = models.SlugField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "request_types"


class Request(TimestampedModel):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        IN_REVIEW = "in_review", "In review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        CLOSED = "closed", "Closed"

    request_type = models.ForeignKey(RequestType, on_delete=models.PROTECT, related_name="requests")
    requester = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="lms_requests")
    subject = models.CharField(max_length=220)
    description = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN, db_index=True)
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="assigned_lms_requests")
    resolved_at = models.DateTimeField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "requests"
        indexes = [models.Index(fields=["status", "created_at"]), models.Index(fields=["requester", "status"])]


class RequestStatusHistory(TimestampedModel):
    request = models.ForeignKey(Request, on_delete=models.CASCADE, related_name="status_history")
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    old_status = models.CharField(max_length=20, blank=True)
    new_status = models.CharField(max_length=20)
    note = models.TextField(blank=True)

    class Meta:
        db_table = "request_status_history"
        ordering = ("created_at",)


class StudentQuery(TimestampedModel):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        IN_PROGRESS = "in_progress", "In progress"
        WAITING = "waiting", "Waiting for student"
        RESOLVED = "resolved", "Resolved"
        CLOSED = "closed", "Closed"

    class Priority(models.TextChoices):
        LOW = "low", "Low"
        NORMAL = "normal", "Normal"
        HIGH = "high", "High"
        URGENT = "urgent", "Urgent"

    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="student_queries")
    course = models.ForeignKey(Course, null=True, blank=True, on_delete=models.SET_NULL, related_name="student_queries")
    lesson = models.ForeignKey(Lesson, null=True, blank=True, on_delete=models.SET_NULL, related_name="student_queries")
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="assigned_student_queries")
    subject = models.CharField(max_length=220)
    description = models.TextField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN, db_index=True)
    priority = models.CharField(max_length=20, choices=Priority.choices, default=Priority.NORMAL)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "student_queries"
        indexes = [models.Index(fields=["status", "priority", "created_at"]), models.Index(fields=["student", "status"])]


class QueryReply(TimestampedModel):
    query = models.ForeignKey(StudentQuery, on_delete=models.CASCADE, related_name="replies")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="query_replies")
    message = models.TextField()
    attachment_url = models.URLField(max_length=2000, blank=True)
    is_internal_note = models.BooleanField(default=False)

    class Meta:
        db_table = "query_replies"
        ordering = ("created_at",)


class EmailTemplate(TimestampedModel):
    code = models.SlugField(max_length=120, unique=True)
    subject = models.CharField(max_length=255)
    body_text = models.TextField(blank=True)
    body_html = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "email_templates"


class EmailLog(TimestampedModel):
    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        SENT = "sent", "Sent"
        FAILED = "failed", "Failed"
        DELIVERED = "delivered", "Delivered"
        BOUNCED = "bounced", "Bounced"

    recipient = models.EmailField(db_index=True)
    subject = models.CharField(max_length=255)
    body_text = models.TextField(blank=True, help_text="Plain-text email body. Invitation URLs are retained for audit history.")
    template = models.ForeignKey(EmailTemplate, null=True, blank=True, on_delete=models.SET_NULL, related_name="email_logs")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.QUEUED, db_index=True)
    provider_message_id = models.CharField(max_length=255, blank=True, db_index=True)
    error_message = models.TextField(blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "email_logs"
        indexes = [models.Index(fields=["status", "created_at"])]


class AuditLog(TimestampedModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="audit_logs")
    user_email = models.EmailField(blank=True, db_index=True)
    user_name = models.CharField(max_length=180, blank=True)
    user_role = models.CharField(max_length=32, blank=True, db_index=True)
    action = models.CharField(max_length=64, db_index=True)
    module = models.CharField(max_length=64, db_index=True)
    method = models.CharField(max_length=12, blank=True, db_index=True)
    path = models.CharField(max_length=500, blank=True, db_index=True)
    status_code = models.PositiveIntegerField(default=200)
    duration_ms = models.PositiveIntegerField(default=0)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=500, blank=True)
    description = models.TextField(blank=True)
    payload = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = "audit_logs"
        ordering = ("-created_at", "-id")
        indexes = [
            models.Index(fields=["user_role", "created_at"]),
            models.Index(fields=["module", "action"]),
        ]


class CourseReview(TimestampedModel):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name="reviews")
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="course_reviews")
    rating = models.PositiveSmallIntegerField(default=5, validators=[MinValueValidator(1), MaxValueValidator(5)])
    review_title = models.CharField(max_length=220, blank=True)
    comment = models.TextField(blank=True)
    is_approved = models.BooleanField(default=True, db_index=True)
    response = models.TextField(blank=True)
    responded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="review_responses")

    class Meta:
        db_table = "course_reviews"
        ordering = ("-created_at", "-id")


class CommunityPost(TimestampedModel):
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="community_posts")
    course = models.ForeignKey(Course, null=True, blank=True, on_delete=models.SET_NULL, related_name="community_posts")
    title = models.CharField(max_length=240)
    content = models.TextField()
    category = models.CharField(max_length=120, default="General Discussion")
    tags = models.JSONField(default=list, blank=True)
    upvotes = models.PositiveIntegerField(default=0)
    is_pinned = models.BooleanField(default=False, db_index=True)

    class Meta:
        db_table = "community_posts"
        ordering = ("-is_pinned", "-created_at", "-id")


class CommunityComment(TimestampedModel):
    post = models.ForeignKey(CommunityPost, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="community_comments")
    comment = models.TextField()

    class Meta:
        db_table = "community_comments"
        ordering = ("created_at", "id")
