from django.conf import settings
from django.db import models
from django.utils import timezone


class LiveClass(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='live_classes')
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
