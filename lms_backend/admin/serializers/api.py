from collections.abc import Mapping
import uuid
from django.db import OperationalError, ProgrammingError, transaction
from django.db.models import Avg, Count, Q
from django.utils.text import slugify
from rest_framework import serializers
from admin.models import (
    Assignment, AssignmentGrade, AssignmentSubmission, Certificate,
    CertificateTemplate, Course, CourseCategory, CourseEnrollment,
    CourseSection, CourseStaff, EmailLog, EmailTemplate, Game, GameSession,
    Lesson, LessonProgress, LiveSession, LiveSessionAttendance,
    LiveSessionRegistration, ZoomLiveParticipant, QueryReply, Quiz, QuizAnswer, QuizAttempt,
    QuizOption, QuizQuestion, Referral, ReferralCode, ReferralReward,
    Request, RequestStatusHistory, RequestType, RewardRule, RewardTransaction,
    SignupRequest, StudentCourseProgress, StudentQuery, User, VideoAsset,
)


class UserSerializer(serializers.ModelSerializer):
    created_by = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(
            Q(role__in=[User.Role.ADMIN, User.Role.STAFF]) | Q(is_superuser=True) | Q(is_staff=True)
        ),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = User
        exclude = ("password", "groups", "user_permissions")

    def to_representation(self, instance):
        data = super().to_representation(instance)
        creator = getattr(instance, "created_by", None)
        if creator:
            creator_name = (creator.get_full_name() or "").strip() or creator.username or creator.email
            creator_email = creator.email or ""
        else:
            creator_name = ""
            creator_email = ""
        data["created_by_name"] = creator_name
        data["created_by_email"] = creator_email
        return data


class AdminSerializer(serializers.ModelSerializer):
    class Meta:
        fields = "__all__"


def serializer_for(model):
    return type(
        f"{model.__name__}AdminSerializer",
        (AdminSerializer,),
        {"Meta": type("Meta", (), {"model": model, "fields": "__all__"})},
    )


class CourseCategorySerializer(serializer_for(CourseCategory)): pass


class CourseSerializer(serializers.ModelSerializer):
    thumbnail = serializers.CharField(required=False, allow_blank=True, write_only=True)
    thumbnail_url = serializers.CharField(required=False, allow_blank=True, max_length=1000)
    subtitle = serializers.CharField(required=False, allow_blank=True, write_only=True)
    category = serializers.PrimaryKeyRelatedField(queryset=CourseCategory.objects.all(), required=False, allow_null=True)
    category_id = serializers.IntegerField(required=False, allow_null=True, write_only=True)
    slug = serializers.SlugField(required=False, allow_blank=True, max_length=240)
    sections = serializers.ListField(required=False, write_only=True)
    replace_sections = serializers.BooleanField(required=False, default=False, write_only=True)
    created_by = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = Course
        fields = "__all__"

    def validate(self, attrs):
        thumb = attrs.pop("thumbnail", None)
        if thumb is not None and not attrs.get("thumbnail_url"):
            attrs["thumbnail_url"] = thumb
        if str(attrs.get("thumbnail_url") or "").startswith("data:"):
            attrs["thumbnail_url"] = ""
        subtitle = attrs.pop("subtitle", None)
        if subtitle is not None and not attrs.get("short_description"):
            attrs["short_description"] = subtitle[:500]
        cat_id = attrs.pop("category_id", None)
        if cat_id and not attrs.get("category"):
            cat = CourseCategory.objects.filter(pk=cat_id).first()
            if cat:
                attrs["category"] = cat
        if not attrs.get("category") and not self.instance:
            default_cat = CourseCategory.objects.filter(is_active=True).order_by("display_order", "id").first()
            if not default_cat:
                default_cat, _ = CourseCategory.objects.get_or_create(
                    slug="general",
                    defaults={"name": "General", "is_active": True},
                )
            attrs["category"] = default_cat
        return attrs

    def _unique_slug(self, title: str, raw_slug: str = "") -> str:
        base = slugify(raw_slug or title) or f"course-{uuid.uuid4().hex[:6]}"
        candidate = base[:230]
        idx = 1
        while Course.objects.filter(slug=candidate).exclude(pk=getattr(self.instance, "pk", None)).exists():
            candidate = f"{base[:220]}-{idx}"
            idx += 1
        return candidate

    def _sync_sections(self, course: Course, sections_data: list, replace_sections: bool = False):
        existing_sections = {s.id: s for s in course.sections.prefetch_related("lessons").all()}
        kept_section_ids = set()

        for s_idx, sec in enumerate(sections_data or []):
            if not isinstance(sec, dict):
                continue
            sec_title = (sec.get("title") or f"Section {s_idx + 1}").strip()[:220]
            sec_desc = (sec.get("description") or "").strip()
            raw_sec_id = sec.get("id")
            sec_id = int(raw_sec_id) if raw_sec_id and str(raw_sec_id).isdigit() else None
            default_sec_pos = existing_sections[sec_id].position if (sec_id and sec_id in existing_sections) else (s_idx + 1)
            sec_pos = int(sec.get("sort_order") or sec.get("position") or default_sec_pos)
            sec_pub = bool(sec.get("is_published", existing_sections[sec_id].is_published if (sec_id and sec_id in existing_sections) else True))
            if sec_id:
                if sec_id not in existing_sections:
                    raise serializers.ValidationError({"sections": f"Section #{sec_id} does not belong to this course."})
                section_obj = existing_sections[sec_id]
                section_obj.title = sec_title
                section_obj.description = sec_desc
                section_obj.position = sec_pos
                section_obj.is_published = sec_pub
                section_obj.save(update_fields=["title", "description", "position", "is_published", "updated_at"])
            else:
                section_obj = CourseSection.objects.create(
                    course=course,
                    title=sec_title,
                    description=sec_desc,
                    position=sec_pos,
                    is_published=sec_pub,
                )
            kept_section_ids.add(section_obj.id)

            existing_lessons = {l.id: l for l in section_obj.lessons.all()}
            kept_lesson_ids = set()
            for l_idx, les in enumerate(sec.get("lessons") or []):
                if not isinstance(les, dict):
                    continue
                les_title = (les.get("title") or f"Lesson {l_idx + 1}").strip()[:220]
                les_desc = (les.get("description") or "").strip()
                content_url = (les.get("content_url") or les.get("video_url") or les.get("attachment_url") or "").strip()[:2000]
                dur_sec = int(les.get("duration_seconds") or 0)
                raw_les_id = les.get("id")
                les_id = int(raw_les_id) if raw_les_id and str(raw_les_id).isdigit() else None
                default_les_pos = existing_lessons[les_id].position if (les_id and les_id in existing_lessons) else (l_idx + 1)
                les_pos = int(les.get("sort_order") or les.get("position") or default_les_pos)
                les_prev = bool(les.get("is_preview", existing_lessons[les_id].is_preview if (les_id and les_id in existing_lessons) else False))
                les_pub = bool(les.get("is_published", existing_lessons[les_id].is_published if (les_id and les_id in existing_lessons) else True))
                if les_id:
                    if les_id not in existing_lessons:
                        raise serializers.ValidationError({"sections": f"Lesson #{les_id} does not belong to section #{section_obj.id}."})
                    lesson_obj = existing_lessons[les_id]
                    lesson_obj.title = les_title
                    lesson_obj.description = les_desc
                    lesson_obj.content_url = content_url
                    lesson_obj.duration_seconds = dur_sec
                    lesson_obj.position = les_pos
                    lesson_obj.is_preview = les_prev
                    lesson_obj.is_published = les_pub
                    lesson_obj.save(
                        update_fields=[
                            "title", "description", "content_url", "duration_seconds",
                            "position", "is_preview", "is_published", "updated_at",
                        ]
                    )
                else:
                    lesson_obj = Lesson.objects.create(
                        section=section_obj,
                        title=les_title,
                        description=les_desc,
                        content_url=content_url,
                        duration_seconds=dur_sec,
                        position=les_pos,
                        is_preview=les_prev,
                        is_published=les_pub,
                    )
                kept_lesson_ids.add(lesson_obj.id)

            if replace_sections:
                for old_les_id, old_les in existing_lessons.items():
                    if old_les_id not in kept_lesson_ids:
                        old_les.delete()

        if replace_sections:
            for old_sec_id, old_sec in existing_sections.items():
                if old_sec_id not in kept_section_ids:
                    old_sec.delete()

    @transaction.atomic
    def create(self, validated_data):
        sections_data = validated_data.pop("sections", None)
        validated_data.pop("replace_sections", None)
        validated_data["slug"] = self._unique_slug(
            validated_data.get("title", ""),
            validated_data.get("slug", ""),
        )
        course = super().create(validated_data)
        if isinstance(sections_data, list):
            self._sync_sections(course, sections_data, replace_sections=True)
        return course

    @transaction.atomic
    def update(self, instance, validated_data):
        sections_data = validated_data.pop("sections", None)
        replace_sections = bool(validated_data.pop("replace_sections", False))
        if validated_data.get("slug"):
            validated_data["slug"] = self._unique_slug(
                validated_data.get("title", instance.title),
                validated_data["slug"],
            )
        course = super().update(instance, validated_data)
        if isinstance(sections_data, list):
            self._sync_sections(course, sections_data, replace_sections=replace_sections)
        return course

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["thumbnail"] = data.get("thumbnail_url") or None
        data["subtitle"] = data.get("short_description") or ""
        creator = getattr(instance, "created_by", None)
        if creator:
            creator_name = (creator.get_full_name() or "").strip() or creator.username or creator.email
            creator_email = creator.email or ""
        else:
            creator_name = "Administrator"
            creator_email = ""
        data["created_by_name"] = creator_name
        data["created_by_email"] = creator_email
        data["updated_by_name"] = creator_name
        data["updated_by_email"] = creator_email
        data["instructor_name"] = creator_name
        data["instructor_email"] = creator_email
        sections_out = []
        for sec in instance.sections.prefetch_related("lessons").all().order_by("position", "id"):
            sec_dict = CourseSectionSerializer(sec).data
            sec_dict["sort_order"] = sec.position
            sec_dict["lessons"] = LessonSerializer(sec.lessons.all().order_by("position", "id"), many=True).data
            sections_out.append(sec_dict)
        data["sections"] = sections_out
        from admin.models import CourseReview
        agg = CourseReview.objects.filter(course=instance, is_approved=True).aggregate(
            avg_rating=Avg("rating"), total_reviews=Count("id")
        )
        data["rating"] = round(float(agg["avg_rating"]), 2) if agg["avg_rating"] is not None else 0
        data["reviews_count"] = int(agg["total_reviews"] or 0)
        return data


class CourseStaffSerializer(serializers.ModelSerializer):
    assigned_by = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = CourseStaff
        fields = "__all__"


class CourseSectionSerializer(serializers.ModelSerializer):
    sort_order = serializers.IntegerField(required=False, min_value=0, write_only=True)

    class Meta:
        model = CourseSection
        fields = "__all__"

    def to_internal_value(self, data):
        if isinstance(data, Mapping) and "sort_order" in data and "position" not in data and data.get("sort_order") not in (None, ""):
            data = data.copy()
            data["position"] = data["sort_order"]
        return super().to_internal_value(data)

    def validate(self, attrs):
        attrs.pop("sort_order", None)
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["sort_order"] = data.get("position", 0)
        return data


class VideoAssetSerializer(serializer_for(VideoAsset)): pass


class LessonSerializer(serializers.ModelSerializer):
    video_url = serializers.CharField(required=False, allow_blank=True, allow_null=True, write_only=True)
    attachment_url = serializers.CharField(required=False, allow_blank=True, allow_null=True, write_only=True)
    sort_order = serializers.IntegerField(required=False, min_value=0, write_only=True)
    lesson_type = serializers.CharField(required=False, write_only=True)

    class Meta:
        model = Lesson
        fields = "__all__"

    def to_internal_value(self, data):
        if isinstance(data, Mapping) and "sort_order" in data and "position" not in data and data.get("sort_order") not in (None, ""):
            data = data.copy()
            data["position"] = data["sort_order"]
        return super().to_internal_value(data)

    def validate(self, attrs):
        attrs.pop("lesson_type", None)
        attrs.pop("sort_order", None)
        video_url = attrs.pop("video_url", None)
        attachment_url = attrs.pop("attachment_url", None)
        if not attrs.get("content_url"):
            if video_url:
                attrs["content_url"] = video_url
            elif attachment_url:
                attrs["content_url"] = attachment_url
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        url = data.get("content_url") or ""
        is_doc = url.lower().endswith((".pdf", ".ppt", ".pptx", ".doc", ".docx"))
        data["video_url"] = url if url and not is_doc else None
        data["attachment_url"] = url if is_doc else None
        data["sort_order"] = data.get("position", 0)
        data["lesson_type"] = "pdf" if url.lower().endswith(".pdf") else ("ppt" if url.lower().endswith((".ppt", ".pptx")) else "video")
        return data
class CourseEnrollmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseEnrollment
        fields = "__all__"

    def validate_student(self, student):
        if student.is_superuser or student.is_staff or getattr(student, "role", "") in (User.Role.ADMIN, User.Role.STAFF):
            raise serializers.ValidationError("Only student accounts can be enrolled in courses.")
        return student

    def to_representation(self, instance):
        data = super().to_representation(instance)
        actor = getattr(instance, "enrolled_by", None) or getattr(getattr(instance, "course", None), "created_by", None)
        if actor:
            actor_name = (actor.get_full_name() or "").strip() or actor.username or actor.email
            actor_email = actor.email or ""
        else:
            actor_name = "Administrator"
            actor_email = ""
        data["created_by_name"] = actor_name
        data["created_by_email"] = actor_email
        data["updated_by_name"] = actor_name
        data["updated_by_email"] = actor_email
        return data
class StudentCourseProgressSerializer(serializer_for(StudentCourseProgress)): pass
class LessonProgressSerializer(serializer_for(LessonProgress)): pass
class QuizSerializer(serializers.ModelSerializer):
    attempts_count = serializers.SerializerMethodField()

    class Meta:
        model = Quiz
        fields = "__all__"

    def get_attempts_count(self, obj):
        return obj.attempts.count()
class QuizQuestionSerializer(serializer_for(QuizQuestion)): pass
class QuizOptionSerializer(serializer_for(QuizOption)): pass
class QuizAttemptSerializer(serializer_for(QuizAttempt)): pass
class QuizAnswerSerializer(serializer_for(QuizAnswer)): pass
class GameSerializer(serializer_for(Game)): pass
class GameSessionSerializer(serializer_for(GameSession)): pass
class LiveSessionSerializer(serializers.ModelSerializer):
    participants_count = serializers.SerializerMethodField()
    attended_count = serializers.SerializerMethodField()
    watching_count = serializers.SerializerMethodField()

    class Meta:
        model = LiveSession
        fields = "__all__"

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

class LiveSessionRegistrationSerializer(serializer_for(LiveSessionRegistration)): pass
class LiveSessionAttendanceSerializer(serializer_for(LiveSessionAttendance)): pass
class ReferralCodeSerializer(serializer_for(ReferralCode)): pass
class ReferralSerializer(serializer_for(Referral)): pass
class ReferralRewardSerializer(serializer_for(ReferralReward)): pass
class RewardTransactionSerializer(serializer_for(RewardTransaction)): pass
class RewardRuleSerializer(serializer_for(RewardRule)): pass
class AssignmentSerializer(serializers.ModelSerializer):
    attachment_url = serializers.CharField(required=False, allow_blank=True, allow_null=True, max_length=2000)

    class Meta:
        model = Assignment
        fields = "__all__"

    def validate_attachment_url(self, value):
        return (value or "").strip()
class AssignmentSubmissionSerializer(serializers.ModelSerializer):
    score = serializers.SerializerMethodField()
    max_score = serializers.SerializerMethodField()
    feedback = serializers.SerializerMethodField()
    graded_at = serializers.SerializerMethodField()

    class Meta:
        model = AssignmentSubmission
        fields = "__all__"

    def _get_grade(self, obj):
        try:
            return obj.grade
        except AssignmentGrade.DoesNotExist:
            return None

    def get_score(self, obj):
        grade = self._get_grade(obj)
        return float(grade.score) if grade and grade.score is not None else None

    def get_max_score(self, obj):
        assignment = getattr(obj, "assignment", None)
        return float(assignment.max_score) if assignment and assignment.max_score is not None else None

    def get_feedback(self, obj):
        grade = self._get_grade(obj)
        return grade.feedback if grade else ""

    def get_graded_at(self, obj):
        grade = self._get_grade(obj)
        return grade.graded_at.isoformat() if grade and grade.graded_at else None
class AssignmentGradeSerializer(serializer_for(AssignmentGrade)): pass
class CertificateTemplateSerializer(serializers.ModelSerializer):
    course_title = serializers.SerializerMethodField()

    class Meta:
        model = CertificateTemplate
        fields = "__all__"

    def get_course_title(self, obj):
        return obj.course.title if obj.course else "All Courses (Default)"


class CertificateSerializer(serializers.ModelSerializer):
    template_details = serializers.SerializerMethodField()

    class Meta:
        model = Certificate
        fields = "__all__"

    def get_template_details(self, obj):
        tpl = obj.template
        if not tpl and obj.course_id:
            tpl = CertificateTemplate.objects.filter(course_id=obj.course_id, is_active=True).first()
        if not tpl:
            tpl = CertificateTemplate.objects.filter(course__isnull=True, is_active=True).first()
        return CertificateTemplateSerializer(tpl).data if tpl else None
class RequestTypeSerializer(serializer_for(RequestType)): pass


class RequestSerializer(serializers.ModelSerializer):
    requester_details = serializers.SerializerMethodField()
    assigned_to_details = serializers.SerializerMethodField()
    request_type_details = serializers.SerializerMethodField()
    course_details = serializers.SerializerMethodField()

    class Meta:
        model = Request
        fields = "__all__"

    def _user_details(self, user):
        if not user:
            return None
        return {
            "id": user.id,
            "name": (user.get_full_name() or "").strip() or user.username or user.email,
            "username": user.username,
            "email": user.email,
            "phone_number": getattr(user, "phone_number", "") or "",
            "role": getattr(user, "role", ""),
            "is_active": user.is_active,
            "date_joined": user.date_joined.isoformat() if getattr(user, "date_joined", None) else None,
        }

    def get_requester_details(self, obj):
        return self._user_details(obj.requester)

    def get_assigned_to_details(self, obj):
        return self._user_details(obj.assigned_to)

    def get_request_type_details(self, obj):
        if not obj.request_type:
            return None
        return {"id": obj.request_type_id, "name": obj.request_type.name, "code": obj.request_type.code}

    def get_course_details(self, obj):
        course_id = (obj.metadata or {}).get("course_id")
        if not course_id:
            return None
        course = Course.objects.filter(pk=course_id).only("id", "title", "slug", "status", "access_type", "estimated_duration_minutes").first()
        if not course:
            return {"id": course_id, "title": (obj.metadata or {}).get("course_title", "Course unavailable"), "available": False}
        return {
            "id": course.id,
            "title": course.title,
            "slug": course.slug,
            "status": course.status,
            "access_type": course.access_type,
            "estimated_duration_minutes": course.estimated_duration_minutes,
            "available": True,
        }
class RequestStatusHistorySerializer(serializer_for(RequestStatusHistory)): pass
class StudentQuerySerializer(serializer_for(StudentQuery)): pass
class QueryReplySerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()

    class Meta:
        model = QueryReply
        fields = "__all__"
        read_only_fields = ("id", "author_name", "author_role", "created_at", "updated_at")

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
class EmailTemplateSerializer(serializer_for(EmailTemplate)): pass
class EmailLogSerializer(serializer_for(EmailLog)): pass
class SignupRequestSerializer(serializer_for(SignupRequest)): pass


class StudentCourseSerializer(serializers.ModelSerializer):
    sections = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = ("id", "category", "title", "slug", "short_description",
                  "description", "thumbnail_url", "status", "access_type",
                  "estimated_duration_minutes", "published_at", "sections",
                  "rating", "reviews_count")
        read_only_fields = fields

    def get_rating(self, obj):
        from admin.models import CourseReview
        avg = CourseReview.objects.filter(course=obj, is_approved=True).aggregate(avg=Avg("rating")).get("avg")
        return round(float(avg), 2) if avg is not None else 0

    def get_reviews_count(self, obj):
        from admin.models import CourseReview
        return CourseReview.objects.filter(course=obj, is_approved=True).count()

    def get_sections(self, obj):
        sections_out = []
        for sec in obj.sections.filter(is_published=True).prefetch_related("lessons__video").order_by("position", "id"):
            lessons_out = []
            for lesson in sec.lessons.filter(is_published=True).select_related("video").order_by("position", "id"):
                video_url = ""
                if lesson.video:
                    video_url = lesson.video.source_url or lesson.video.storage_key or ""
                if not video_url:
                    video_url = lesson.content_url or ""
                lessons_out.append({
                    "id": lesson.id,
                    "section_id": sec.id,
                    "title": lesson.title,
                    "description": lesson.description,
                    "lesson_type": "video",
                    "duration_seconds": lesson.duration_seconds,
                    "sort_order": lesson.position,
                    "position": lesson.position,
                    "is_preview": lesson.is_preview,
                    "is_published": lesson.is_published,
                    "video_url": video_url,
                    "content_url": lesson.content_url or video_url,
                })
            sections_out.append({
                "id": sec.id,
                "course_id": obj.id,
                "title": sec.title,
                "description": sec.description,
                "sort_order": sec.position,
                "position": sec.position,
                "is_published": sec.is_published,
                "lessons": lessons_out,
            })
        return sections_out

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["thumbnail"] = data.get("thumbnail_url") or None
        data["subtitle"] = data.get("short_description") or ""
        return data


class StudentLessonSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lesson
        fields = ("id", "section", "title", "description", "content_url",
                  "duration_seconds", "position", "is_preview", "is_published")
        read_only_fields = fields


class StudentQuizSerializer(serializers.ModelSerializer):
    questions = serializers.SerializerMethodField()
    attempt_count = serializers.SerializerMethodField()
    has_attempted = serializers.SerializerMethodField()
    completed = serializers.SerializerMethodField()
    latest_score = serializers.SerializerMethodField()
    latest_percentage = serializers.SerializerMethodField()
    latest_passed = serializers.SerializerMethodField()

    class Meta:
        model = Quiz
        fields = (
            "id", "course", "title", "description", "pass_percentage",
            "time_limit_seconds", "max_attempts", "questions",
            "attempt_count", "has_attempted", "completed",
            "latest_score", "latest_percentage", "latest_passed",
        )
        read_only_fields = fields

    def _latest_attempt(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return None
        cache = self.context.setdefault("_student_quiz_attempts", {})
        if obj.pk not in cache:
            cache[obj.pk] = obj.attempts.filter(student=user).order_by("-submitted_at", "-id").first()
        return cache[obj.pk]

    def get_attempt_count(self, obj):
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return 0
        return obj.attempts.filter(student=user).count()

    def get_has_attempted(self, obj):
        return self.get_attempt_count(obj) > 0

    def get_completed(self, obj):
        # Completion means an attempt was submitted, regardless of pass/fail.
        return self._latest_attempt(obj) is not None

    def get_latest_score(self, obj):
        attempt = self._latest_attempt(obj)
        return float(attempt.score or 0) if attempt else None

    def get_latest_percentage(self, obj):
        attempt = self._latest_attempt(obj)
        return float(attempt.percentage or 0) if attempt else None

    def get_latest_passed(self, obj):
        attempt = self._latest_attempt(obj)
        return bool(float(attempt.percentage or 0) >= float(obj.pass_percentage)) if attempt else None

    def get_questions(self, obj):
        qs = obj.questions.prefetch_related("options").order_by("position", "id")
        return StudentQuizQuestionSerializer(qs, many=True).data


class StudentQuizQuestionSerializer(serializers.ModelSerializer):
    options = serializers.SerializerMethodField()

    class Meta:
        model = QuizQuestion
        fields = ("id", "question_text", "question_type", "points", "position", "options")

    def get_options(self, obj):
        return [{"id": option.id, "option_text": option.option_text, "position": option.position}
                for option in obj.options.all()]


class StudentQuizAnswerSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuizAnswer
        fields = ("id", "question", "selected_options", "answer_text")
