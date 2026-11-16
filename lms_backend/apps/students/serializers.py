from rest_framework import serializers
from .models import StudentProfile, StudentNote


class StudentProfileSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.SerializerMethodField()
    name = serializers.SerializerMethodField()
    email = serializers.EmailField(source='user.email', read_only=True)
    avatar = serializers.CharField(source='user.profile_image', read_only=True)
    enrolled_courses = serializers.SerializerMethodField()
    progress_average = serializers.SerializerMethodField()
    last_active = serializers.SerializerMethodField()

    class Meta:
        model = StudentProfile
        fields = '__all__'

    def get_user_name(self, obj):
        if obj.user:
            name = f"{obj.user.first_name} {obj.user.last_name}".strip()
            return name or obj.user.username or obj.user.email
        return 'Student'

    def get_name(self, obj):
        return self.get_user_name(obj)

    def get_enrolled_courses(self, obj):
        if obj.user and hasattr(obj.user, 'enrollments'):
            return list(obj.user.enrollments.values_list('course__title', flat=True))
        return []

    def get_progress_average(self, obj):
        if obj.user and hasattr(obj.user, 'enrollments'):
            from django.db.models import Avg
            avg = obj.user.enrollments.aggregate(Avg('progress_percentage'))['progress_percentage__avg']
            return round(float(avg), 1) if avg is not None else 0
        return 0

    def get_last_active(self, obj):
        if obj.user and obj.user.last_login:
            return obj.user.last_login.strftime('%b %d, %Y')
        return 'Active'


class StudentNoteSerializer(serializers.ModelSerializer):
    staff_email = serializers.EmailField(source='staff.email', read_only=True)

    class Meta:
        model = StudentNote
        fields = '__all__'


__all__ = ['StudentProfileSerializer', 'StudentNoteSerializer']
