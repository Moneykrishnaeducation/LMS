from django.urls import include, path
from rest_framework.routers import DefaultRouter\nfrom admin.views.identity_verification import IdentityVerificationViewSet
from .views import CertificateViewSet, EnrollmentViewSet, EnrollmentRequestView, LessonViewSet, ProgressViewSet, QueryViewSet, QuizAttemptViewSet, ReferralViewSet, SubmissionViewSet, dashboard, submit_quiz, CourseCatalogView, QuizView, AssignmentView, LiveSessionView, ProfileView, RewardView
from admin.views.governance_engagement import CommunityPostViewSet, CourseReviewViewSet
router = DefaultRouter()
router.register("identity-verifications", IdentityVerificationViewSet, basename="student-identity-verifications")\nrouter.register("enrollments", EnrollmentViewSet, basename="student-enrollments")
router.register("lessons", LessonViewSet, basename="student-lessons")
router.register("progress", ProgressViewSet, basename="student-progress")
router.register("quiz-attempts", QuizAttemptViewSet, basename="student-quiz-attempts")
router.register("submissions", SubmissionViewSet, basename="student-submissions")
router.register("certificates", CertificateViewSet, basename="student-certificates")
router.register("referrals", ReferralViewSet, basename="student-referrals")
router.register("queries", QueryViewSet, basename="student-queries")
router.register("reviews", CourseReviewViewSet, basename="student-reviews")
router.register("community", CommunityPostViewSet, basename="student-community")
urlpatterns = [
    path("dashboard/", dashboard, name="dashboard"),
    path("profile/", ProfileView.as_view(), name="profile"),
    path("enrollment-requests/", EnrollmentRequestView.as_view(), name="student-enrollment-request"),
    path("courses/", CourseCatalogView.as_view(), name="courses"),
    path("quizzes/", QuizView.as_view(), name="quizzes"),
    path("quizzes/<int:quiz_id>/submit/", submit_quiz, name="quiz-submit"),
    path("assignments/", AssignmentView.as_view(), name="assignments"),
    path("live-sessions/", LiveSessionView.as_view(), name="live-sessions"),
    path("rewards/", RewardView.as_view(), name="rewards"),
    path("", include(router.urls)),
]
