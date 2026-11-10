from django.conf import settings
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
