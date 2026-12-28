from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from admin.models import *
from admin.permissions.roles import IsAdminRole
from admin.serializers.api import *


class AdminModelViewSet(viewsets.ModelViewSet):
    permission_classes = (IsAuthenticated, IsAdminRole)
    filterset_fields = "__all__"
    search_fields = ("id",)
    ordering_fields = "__all__"


def admin_viewset(model, serializer):
    return type(f"{model.__name__}AdminViewSet", (AdminModelViewSet,), {
        "queryset": model.objects.all(),
        "serializer_class": serializer,
    })


CourseCategoryViewSet = admin_viewset(CourseCategory, CourseCategorySerializer)
CourseViewSet = admin_viewset(Course, CourseSerializer)
CourseStaffViewSet = admin_viewset(CourseStaff, CourseStaffSerializer)
CourseSectionViewSet = admin_viewset(CourseSection, CourseSectionSerializer)
VideoAssetViewSet = admin_viewset(VideoAsset, VideoAssetSerializer)
LessonViewSet = admin_viewset(Lesson, LessonSerializer)
CourseEnrollmentViewSet = admin_viewset(CourseEnrollment, CourseEnrollmentSerializer)
StudentCourseProgressViewSet = admin_viewset(StudentCourseProgress, StudentCourseProgressSerializer)
LessonProgressViewSet = admin_viewset(LessonProgress, LessonProgressSerializer)
QuizViewSet = admin_viewset(Quiz, QuizSerializer)
QuizQuestionViewSet = admin_viewset(QuizQuestion, QuizQuestionSerializer)
QuizOptionViewSet = admin_viewset(QuizOption, QuizOptionSerializer)
QuizAttemptViewSet = admin_viewset(QuizAttempt, QuizAttemptSerializer)
QuizAnswerViewSet = admin_viewset(QuizAnswer, QuizAnswerSerializer)
GameViewSet = admin_viewset(Game, GameSerializer)
GameSessionViewSet = admin_viewset(GameSession, GameSessionSerializer)
LiveSessionViewSet = admin_viewset(LiveSession, LiveSessionSerializer)
LiveSessionRegistrationViewSet = admin_viewset(LiveSessionRegistration, LiveSessionRegistrationSerializer)
LiveSessionAttendanceViewSet = admin_viewset(LiveSessionAttendance, LiveSessionAttendanceSerializer)
ReferralCodeViewSet = admin_viewset(ReferralCode, ReferralCodeSerializer)
ReferralViewSet = admin_viewset(Referral, ReferralSerializer)
ReferralRewardViewSet = admin_viewset(ReferralReward, ReferralRewardSerializer)
RewardTransactionViewSet = admin_viewset(RewardTransaction, RewardTransactionSerializer)
AssignmentViewSet = admin_viewset(Assignment, AssignmentSerializer)
AssignmentSubmissionViewSet = admin_viewset(AssignmentSubmission, AssignmentSubmissionSerializer)
AssignmentGradeViewSet = admin_viewset(AssignmentGrade, AssignmentGradeSerializer)
CertificateTemplateViewSet = admin_viewset(CertificateTemplate, CertificateTemplateSerializer)
CertificateViewSet = admin_viewset(Certificate, CertificateSerializer)
RequestTypeViewSet = admin_viewset(RequestType, RequestTypeSerializer)
RequestViewSet = admin_viewset(Request, RequestSerializer)
RequestStatusHistoryViewSet = admin_viewset(RequestStatusHistory, RequestStatusHistorySerializer)
StudentQueryViewSet = admin_viewset(StudentQuery, StudentQuerySerializer)
QueryReplyViewSet = admin_viewset(QueryReply, QueryReplySerializer)
EmailTemplateViewSet = admin_viewset(EmailTemplate, EmailTemplateSerializer)
EmailLogViewSet = admin_viewset(EmailLog, EmailLogSerializer)
SignupRequestViewSet = admin_viewset(SignupRequest, SignupRequestSerializer)


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = (IsAuthenticated, IsAdminRole)
    filterset_fields = ("role", "is_active", "is_staff", "is_email_verified")
    search_fields = ("username", "email", "first_name", "last_name", "phone_number")
    ordering_fields = ("id", "date_joined", "last_login")


@api_view(("GET",))
@permission_classes((IsAuthenticated, IsAdminRole))
def dashboard(request):
    return Response({
        "users": User.objects.count(),
        "students": User.objects.filter(role=User.Role.STUDENT).count(),
        "staff": User.objects.filter(role=User.Role.STAFF).count(),
        "courses": Course.objects.count(),
        "published_courses": Course.objects.filter(status=Course.Status.PUBLISHED).count(),
        "pending_signups": SignupRequest.objects.filter(status=SignupRequest.Status.PENDING).count(),
        "pending_submissions": AssignmentSubmission.objects.filter(status=AssignmentSubmission.Status.SUBMITTED).count(),
        "open_queries": StudentQuery.objects.exclude(status=StudentQuery.Status.CLOSED).count(),
        "generated_at": timezone.now(),
    })
