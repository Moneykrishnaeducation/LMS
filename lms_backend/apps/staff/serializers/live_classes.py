from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from rest_framework import serializers

from ..models import LiveClass, LiveClassParticipant, ZoomRecording, ZoomWebhookLog
from apps.roles_permissions.roles_permissions__permissions import (\n    get_active_user_roles,\n    is_account_manager_user,\n    is_admin_user,\n    is_staff_or_admin_user,\n)


def get_user_role(user) -> str:
    """Resolve live-class visibility from active, non-expired role assignments."""
    if not user or not getattr(user, 'is_authenticated', False):
        return 'anonymous'
    if is_admin_user(user):
        return 'admin'

    # Keep the legacy instructor ownership distinction, but only consider
    # active and non-expired assignments. Central RBAC maps Instructor to Staff
    # for permission checks; this label is used for meeting-data visibility.
    active_codes = {
        (assignment.role.code or '').strip().lower()
        for assignment in get_active_user_roles(user)
        if assignment.role_id and assignment.role
    }
    if 'instructor' in active_codes:
        return 'instructor'
    if is_staff_or_admin_user(user):
        return 'staff'
    return 'student'


def compute_join_policy(live_class: LiveClass):
    now = timezone.now()
    status_val = (live_class.status or 'scheduled').lower()

    if status_val == 'cancelled':
        return False, 'This meeting has been cancelled.', None
    if status_val == 'completed':
        return False, 'This live session has already ended.', None
    if status_val == 'live':
        return True, 'Meeting is live now.', now.isoformat()
    if live_class.join_before_host:
        return True, 'Join before host is enabled.', now.isoformat()

    window_minutes = int(getattr(settings, 'ZOOM_JOIN_WINDOW_MINUTES_BEFORE', 15))
    open_at = live_class.scheduled_start - timedelta(minutes=window_minutes)
    if now >= open_at:
        return True, 'Meeting room is open for joining.', open_at.isoformat()

    return (
        False,
        f'Join button opens {window_minutes} minutes before the scheduled start time.',
        open_at.isoformat(),
    )


class ZoomRecordingSerializer(serializers.ModelSerializer):
    class Meta:
        model = ZoomRecording
        fields = [
            'id',
            'live_class',
            'zoom_recording_id',
            'recording_type',
            'file_type',
            'play_url',
            'download_url',
            'status',
            'recording_start',
            'recording_end',
            'file_size',
            'created_at',
        ]


class ZoomWebhookLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ZoomWebhookLog
        fields = [
            'id',
            'event_type',
            'event_ts',
            'zoom_meeting_id',
            'live_class',
            'processed',
            'processing_notes',
            'received_at',
        ]


class LiveClassParticipantSerializer(serializers.ModelSerializer):
    student_id = serializers.IntegerField(source='student.id', read_only=True, allow_null=True)
    student_name = serializers.SerializerMethodField()
    student_email = serializers.SerializerMethodField()

    class Meta:
        model = LiveClassParticipant
        fields = '__all__'

    def get_fields(self):
        fields = super().get_fields()
        if self.instance is not None and not is_account_manager_user(getattr(self.context.get('request'), 'user', None)):
            for field_name in ('live_class', 'student'):
                if field_name in fields:
                    fields[field_name].read_only = True
        return fields

    def get_student_name(self, obj):
        if obj.participant_name:
            return obj.participant_name
        if obj.student:
            name = f"{obj.student.first_name} {obj.student.last_name}".strip()
            return name or obj.student.username or obj.student.email
        return obj.participant_email or 'Zoom Guest'

    def get_student_email(self, obj):
        if obj.participant_email:
            return obj.participant_email
        if obj.student:
            return obj.student.email
        return ''


class LiveClassSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField(source='course.id', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)
    instructor_id = serializers.IntegerField(source='instructor.id', read_only=True)
    instructor_email = serializers.EmailField(source='instructor.email', read_only=True)
    instructor_name = serializers.SerializerMethodField()
    participants_count = serializers.SerializerMethodField()
    attended_count = serializers.SerializerMethodField()
    is_registered = serializers.SerializerMethodField()
    has_start_url = serializers.SerializerMethodField()
    is_zoom_meeting = serializers.SerializerMethodField()
    can_join = serializers.SerializerMethodField()
    join_policy_message = serializers.SerializerMethodField()
    join_available_at = serializers.SerializerMethodField()
    recordings = ZoomRecordingSerializer(many=True, read_only=True)

    class Meta:
        model = LiveClass
        # Security: never expose sensitive host `start_url` on general serialization.
        exclude = ('start_url',)

    def get_instructor_name(self, obj):
        if obj.instructor:
            name = f"{obj.instructor.first_name} {obj.instructor.last_name}".strip()
            return name or obj.instructor.username or obj.instructor.email
        return 'Course Instructor'

    def get_participants_count(self, obj):
        if hasattr(obj, 'participants'):
            return obj.participants.filter(status__in=['registered', 'attended']).count()
        return 0

    def get_attended_count(self, obj):
        if hasattr(obj, 'participants'):
            return obj.participants.filter(status='attended').count()
        return obj.attended_count or 0

    def get_is_registered(self, obj):
        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            return obj.participants.filter(
                student=request.user,
                status__in=['registered', 'attended'],
            ).exists()
        return False

    def get_has_start_url(self, obj):
        return bool(obj.start_url)

    def get_is_zoom_meeting(self, obj):
        return obj.meeting_provider == 'zoom' and bool(obj.zoom_meeting_id)

    def get_can_join(self, obj):
        can_join, _, _ = compute_join_policy(obj)
        return can_join

    def get_join_policy_message(self, obj):
        _, msg, _ = compute_join_policy(obj)
        return msg

    def get_join_available_at(self, obj):
        _, _, open_at = compute_join_policy(obj)
        return open_at

    def validate_recording_url(self, value):
        url = (value or '').strip()
        if not url:
            return ''
        lower = url.lower()
        if 'zoom.us/j/' in lower or 'zoom.us/s/' in lower or 'zoom.us/w/' in lower:
            raise serializers.ValidationError(
                'Recording URL cannot be a Zoom meeting join or start link. Provide a video file URL or Zoom Cloud Recording (/rec/) link.'
            )
        return url

    def to_representation(self, instance):
        data = super().to_representation(instance)
        rec_url = (data.get('recording_url') or '').lower()
        if 'zoom.us/j/' in rec_url or 'zoom.us/s/' in rec_url or 'zoom.us/w/' in rec_url:
            data['recording_url'] = ''
        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        role = get_user_role(user)
        if role not in ('admin', 'staff', 'instructor'):
            # Only reveal meeting_password and personal join URL when registered or in join window
            is_reg = data.get('is_registered', False)
            if not is_reg:
                data['meeting_password'] = None
                data['meeting_url'] = None
                data['recording_url'] = None
                data['recordings'] = []
        return data


__all__ = [
    'LiveClassSerializer',
    'LiveClassParticipantSerializer',
    'ZoomRecordingSerializer',
    'ZoomWebhookLogSerializer',
    'get_user_role',
    'compute_join_policy',
]
