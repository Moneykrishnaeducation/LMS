from rest_framework import serializers
from admin.models import Assignment, AssignmentGrade, AssignmentSubmission, Course, CourseSection, Lesson, LiveSession, Quiz, StudentQuery, QueryReply, User


class StaffCourseLessonSerializer(serializers.ModelSerializer):
    section_id = serializers.IntegerField(read_only=True)
    sort_order = serializers.IntegerField(source="position", read_only=True)

    class Meta:
        model = Lesson
        fields = (
            "id",
            "section_id",
            "title",
            "description",
            "content_url",
            "duration_seconds",
            "position",
            "sort_order",
            "is_preview",
            "is_published",
        )
        read_only_fields = fields

    def to_representation(self, instance):
        data = super().to_representation(instance)
        url = data.get("content_url") or (
            instance.video.source_url if instance.video_id and instance.video else ""
        )
        lower_url = url.lower()
        is_pdf = lower_url.endswith(".pdf")
        is_ppt = lower_url.endswith((".ppt", ".pptx"))
        is_doc = is_pdf or is_ppt or lower_url.endswith((".doc", ".docx"))
        data["video_url"] = url if url and not is_doc else None
        data["attachment_url"] = url if is_doc else None
        data["lesson_type"] = "pdf" if is_pdf else ("ppt" if is_ppt else ("text" if not url else "video"))
        return data


class StaffCourseSectionSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField(read_only=True)
    sort_order = serializers.IntegerField(source="position", read_only=True)
    lessons = StaffCourseLessonSerializer(many=True, read_only=True)

    class Meta:
        model = CourseSection
        fields = ("id", "course_id", "title", "description", "position", "sort_order", "is_published", "lessons")
        read_only_fields = fields


class StaffCourseSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    students_count = serializers.IntegerField(read_only=True, default=0)
    sections = StaffCourseSectionSerializer(many=True, read_only=True)

    class Meta:
        model = Course
        fields = (
            "id",
            "category",
            "category_name",
            "title",
            "slug",
            "short_description",
            "description",
            "thumbnail_url",
            "status",
            "access_type",
            "estimated_duration_minutes",
            "students_count",
            "sections",
            "created_at",
            "updated_at",
        )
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
