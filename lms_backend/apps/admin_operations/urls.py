from rest_framework.routers import DefaultRouter
from django.urls import path

from .views import (
    AdminOperationsDashboardView,
    BatchEnrollmentViewSet,
    BatchScheduleViewSet,
    CourseBatchViewSet,
    EmailProvisioningRequestViewSet,
    KYCReviewEventViewSet,
    KYCVerificationAdminViewSet,
    ReferralSummaryView,
    ReferralViewSet,
    RegistrationRequestViewSet,
    VideoAssetViewSet,
    VideoCategoryViewSet,
)
from .workflow_views import (
    CourseAccessRequestListCreateView,
    CourseAccessRequestReviewView,
    StaffAwardStarsView,
    StudentStarsView,
    StudentReferralView,
    StudentOfficialMailRequestView,
    StaffWorkspaceDashboardView,
    RewardTierViewSet,
    StudentRewardStatusView,
    QuizStarRewardRuleViewSet,
)

router = DefaultRouter()
router.register("registration-requests", RegistrationRequestViewSet, basename="registration-request")
router.register("referrals", ReferralViewSet, basename="admin-referral")
router.register("batches", CourseBatchViewSet, basename="admin-batch")
router.register("batch-schedules", BatchScheduleViewSet, basename="admin-batch-schedule")
router.register("batch-enrollments", BatchEnrollmentViewSet, basename="admin-batch-enrollment")
router.register("video-categories", VideoCategoryViewSet, basename="video-category")
router.register("video-assets", VideoAssetViewSet, basename="video-asset")
router.register("email-provisioning-requests", EmailProvisioningRequestViewSet, basename="email-provisioning")
router.register("kyc-submissions", KYCVerificationAdminViewSet, basename="admin-kyc")
router.register("kyc-review-events", KYCReviewEventViewSet, basename="kyc-review-event")
router.register("reward-tiers", RewardTierViewSet, basename="reward-tier")
router.register("quiz-star-reward-rules", QuizStarRewardRuleViewSet, basename="quiz-star-reward-rule")

urlpatterns = [
    path("staff/dashboard/", StaffWorkspaceDashboardView.as_view(), name="staff-workspace-dashboard"),
    path("operations-dashboard/", AdminOperationsDashboardView.as_view(), name="admin-operations-dashboard"),
    path("referrals/summary/", ReferralSummaryView.as_view(), name="admin-referral-summary"),
    path("course-requests/", CourseAccessRequestListCreateView.as_view(), name="course-access-requests"),
    path("course-requests/<int:pk>/review/", CourseAccessRequestReviewView.as_view(), name="course-access-request-review"),
    path("students/stars/", StudentStarsView.as_view(), name="student-stars"),
    path("students/rewards/", StudentRewardStatusView.as_view(), name="student-reward-status"),
    path("students/referrals/", StudentReferralView.as_view(), name="student-referrals"),
    path("students/official-mail-requests/", StudentOfficialMailRequestView.as_view(), name="student-official-mail-requests"),
    path("staff/stars/award/", StaffAwardStarsView.as_view(), name="staff-award-stars"),
]
urlpatterns += router.urls
