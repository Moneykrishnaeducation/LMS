from rest_framework import serializers

from apps.instructors.modules.live_classes.models import LiveClassParticipant
from .models import AttendanceRecord, AttendanceSession
from apps.roles_permissions.permissions import is_account_manager_user


class AttendanceSessionSerializer(serializers.ModelSerializer):
    live_class_title = serializers.CharField(source='live_class.title', read_only=True)
    instructor_name = serializers.SerializerMethodField()

    class Meta:
        model = AttendanceSession
        fields = '__all__'
        read_only_fields = ['id', 'created_at']

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        if self.instance is not None and not is_account_manager_user(user):
            for field_name in ('instructor',):
                if field_name in fields:
                    fields[field_name].read_only = True
        return fields

    def get_instructor_name(self, obj):
        if obj.instructor:
            name = f"{obj.instructor.first_name} {obj.instructor.last_name}".strip()
            return name or obj.instructor.username or obj.instructor.email
        return ''


class AttendanceRecordSerializer(serializers.ModelSerializer):
    live_class_id = serializers.IntegerField(source='attendance_session.live_class_id', read_only=True)
    live_class_title = serializers.SerializerMethodField()
    student_name = serializers.SerializerMethodField()
    student_email = serializers.EmailField(source='student.email', read_only=True)
    joined_at = serializers.SerializerMethodField()
    left_at = serializers.SerializerMethodField()
    duration_minutes = serializers.SerializerMethodField()
    status = serializers.CharField(source='attendance_status', read_only=True)

    class Meta:
        model = AttendanceRecord
        fields = '__all__'
        read_only_fields = ['id', 'marked_by', 'marked_at']

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        if self.instance is not None and not is_account_manager_user(user):
            for field_name in ('attendance_session', 'student'):
                if field_name in fields:
                    fields[field_name].read_only = True
        return fields

    def _get_participant(self, obj):
        if not hasattr(obj, '_cached_live_participant'):
            part = None
            if obj.attendance_session and obj.attendance_session.live_class_id and obj.student_id:
                part = LiveClassParticipant.objects.filter(
                    live_class_id=obj.attendance_session.live_class_id,
                    student_id=obj.student_id,
                ).first()
            obj._cached_live_participant = part
        return obj._cached_live_participant

    def get_live_class_title(self, obj):
        if obj.attendance_session and obj.attendance_session.live_class:
            return obj.attendance_session.live_class.title
        return f"Session #{obj.attendance_session_id}"

    def get_student_name(self, obj):
        part = self._get_participant(obj)
        if part and part.participant_name:
            return part.participant_name
        if obj.student:
            name = f"{obj.student.first_name} {obj.student.last_name}".strip()
            return name or obj.student.username or obj.student.email
        return 'Student'

    def get_joined_at(self, obj):
        part = self._get_participant(obj)
        if part and part.joined_at:
            return part.joined_at.isoformat()
        return obj.marked_at.isoformat() if obj.marked_at else None

    def get_left_at(self, obj):
        part = self._get_participant(obj)
        return part.left_at.isoformat() if (part and part.left_at) else None

    def get_duration_minutes(self, obj):
        part = self._get_participant(obj)
        return part.attendance_minutes if part else 0


__all__ = ['AttendanceSessionSerializer', 'AttendanceRecordSerializer']
