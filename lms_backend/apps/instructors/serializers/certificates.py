from rest_framework import serializers
from ..models import Certificate


class CertificateSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField(source='course.id', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)
    student_name = serializers.SerializerMethodField()
    student_email = serializers.EmailField(source='student.email', read_only=True)
    instructor_name = serializers.SerializerMethodField()
    issue_date = serializers.DateTimeField(source='issued_at', read_only=True)
    verification_url = serializers.SerializerMethodField()
    grade_percentage = serializers.SerializerMethodField()

    class Meta:
        model = Certificate
        fields = '__all__'

    def get_student_name(self, obj):
        if obj.student:
            name = f"{obj.student.first_name} {obj.student.last_name}".strip()
            return name or obj.student.username or obj.student.email
        return 'Student'

    def get_instructor_name(self, obj):
        if obj.course and obj.course.instructor:
            name = f"{obj.course.instructor.first_name} {obj.course.instructor.last_name}".strip()
            return name or obj.course.instructor.username or obj.course.instructor.email
        return 'Course Instructor'

    def get_verification_url(self, obj):
        return f"/certificates/verify/{obj.verification_code}"

    def get_grade_percentage(self, obj):
        return 100


class PublicCertificateVerificationSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source='course.title', read_only=True)
    student_name = serializers.SerializerMethodField()
    instructor_name = serializers.SerializerMethodField()
    issue_date = serializers.DateTimeField(source='issued_at', read_only=True)

    class Meta:
        model = Certificate
        fields = ['certificate_number', 'course_title', 'student_name', 'instructor_name', 'issue_date', 'status']

    def get_student_name(self, obj):
        if obj.student:
            return f"{obj.student.first_name} {obj.student.last_name}".strip() or obj.student.username
        return 'Student'

    def get_instructor_name(self, obj):
        if obj.course and obj.course.instructor:
            return f"{obj.course.instructor.first_name} {obj.course.instructor.last_name}".strip() or obj.course.instructor.username
        return 'Course Instructor'


__all__ = ['CertificateSerializer', 'PublicCertificateVerificationSerializer']
