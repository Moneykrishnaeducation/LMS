from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import StaffAssignmentViewSet, StaffGradeViewSet, StaffLessonViewSet, StaffLiveSessionViewSet, StaffQueryViewSet, StaffQuizViewSet, StaffStudentList, StaffSubmissionViewSet, StaffCourseViewSet, dashboard
router = DefaultRouter()
router.register("courses", StaffCourseViewSet, basename="staff-courses")
router.register("lessons", StaffLessonViewSet, basename="staff-lessons")
router.register("quizzes", StaffQuizViewSet, basename="staff-quizzes")
router.register("assignments", StaffAssignmentViewSet, basename="staff-assignments")
router.register("submissions", StaffSubmissionViewSet, basename="staff-submissions")
router.register("grades", StaffGradeViewSet, basename="staff-grades")
router.register("live-sessions", StaffLiveSessionViewSet, basename="staff-live-sessions")
router.register("queries", StaffQueryViewSet, basename="staff-queries")
urlpatterns = [path("dashboard/", dashboard, name="dashboard"), path("students/", StaffStudentList.as_view(), name="students"), path("", include(router.urls))]
