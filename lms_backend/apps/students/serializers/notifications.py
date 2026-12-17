from rest_framework import serializers
from ..models import Notification, NotificationPreference


class NotificationSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)

    class Meta:
        model = Notification
        fields = [
            'id',
            'user',
            'user_email',
            'title',
            'message',
            'notification_type',
            'reference_type',
            'reference_id',
            'is_read',
            'read_at',
            'created_at',
        ]
        read_only_fields = ['id', 'user', 'user_email', 'read_at', 'created_at']
        extra_kwargs = {
            'user': {'required': False},
        }


class NotificationPreferenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationPreference
        fields = [
            'id',
            'user',
            'email_enabled',
            'push_enabled',
            'in_app_enabled',
            'sms_enabled',
            'webinars_enabled',
            'assignments_enabled',
            'community_enabled',
            'security_enabled',
            'marketing_enabled',
            'updated_at',
        ]
        read_only_fields = ['id', 'user', 'updated_at']
