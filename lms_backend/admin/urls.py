from django.urls import include, path\nfrom admin.views.identity_verification import IdentityVerificationViewSet
from rest_framework.routers import DefaultRouter
from admin.views.api import (
    AssignmentGradeViewSet, AssignmentSubmissionViewSet, AssignmentViewSet,
    CertificateTemplateViewSet, CertificateViewSet, CourseCategoryViewSet,
    CourseEnrollmentViewSet, CourseSectionViewSet, CourseStaffViewSet,
    CourseViewSet, EmailLogViewSet, EmailTemplateViewSet, GameSessionViewSet,
    GameViewSet, LessonProgressViewSet, LessonViewSet, LiveSessionAttendanceViewSet,
    LiveSessionRegistrationViewSet, LiveSessionViewSet, QuizAnswerViewSet,
    QuizAttemptViewSet, QuizOptionViewSet, QuizQuestionViewSet, QuizViewSet,
    ReferralCodeViewSet, ReferralRewardViewSet, ReferralViewSet, RewardRuleViewSet, RequestStatusHistoryViewSet,
    RequestTypeViewSet, RequestViewSet, RewardTransactionViewSet, SignupRequestViewSet,
    StudentCourseProgressViewSet, StudentQueryViewSet, QueryReplyViewSet,
    UserViewSet, VideoAssetViewSet, AdminFileUploadView, AuditLogViewSet,
    CommunityPostViewSet, CourseReviewViewSet, dashboard,
)
router = DefaultRouter()
routes = [
    ("identity-verifications", IdentityVerificationViewSet, "admin-identity-verifications"), ("users", UserViewSet, "admin-users"), ("signup-requests", SignupRequestViewSet, "signup-requests"),
    ("categories", CourseCategoryViewSet, "categories"), ("courses", CourseViewSet, "courses"),
    ("course-staff", CourseStaffViewSet, "course-staff"), ("sections", CourseSectionViewSet, "sections"),
    ("videos", VideoAssetViewSet, "videos"), ("lessons", LessonViewSet, "lessons"),
    ("enrollments", CourseEnrollmentViewSet, "enrollments"), ("course-progress", StudentCourseProgressViewSet, "course-progress"),
    ("lesson-progress", LessonProgressViewSet, "lesson-progress"), ("quizzes", QuizViewSet, "quizzes"),
    ("quiz-questions", QuizQuestionViewSet, "quiz-questions"), ("quiz-options", QuizOptionViewSet, "quiz-options"),
    ("quiz-attempts", QuizAttemptViewSet, "quiz-attempts"), ("quiz-answers", QuizAnswerViewSet, "quiz-answers"),
    ("games", GameViewSet, "games"), ("game-sessions", GameSessionViewSet, "game-sessions"),
    ("live-sessions", LiveSessionViewSet, "live-sessions"), ("live-registrations", LiveSessionRegistrationViewSet, "live-registrations"),
    ("live-attendance", LiveSessionAttendanceViewSet, "live-attendance"), ("referral-codes", ReferralCodeViewSet, "referral-codes"),
    ("referrals", ReferralViewSet, "referrals"), ("referral-rewards", ReferralRewardViewSet, "referral-rewards"),
    ("reward-transactions", RewardTransactionViewSet, "reward-transactions"), ("reward-rules", RewardRuleViewSet, "reward-rules"), ("assignments", AssignmentViewSet, "assignments"),
    ("submissions", AssignmentSubmissionViewSet, "submissions"), ("grades", AssignmentGradeViewSet, "grades"),
    ("certificate-templates", CertificateTemplateViewSet, "certificate-templates"), ("certificates", CertificateViewSet, "certificates"),
    ("request-types", RequestTypeViewSet, "request-types"), ("requests", RequestViewSet, "requests"),
    ("request-history", RequestStatusHistoryViewSet, "request-history"), ("student-queries", StudentQueryViewSet, "student-queries"),
    ("query-replies", QueryReplyViewSet, "query-replies"), ("email-templates", EmailTemplateViewSet, "email-templates"),
    ("email-logs", EmailLogViewSet, "email-logs"),
    ("audit-logs", AuditLogViewSet, "audit-logs"),
    ("reviews", CourseReviewViewSet, "reviews"),
    ("community", CommunityPostViewSet, "community"),
]
for prefix, viewset, basename in routes:
    router.register(prefix, viewset, basename=basename)
urlpatterns = [path("dashboard/", dashboard, name="dashboard"), path("upload/", AdminFileUploadView.as_view(), name="admin-upload"), path("", include(router.urls))]
