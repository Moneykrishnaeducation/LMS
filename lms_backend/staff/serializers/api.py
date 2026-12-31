from django.db import OperationalError, ProgrammingError
from rest_framework import serializers
from admin.models import Assignment, AssignmentGrade, AssignmentSubmission, Course, Lesson, LiveSession, QueryReply, Quiz, StudentQuery, User, ZoomLiveParticipant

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
        fields = ("id", "username", "first_name", "last_name", "email", "phone_number", "avatar_url", "role", "created_by")
        read_only_fields = fields

class StaffLessonSerializer(serializers.ModelSerializer):
    section_id = serializers.IntegerField(source="section.id", read_only=True)
    section_title = serializers.CharField(source="section.title", read_only=True)
    course_id = serializers.IntegerField(source="section.course_id", read_only=True)
    course_title = serializers.CharField(source="section.course.title", read_only=True)
    lesson_type = serializers.SerializerMethodField()
    sort_order = serializers.IntegerField(source="position", read_only=True)
    video_url = serializers.SerializerMethodField()
    youtube_url = serializers.SerializerMethodField()
    is_downloadable = serializers.BooleanField(default=False, read_only=True)

    class Meta:
        model = Lesson
        fields = (
            "id",
            "section",
            "section_id",
            "section_title",
            "course_id",
            "course_title",
            "title",
            "description",
            "video",
            "content_url",
            "video_url",
            "youtube_url",
            "lesson_type",
            "duration_seconds",
            "position",
            "sort_order",
            "is_preview",
            "is_downloadable",
            "is_published",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")
        extra_kwargs = {"position": {"required": False}}
        validators = []

    def _resolved_video_url(self, obj):
        if obj.video:
            url = obj.video.source_url or obj.video.storage_key or ""
            if url:
                return url
        return obj.content_url or ""

    def get_lesson_type(self, obj):
        url = self._resolved_video_url(obj).lower()
        if any(url.endswith(ext) for ext in (".pdf",)):
            return "pdf"
        if any(url.endswith(ext) for ext in (".ppt", ".pptx", ".pps")):
            return "ppt"
        return "video"

    def get_video_url(self, obj):
        return self._resolved_video_url(obj)

    def get_youtube_url(self, obj):
        url = self._resolved_video_url(obj)
        return url if ("youtube.com" in url or "youtu.be" in url) else ""

class StaffQuizSerializer(serializers.ModelSerializer):
    attempts_count = serializers.SerializerMethodField()

    class Meta:
        model = Quiz
        fields = "__all__"
        read_only_fields = ("id", "created_at", "updated_at", "created_by")

    def get_attempts_count(self, obj):
        return obj.attempts.count()

class StaffAssignmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Assignment
        fields = "__all__"
        read_only_fields = ("id", "created_at", "updated_at", "assigned_by")

class StaffSubmissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssignmentSubmission
        fields = "__all__"
        read_only_fields = ("id", "assignment", "student", "text_answer", "file_url", "submitted_at", "status", "created_at", "updated_at")

class StaffGradeSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssignmentGrade
        fields = "__all__"
        read_only_fields = ("id", "graded_by", "graded_at", "created_at", "updated_at")

class StaffLiveSessionSerializer(serializers.ModelSerializer):
    participants_count = serializers.SerializerMethodField()
    attended_count = serializers.SerializerMethodField()
    watching_count = serializers.SerializerMethodField()

    class Meta:
        model = LiveSession
        fields = "__all__"
        read_only_fields = ("id", "host", "created_at", "updated_at")

    def get_participants_count(self, obj):
        try:
            return obj.zoom_participants.count()
        except (ProgrammingError, OperationalError):
            return obj.registrations.count()

    def get_attended_count(self, obj):
        try:
            return obj.zoom_participants.filter(joined_at__isnull=False).count()
        except (ProgrammingError, OperationalError):
            return obj.attendances.filter(is_present=True).count()

    def get_watching_count(self, obj):
        try:
            return obj.zoom_participants.filter(is_present=True).count()
        except (ProgrammingError, OperationalError):
            return 0

class StaffQuerySerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()
    comments = serializers.SerializerMethodField()
    is_pinned = serializers.SerializerMethodField()
    course_title = serializers.CharField(source='course.title', read_only=True, allow_null=True)
    lesson_title = serializers.CharField(source='lesson.title', read_only=True, allow_null=True)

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
            role = (getattr(author, "role", "") or "").strip().lower() if author else ""
            if author and (getattr(author, "is_superuser", False) or role in ("admin", "administrator")):
                author_role = "Admin"
            elif author and (getattr(author, "is_staff", False) or role in ("staff", "instructor")):
                author_role = "Instructor"
            else:
                author_role = "Student"
            items.append(
                {
                    "id": r.id,
                    "author_name": name,
                    "author_role": author_role,
                    "comment": r.message,
                    "created_at": r.created_at.isoformat() if r.created_at else "",
                }
            )
        return items

class StaffReplySerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()

    class Meta:
        model = QueryReply
        fields = "__all__"
        read_only_fields = ("id", "author", "author_name", "author_role", "created_at", "updated_at")

    def get_author_name(self, obj):
        user = obj.author
        return (user.get_full_name() or "").strip() or user.username or user.email

    def get_author_role(self, obj):
        user = obj.author
        role = (getattr(user, "role", "") or "").strip().lower()
        if getattr(user, "is_superuser", False) or role in ("admin", "administrator"):
            return "Admin"
        if getattr(user, "is_staff", False) or role in ("staff", "instructor"):
            return "Instructor"
        return "Student"
