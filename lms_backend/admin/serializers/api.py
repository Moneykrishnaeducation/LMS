from rest_framework import serializers
from admin.models import (
    Assignment, AssignmentGrade, AssignmentSubmission, Certificate,
    CertificateTemplate, Course, CourseCategory, CourseEnrollment,
    CourseSection, CourseStaff, EmailLog, EmailTemplate, Game, GameSession,
    Lesson, LessonProgress, LiveSession, LiveSessionAttendance,
    LiveSessionRegistration, QueryReply, Quiz, QuizAnswer, QuizAttempt,
    QuizOption, QuizQuestion, Referral, ReferralCode, ReferralReward,
    Request, RequestStatusHistory, RequestType, RewardTransaction,
    SignupRequest, StudentCourseProgress, StudentQuery, User, VideoAsset,
)


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        exclude = ("password", "groups", "user_permissions")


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
    created_by = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = Course
        fields = "__all__"

    def validate(self, attrs):
        thumb = attrs.pop("thumbnail", None)
        if thumb is not None and not attrs.get("thumbnail_url"):
            attrs["thumbnail_url"] = thumb
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data["thumbnail"] = data.get("thumbnail_url") or None
        return data


class CourseStaffSerializer(serializer_for(CourseStaff)): pass


class CourseSectionSerializer(serializers.ModelSerializer):
    sort_order = serializers.IntegerField(source="position", required=False)

    class Meta:
        model = CourseSection
        fields = "__all__"


class VideoAssetSerializer(serializer_for(VideoAsset)): pass


class LessonSerializer(serializers.ModelSerializer):
    video_url = serializers.CharField(required=False, allow_blank=True, allow_null=True, write_only=True)
    attachment_url = serializers.CharField(required=False, allow_blank=True, allow_null=True, write_only=True)
    sort_order = serializers.IntegerField(source="position", required=False)
    lesson_type = serializers.CharField(required=False, write_only=True)

    class Meta:
        model = Lesson
        fields = "__all__"

    def validate(self, attrs):
        attrs.pop("lesson_type", None)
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
class CourseEnrollmentSerializer(serializer_for(CourseEnrollment)): pass
class StudentCourseProgressSerializer(serializer_for(StudentCourseProgress)): pass
class LessonProgressSerializer(serializer_for(LessonProgress)): pass
class QuizSerializer(serializer_for(Quiz)): pass
class QuizQuestionSerializer(serializer_for(QuizQuestion)): pass
class QuizOptionSerializer(serializer_for(QuizOption)): pass
class QuizAttemptSerializer(serializer_for(QuizAttempt)): pass
class QuizAnswerSerializer(serializer_for(QuizAnswer)): pass
class GameSerializer(serializer_for(Game)): pass
class GameSessionSerializer(serializer_for(GameSession)): pass
class LiveSessionSerializer(serializer_for(LiveSession)): pass
class LiveSessionRegistrationSerializer(serializer_for(LiveSessionRegistration)): pass
class LiveSessionAttendanceSerializer(serializer_for(LiveSessionAttendance)): pass
class ReferralCodeSerializer(serializer_for(ReferralCode)): pass
class ReferralSerializer(serializer_for(Referral)): pass
class ReferralRewardSerializer(serializer_for(ReferralReward)): pass
class RewardTransactionSerializer(serializer_for(RewardTransaction)): pass
class AssignmentSerializer(serializer_for(Assignment)): pass
class AssignmentSubmissionSerializer(serializer_for(AssignmentSubmission)): pass
class AssignmentGradeSerializer(serializer_for(AssignmentGrade)): pass
class CertificateTemplateSerializer(serializer_for(CertificateTemplate)): pass
class CertificateSerializer(serializer_for(Certificate)): pass
class RequestTypeSerializer(serializer_for(RequestType)): pass
class RequestSerializer(serializer_for(Request)): pass
class RequestStatusHistorySerializer(serializer_for(RequestStatusHistory)): pass
class StudentQuerySerializer(serializer_for(StudentQuery)): pass
class QueryReplySerializer(serializer_for(QueryReply)): pass
class EmailTemplateSerializer(serializer_for(EmailTemplate)): pass
class EmailLogSerializer(serializer_for(EmailLog)): pass
class SignupRequestSerializer(serializer_for(SignupRequest)): pass


class StudentCourseSerializer(serializers.ModelSerializer):
    class Meta:
        model = Course
        fields = ("id", "category", "title", "slug", "short_description",
                  "description", "thumbnail_url", "status", "access_type",
                  "estimated_duration_minutes", "published_at")
        read_only_fields = fields


class StudentLessonSerializer(serializers.ModelSerializer):
    class Meta:
        model = Lesson
        fields = ("id", "section", "title", "description", "content_url",
                  "duration_seconds", "position", "is_preview", "is_published")
        read_only_fields = fields


class StudentQuizSerializer(serializers.ModelSerializer):
    class Meta:
        model = Quiz
        fields = ("id", "course", "title", "description", "pass_percentage",
                  "time_limit_seconds", "max_attempts")
        read_only_fields = fields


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
