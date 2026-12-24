from rest_framework import serializers
from ..models import StudentProfile, StudentNote, StudentVerification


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
        read_only_fields = ['id', 'user', 'student_code', 'status', 'registration_source', 'created_at', 'updated_at']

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
        read_only_fields = ['id', 'staff', 'created_at', 'updated_at']


class StudentVerificationSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.SerializerMethodField()
    user_avatar = serializers.CharField(source='user.profile_image', read_only=True)
    id_proof_type_display = serializers.CharField(source='get_id_proof_type_display', read_only=True)
    address_proof_type_display = serializers.CharField(source='get_address_proof_type_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    reviewed_by_email = serializers.EmailField(source='reviewed_by.email', read_only=True)
    id_proof_file_url = serializers.SerializerMethodField()
    address_proof_file_url = serializers.SerializerMethodField()

    class Meta:
        model = StudentVerification
        fields = [
            'id', 'user', 'user_email', 'user_name', 'user_avatar',
            'id_proof_type', 'id_proof_type_display', 'id_proof_number',
            'id_proof_file', 'id_proof_file_url', 'id_proof_url', 'id_proof_name',
            'address_proof_type', 'address_proof_type_display',
            'address_proof_file', 'address_proof_file_url', 'address_proof_url', 'address_proof_name',
            'residential_address', 'city', 'state', 'country', 'postal_code',
            'status', 'status_display', 'admin_notes', 'rejection_reason',
            'reviewed_by', 'reviewed_by_email', 'reviewed_at',
            'submitted_at', 'updated_at'
        ]
        read_only_fields = [
            'id', 'user', 'user_email', 'user_name', 'user_avatar',
            'status', 'status_display', 'reviewed_by', 'reviewed_by_email',
            'reviewed_at', 'submitted_at', 'updated_at', 'admin_notes', 'rejection_reason'
        ]

    def get_user_name(self, obj):
        if obj.user:
            name = f"{obj.user.first_name} {obj.user.last_name}".strip()
            return name or obj.user.username or obj.user.email
        return 'Student'

    def get_id_proof_file_url(self, obj):
        if obj.id_proof_file:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.id_proof_file.url)
            return obj.id_proof_file.url
        return obj.id_proof_url or None

    def get_address_proof_file_url(self, obj):
        if obj.address_proof_file:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.address_proof_file.url)
            return obj.address_proof_file.url
        return obj.address_proof_url or None


__all__ = ['StudentProfileSerializer', 'StudentNoteSerializer', 'StudentVerificationSerializer']
