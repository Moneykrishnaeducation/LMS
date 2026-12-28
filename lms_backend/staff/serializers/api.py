from rest_framework import serializers
from admin.models import Assignment, AssignmentGrade, AssignmentSubmission, Course, Lesson, LiveSession, Quiz, StudentQuery, QueryReply, User

class StaffCourseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Course
        fields = ("id", "category", "title", "slug", "short_description", "description", "thumbnail_url", "status", "access_type", "estimated_duration_minutes")
        read_only_fields = fields

class StaffStudentSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "first_name", "last_name", "email", "phone_number", "avatar_url")
        read_only_fields = fields

class StaffLessonSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lesson
        fields = "__all__"
        read_only_fields = ("id", "created_at", "updated_at")

class StaffQuizSerializer(serializers.ModelSerializer):
    class Meta:
        model = Quiz
        fields = "__all__"
        read_only_fields = ("id", "created_at", "updated_at", "created_by")

class StaffAssignmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Assignment
        fields = "__all__"
        read_only_fields = ("id", "created_at", "updated_at", "assigned_by")

class StaffSubmissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssignmentSubmission
        fields = "__all__"
        read_only_fields = fields

class StaffGradeSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssignmentGrade
        fields = "__all__"
        read_only_fields = ("id", "graded_by", "graded_at", "created_at", "updated_at")

class StaffLiveSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = LiveSession
        fields = "__all__"
        read_only_fields = ("id", "host", "created_at", "updated_at")

class StaffQuerySerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentQuery
        fields = "__all__"
        read_only_fields = ("id", "student", "created_at", "updated_at")

class StaffReplySerializer(serializers.ModelSerializer):
    class Meta:
        model = QueryReply
        fields = "__all__"
        read_only_fields = ("id", "author", "created_at", "updated_at")
