from rest_framework import serializers
from .models import LiveClass, LiveClassParticipant


class LiveClassParticipantSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    student_email = serializers.EmailField(source='student.email', read_only=True)

    class Meta:
        model = LiveClassParticipant
        fields = '__all__'

    def get_student_name(self, obj):
        if obj.student:
            name = f"{obj.student.first_name} {obj.student.last_name}".strip()
            return name or obj.student.username or obj.student.email
        return 'Student'


class LiveClassSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField(source='course.id', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)
    instructor_id = serializers.IntegerField(source='instructor.id', read_only=True)
    instructor_email = serializers.EmailField(source='instructor.email', read_only=True)
    instructor_name = serializers.SerializerMethodField()
    participants_count = serializers.SerializerMethodField()
    is_registered = serializers.SerializerMethodField()

    class Meta:
        model = LiveClass
        fields = '__all__'

    def get_instructor_name(self, obj):
        if obj.instructor:
            name = f"{obj.instructor.first_name} {obj.instructor.last_name}".strip()
            return name or obj.instructor.username or obj.instructor.email
        return 'Course Instructor'

    def get_participants_count(self, obj):
        if hasattr(obj, 'participants'):
            return obj.participants.filter(status='registered').count()
        return 0

    def get_is_registered(self, obj):
        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            return obj.participants.filter(student=request.user, status='registered').exists()
        return False


__all__ = ['LiveClassSerializer', 'LiveClassParticipantSerializer']
