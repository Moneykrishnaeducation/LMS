"""All Student API routes, mounted at /student-api/."""
import inspect
import re

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import models
from .views.students import (
    StudentProfileViewSet,
    StudentNoteViewSet,
    StudentDashboardView,
    StudentProgressView,
    StudentVerificationViewSet,
)
from .views import enrollments
from .views.enrollments import EnrollmentViewSet
from .views.learning_progress import LessonProgressViewSet, CourseBookmarkViewSet
from .views.community import CommunityPostViewSet
from .views.notifications import NotificationViewSet, NotificationPreferenceViewSet
from .views.reviews import CourseReviewViewSet


def build_enrollment_router():
    router = DefaultRouter()
    for name, model in inspect.getmembers(models, inspect.isclass):
        if issubclass(model, models.models.Model) and not model._meta.abstract:
            endpoint = re.sub(r"(?<!^)(?=[A-Z])", "-", name).lower() + "s"
            viewset = getattr(enrollments, f"{name}ViewSet", None)
            if viewset:
                router.register(endpoint, viewset, basename=f"student-enrollment-{endpoint}")
    return router


student_router = DefaultRouter()
student_router.register("student-profiles", StudentProfileViewSet, basename="student-profile")
student_router.register("student-notes", StudentNoteViewSet, basename="student-note")
student_router.register("verifications", StudentVerificationViewSet, basename="student-verification")

enrollments_router = build_enrollment_router()

progress_router = DefaultRouter()
progress_router.register("progress", LessonProgressViewSet, basename="lesson-progress")
progress_router.register("bookmarks", CourseBookmarkViewSet, basename="course-bookmark")

community_router = DefaultRouter()
community_router.register("community-posts", CommunityPostViewSet, basename="community-post")

notifications_router = DefaultRouter()
notifications_router.register("notifications", NotificationViewSet, basename="notification")
notifications_router.register("notification-preferences", NotificationPreferenceViewSet, basename="notification-preference")

reviews_router = DefaultRouter()
reviews_router.register("course-reviews", CourseReviewViewSet, basename="course-review")

urlpatterns = [
    path("dashboard/", StudentDashboardView.as_view(), name="student-dashboard"),
    path("progress/", StudentProgressView.as_view(), name="student-progress"),
    path("", include(student_router.urls)),

    # Enrollment compatibility paths retained from the previous URL configuration
    path("enrollments/enrollments/tab-summary/", EnrollmentViewSet.as_view({"get": "tab_summary"}), name="enrollment-tab-summary-explicit"),
    path("enrollments/enrollments/tab_summary/", EnrollmentViewSet.as_view({"get": "tab_summary"}), name="enrollment-tab-summary-underscore"),
    path("enrollments/tab-summary/", EnrollmentViewSet.as_view({"get": "tab_summary"}), name="tab-summary-direct"),
    path("enrollments/", include(enrollments_router.urls)),

    path("learning-progress/", include(progress_router.urls)),
    path("community/", include(community_router.urls)),
    path("reviews/", include(reviews_router.urls)),
    path("notifications/", include(notifications_router.urls)),
]
