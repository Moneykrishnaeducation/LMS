from rest_framework import serializers
from .models import StudentProfile, StudentNote


class StudentProfileSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.SerializerMethodField()

    class Meta:
        model = StudentProfile
        fields = '__all__'

    def get_user_name(self, obj):
        if obj.user:
            name = f"{obj.user.first_name} {obj.user.last_name}".strip()
            return name or obj.user.username or obj.user.email
        return 'Student'


class StudentNoteSerializer(serializers.ModelSerializer):
    staff_email = serializers.EmailField(source='staff.email', read_only=True)

    class Meta:
        model = StudentNote
        fields = '__all__'


__all__ = ['StudentProfileSerializer', 'StudentNoteSerializer']
