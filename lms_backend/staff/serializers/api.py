from rest_framework import serializers
from admin.models import Assignment, AssignmentGrade, AssignmentSubmission, Course, Lesson, LiveSession, QueryReply, Quiz, StudentQuery, User

def serialize_course_sections(course):
    sections_data = []
    for sec in course.sections.prefetch_related("lessons__video").order_by("position", "id"):
        lessons_data = []
        for lesson in sec.lessons.select_related("video").order_by("position", "id"):
            video_url = ""
            if lesson.video:
                video_url = lesson.video.source_url or lesson.video.storage_key or ""
            if not video_url:
                video_url = lesson.content_url or ""
            is_yt = "youtube.com" in video_url or "youtu.be" in video_url
            lessons_data.append(
                {
                    "id": lesson.id,
                    "section_id": sec.id,
                    "title": lesson.title,
                    "description": lesson.description,
                    "lesson_type": "video",
                    "duration_seconds": lesson.duration_seconds,
                    "sort_order": lesson.position,
                    "position": lesson.position,
                    "is_preview": lesson.is_preview,
                    "is_downloadable": False,
                    "is_published": lesson.is_published,
                    "video_url": video_url,
                    "youtube_url": video_url if is_yt else "",
                    "content_url": lesson.content_url or video_url,
                }
            )
        sections_data.append(
            {
                "id": sec.id,
                "course_id": course.id,
                "title": sec.title,
                "description": sec.description,
                "sort_order": sec.position,
                "position": sec.position,
                "is_published": sec.is_published,
                "lessons": lessons_data,
            }
        )
    return sections_data


class StaffCourseSerializer(serializers.ModelSerializer):
    sections = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = "__all__"
        read_only_fields = ("id", "created_at", "updated_at", "created_by", "updated_by")

    def get_sections(self, obj):
        return serialize_course_sections(obj)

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
    author_name = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()
    comments = serializers.SerializerMethodField()
    is_pinned = serializers.SerializerMethodField()

    class Meta:
        model = StudentQuery
        fields = "__all__"
        read_only_fields = ("id", "student", "created_at", "updated_at")

    def get_author_name(self, obj):
        u = getattr(obj, "student", None)
        if not u:
            return "Community Member"
        return (u.get_full_name() or "").strip() or u.username or u.email

    def get_author_role(self, obj):
        u = getattr(obj, "student", None)
        if not u:
            return "Student"
        role = (getattr(u, "role", "") or "").lower()
        return "Instructor" if role in ("staff", "admin") else "Student"

    def get_is_pinned(self, obj):
        return obj.priority == StudentQuery.Priority.HIGH

    def get_comments(self, obj):
        items = []
        for r in obj.replies.select_related("author").order_by("created_at", "id"):
            author = getattr(r, "author", None)
            name = ((author.get_full_name() or "").strip() or author.username or author.email) if author else "Instructor"
            items.append(
                {
                    "id": r.id,
                    "author_name": name,
                    "comment": r.message,
                    "created_at": r.created_at.isoformat() if r.created_at else "",
                }
            )
        return items

class StaffReplySerializer(serializers.ModelSerializer):
    class Meta:
        model = QueryReply
        fields = "__all__"
        read_only_fields = ("id", "author", "created_at", "updated_at")
