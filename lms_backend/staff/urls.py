from django.urls import include, path
from rest_framework.routers import DefaultRouter\nfrom admin.views.identity_verification import IdentityVerificationViewSet
from .views import StaffAssignmentViewSet, StaffEnrollmentViewSet, StaffGradeViewSet, StaffLessonViewSet, StaffLiveSessionViewSet, StaffQueryViewSet, StaffQuizOptionViewSet, StaffQuizQuestionViewSet, StaffQuizViewSet, StaffStudentList, StaffStudentProfileViewSet, StaffSubmissionViewSet, StaffCourseViewSet, dashboard
from admin.views.governance_engagement import CommunityPostViewSet, CourseReviewViewSet
from admin.views.signup_requests import StaffSignupRequestViewSet
router = DefaultRouter()
router.register("identity-verifications", IdentityVerificationViewSet, basename="staff-identity-verifications")\nrouter.register("courses", StaffCourseViewSet, basename="staff-courses")
router.register("enrollments", StaffEnrollmentViewSet, basename="staff-enrollments")
router.register("lessons", StaffLessonViewSet, basename="staff-lessons")
router.register("quizzes", StaffQuizViewSet, basename="staff-quizzes")
router.register("quiz-questions", StaffQuizQuestionViewSet, basename="staff-quiz-questions")
router.register("quiz-options", StaffQuizOptionViewSet, basename="staff-quiz-options")
router.register("assignments", StaffAssignmentViewSet, basename="staff-assignments")
router.register("submissions", StaffSubmissionViewSet, basename="staff-submissions")
router.register("grades", StaffGradeViewSet, basename="staff-grades")
router.register("live-sessions", StaffLiveSessionViewSet, basename="staff-live-sessions")
router.register("queries", StaffQueryViewSet, basename="staff-queries")
router.register("student-profiles", StaffStudentProfileViewSet, basename="staff-student-profiles")
router.register("reviews", CourseReviewViewSet, basename="staff-reviews")
router.register("community", CommunityPostViewSet, basename="staff-community")
router.register("signup-requests", StaffSignupRequestViewSet, basename="staff-signup-requests")
urlpatterns = [path("dashboard/", dashboard, name="dashboard"), path("students/", StaffStudentList.as_view(), name="students"), path("", include(router.urls))]
