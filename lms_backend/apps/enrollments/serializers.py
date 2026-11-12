from rest_framework import serializers
from .models import Enrollment
from apps.courses.serializers import CourseSerializer
from apps.courses.models import Course


class EnrollmentSerializer(serializers.ModelSerializer):
    course = CourseSerializer(read_only=True)
    course_id = serializers.PrimaryKeyRelatedField(
        queryset=Course.objects.all(), 
        source='course', 
        write_only=True, 
        required=False
    )
    student_name = serializers.SerializerMethodField()
    student_email = serializers.EmailField(source='student.email', read_only=True)

    class Meta:
        model = Enrollment
        fields = '__all__'

    def get_student_name(self, obj):
        if obj.student:
            name = f"{obj.student.first_name} {obj.student.last_name}".strip()
            return name or obj.student.username or obj.student.email
        return 'Student'

    def to_representation(self, instance):
        data = super().to_representation(instance)
        try:
            data['progress_percentage'] = float(data.get('progress_percentage') or 0.0)
        except (ValueError, TypeError):
            data['progress_percentage'] = 0.0

        if instance.course and not isinstance(data.get('course'), dict):
            data['course'] = CourseSerializer(instance.course).data
        return data


__all__ = ['EnrollmentSerializer']
