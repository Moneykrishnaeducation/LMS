from rest_framework import serializers
from .models import Enrollment
from apps.instructors.modules.courses.serializers import CourseSerializer
from apps.instructors.modules.courses.models import Course
from apps.roles_permissions.permissions import is_account_manager_user


class EnrollmentSerializer(serializers.ModelSerializer):
    course = CourseSerializer(read_only=True)
    course_id = serializers.PrimaryKeyRelatedField(
        queryset=Course.objects.all(), 
        source='course', 
        write_only=True, 
        required=False
    )
    student = serializers.PrimaryKeyRelatedField(read_only=True)
    student_id = serializers.IntegerField(source='student.id', read_only=True)
    student_name = serializers.SerializerMethodField()
    student_email = serializers.EmailField(source='student.email', read_only=True)
    student_avatar = serializers.SerializerMethodField()

    class Meta:
        model = Enrollment
        fields = '__all__'
        read_only_fields = ['student', 'enrolled_at', 'order_id']

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        if not is_account_manager_user(user):
            for field_name in ('status', 'progress_percentage', 'completed_at', 'started_at', 'expiry_date'):
                if field_name in fields:
                    fields[field_name].read_only = True
        if self.instance is not None and 'course_id' in fields:
            fields['course_id'].read_only = True
        return fields

    def to_internal_value(self, data):
        data = data.copy() if hasattr(data, 'copy') else dict(data)
        if 'course' in data and not isinstance(data.get('course'), dict) and 'course_id' not in data:
            data['course_id'] = data.pop('course')
        return super().to_internal_value(data)

    def get_student_name(self, obj):
        if obj.student:
            name = f"{obj.student.first_name} {obj.student.last_name}".strip()
            return name or obj.student.username or obj.student.email
        return 'Student'

    def get_student_avatar(self, obj):
        if obj.student and getattr(obj.student, 'profile_image', None):
            return obj.student.profile_image
        return None

    def to_representation(self, instance):
        data = super().to_representation(instance)
        try:
            progress = float(data.get('progress_percentage') or 0.0)
        except (ValueError, TypeError):
            progress = 0.0

        if instance.status == 'completed' or progress >= 100.0:
            progress = 100.0

        data['progress_percentage'] = progress

        if instance.course and not isinstance(data.get('course'), dict):
            data['course'] = CourseSerializer(instance.course).data
        return data


__all__ = ['EnrollmentSerializer']
