from django.conf import settings
from django.db import models
from django.utils import timezone


class AttendanceSession(models.Model):
    id = models.BigAutoField(primary_key=True)
    live_class = models.ForeignKey('staff.LiveClass', on_delete=models.SET_NULL, null=True, blank=True, related_name='attendance_sessions')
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


class Conversation(models.Model):
    id = models.BigAutoField(primary_key=True)
    conversation_type = models.CharField(max_length=30, default='direct')
    messages = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'conversations'
        verbose_name = 'Conversation'
        verbose_name_plural = 'Conversations'

    def __str__(self):
        return f"Conversation {self.id} ({self.conversation_type})"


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
    qualification = models.CharField(max_length=200, blank=True)
    specialization = models.CharField(max_length=200, blank=True)
    years_experience = models.PositiveSmallIntegerField(default=0)
    biography = models.TextField(blank=True)
    status = models.CharField(max_length=30, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'staff_profiles'
        verbose_name = 'Staff Profile'
        verbose_name_plural = 'Staff Profiles'

    def __str__(self):
        return f"{self.employee_code} - {self.user.email}"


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
    replies = models.JSONField(default=list, blank=True)
    resolved_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'support_tickets'
        verbose_name = 'Support Ticket'
        verbose_name_plural = 'Support Tickets'

    def __str__(self):
        return f"Ticket {self.ticket_number} - {self.subject}"


# Teaching, course delivery, assessment, and live-class models belong to the Staff app.

class Assignment(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('staff.Course', on_delete=models.CASCADE, related_name='assignments')
    lesson_id = models.BigIntegerField(null=True, blank=True)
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
    files = models.JSONField(default=list, blank=True)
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


class Certificate(models.Model):
    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='certificates')
    course = models.ForeignKey('staff.Course', on_delete=models.CASCADE, related_name='certificates')
    template_name = models.CharField(max_length=150, blank=True, default='Standard Enterprise Certificate Template')
    template_file = models.CharField(max_length=500, blank=True, null=True)
    design_config = models.JSONField(default=dict, blank=True)
    certificate_number = models.CharField(max_length=100, unique=True)
    certificate_url = models.CharField(max_length=1000, blank=True, null=True)
    issued_at = models.DateTimeField(auto_now_add=True)
    verification_code = models.CharField(max_length=100, unique=True)
    status = models.CharField(max_length=30, default='pending')  # 'pending', 'approved', 'rejected'

    class Meta:
        db_table = 'certificates'
        verbose_name = 'Certificate'
        verbose_name_plural = 'Certificates'

    def __str__(self):
        return f"Certificate {self.certificate_number} for {self.student.email}"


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
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='courses_updated')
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
    sections = models.JSONField(default=list, blank=True)
    reviews = models.JSONField(default=list, blank=True)
    bookmarks = models.JSONField(default=list, blank=True)
    wishlist_user_ids = models.JSONField(default=list, blank=True)
    published_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'courses'
        verbose_name = 'Course'
        verbose_name_plural = 'Courses'
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status'], name='idx_courses_status'),
            models.Index(fields=['category'], name='idx_courses_category'),
        ]

    def __str__(self):
        return self.title

    def iter_lessons(self):
        for sec in (self.sections or []):
            for les in (sec.get('lessons') or []):
                yield sec, les

    def find_lesson(self, lesson_id):
        for sec, les in self.iter_lessons():
            if str(les.get('id')) == str(lesson_id):
                return sec, les
        return None, None

    def total_lessons_count(self):
        return sum(len(sec.get('lessons') or []) for sec in (self.sections or []))


class StaffCourseAssignment(models.Model):
    ROLE_CHOICES = (
        ('staff', 'Staff'),
        ('assistant', 'Teaching Assistant'),
        ('grader', 'Grader'),
        ('reviewer', 'Reviewer'),
    )

    id = models.BigAutoField(primary_key=True)
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='assigned_courses')
    course = models.ForeignKey('staff.Course', on_delete=models.CASCADE, related_name='staff_assignments')
    assigned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='course_assignments_created')
    assignment_role = models.CharField(max_length=50, choices=ROLE_CHOICES, default='staff')
    assigned_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=30, default='active')

    class Meta:
        db_table = 'staff_course_assignments'
        verbose_name = 'Staff Course Assignment'
        verbose_name_plural = 'Staff Course Assignments'

    def __str__(self):
        return f"{self.staff.email} assigned to {self.course.title} ({self.assignment_role})"



class LiveClass(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('staff.Course', on_delete=models.CASCADE, related_name='live_classes')
    instructor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='hosted_live_classes')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_live_classes',
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, null=True)
    meeting_provider = models.CharField(max_length=50, default='zoom')
    meeting_url = models.CharField(max_length=1000, blank=True, null=True)
    scheduled_start = models.DateTimeField()
    scheduled_end = models.DateTimeField()
    timezone = models.CharField(max_length=64, default='Asia/Kolkata')
    duration_minutes = models.IntegerField(default=60)

    # Zoom Meeting API Fields (Server-to-Server OAuth)
    zoom_meeting_id = models.CharField(max_length=64, blank=True, null=True, db_index=True)
    zoom_host_id = models.CharField(max_length=120, blank=True, null=True)
    start_url = models.TextField(blank=True, null=True)
    meeting_password = models.CharField(max_length=64, blank=True, null=True)
    auto_recording = models.CharField(max_length=20, default='cloud')
    waiting_room = models.BooleanField(default=True)
    join_before_host = models.BooleanField(default=False)
    mute_upon_entry = models.BooleanField(default=True)
    registration_required = models.BooleanField(default=False)
    zoom_settings = models.JSONField(default=dict, blank=True)
    zoom_synced_at = models.DateTimeField(blank=True, null=True)

    recording_url = models.CharField(max_length=1000, blank=True, null=True)
    staff_report = models.TextField(blank=True, null=True)
    attended_count = models.IntegerField(default=0)
    status = models.CharField(max_length=30, default='scheduled')
    started_at = models.DateTimeField(blank=True, null=True)
    ended_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'live_classes'
        verbose_name = 'Live Class'
        verbose_name_plural = 'Live Classes'
        ordering = ['-scheduled_start', '-id']

    def __str__(self):
        return f"{self.title} ({self.course.title})"


class LiveClassParticipant(models.Model):
    id = models.BigAutoField(primary_key=True)
    live_class = models.ForeignKey(LiveClass, on_delete=models.CASCADE, related_name='participants')
    student = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='live_class_participations',
    )
    participant_name = models.CharField(max_length=255, blank=True, default='')
    participant_email = models.EmailField(max_length=255, blank=True, default='', db_index=True)
    zoom_registrant_id = models.CharField(max_length=120, blank=True, null=True)
    zoom_join_url = models.TextField(blank=True, null=True)
    zoom_participant_id = models.CharField(max_length=120, blank=True, null=True)
    zoom_user_id = models.CharField(max_length=120, blank=True, null=True)
    joined_at = models.DateTimeField(blank=True, null=True)
    left_at = models.DateTimeField(blank=True, null=True)
    attendance_minutes = models.IntegerField(default=0)
    join_count = models.IntegerField(default=0)
    leave_reason = models.CharField(max_length=255, blank=True, default='')
    raw_data = models.JSONField(default=dict, blank=True)
    status = models.CharField(max_length=30, default='registered')
    registered_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = 'live_class_participants'
        verbose_name = 'Live Class Participant'
        verbose_name_plural = 'Live Class Participants'

    def __str__(self):
        label = self.student.email if self.student else (self.participant_email or self.participant_name or f'Attendee #{self.id}')
        return f"{label} in {self.live_class.title}"


class ZoomRecording(models.Model):
    id = models.BigAutoField(primary_key=True)
    live_class = models.ForeignKey(LiveClass, on_delete=models.CASCADE, related_name='recordings')
    zoom_recording_id = models.CharField(max_length=120, blank=True, null=True)
    recording_type = models.CharField(max_length=64, blank=True, null=True)
    file_type = models.CharField(max_length=32, blank=True, null=True)
    play_url = models.TextField(blank=True, null=True)
    download_url = models.TextField(blank=True, null=True)
    status = models.CharField(max_length=40, default='completed')
    recording_start = models.DateTimeField(blank=True, null=True)
    recording_end = models.DateTimeField(blank=True, null=True)
    file_size = models.BigIntegerField(default=0)
    raw_payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'zoom_recordings'
        verbose_name = 'Zoom Recording'
        verbose_name_plural = 'Zoom Recordings'
        ordering = ['-created_at']

    def __str__(self):
        return f"Recording {self.zoom_recording_id or self.id} for {self.live_class.title}"


class ZoomWebhookLog(models.Model):
    id = models.BigAutoField(primary_key=True)
    event_type = models.CharField(max_length=120, db_index=True)
    event_ts = models.BigIntegerField(blank=True, null=True)
    zoom_meeting_id = models.CharField(max_length=64, blank=True, null=True, db_index=True)
    live_class = models.ForeignKey(
        LiveClass,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='webhook_logs',
    )
    payload = models.JSONField(default=dict, blank=True)
    processed = models.BooleanField(default=False)
    processing_notes = models.TextField(blank=True, null=True)
    received_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'zoom_webhook_logs'
        verbose_name = 'Zoom Webhook Log'
        verbose_name_plural = 'Zoom Webhook Logs'
        ordering = ['-received_at']

    def __str__(self):
        return f"{self.event_type} ({self.zoom_meeting_id or 'N/A'})"


class Quiz(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('staff.Course', on_delete=models.CASCADE, related_name='quizzes')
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
