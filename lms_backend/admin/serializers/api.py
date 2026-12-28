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
class CourseSerializer(serializer_for(Course)): pass
class CourseStaffSerializer(serializer_for(CourseStaff)): pass
class CourseSectionSerializer(serializer_for(CourseSection)): pass
class VideoAssetSerializer(serializer_for(VideoAsset)): pass
class LessonSerializer(serializer_for(Lesson)): pass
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
