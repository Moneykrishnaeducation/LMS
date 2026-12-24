"""All Staff API routes, mounted at /staff-api/."""
import inspect
import re

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import models
from .views.staff import (
    StaffProfileViewSet,
    StaffDashboardView,
    StaffMonthlyAnalyticsView,
    StaffClientsView,
)
from .views.courses import CourseCategoryViewSet, CourseViewSet, CourseWishlistViewSet
from .views.lessons import CourseSectionViewSet, CourseLessonViewSet, FileUploadView
from .views import assignments, attendance, certificates, support, teaching
from .views.assignments import AssignmentViewSet
from .views.quizzes import QuizViewSet
from .views.certificates import CertificateViewSet
from .views.live_classes import (
    LiveClassViewSet,
    LiveClassParticipantViewSet,
    ZoomWebhookLogViewSet,
)
from .views.messaging import ConversationViewSet, MessageViewSet


def build_model_router(view_module, basename_prefix):
    """Build model-backed routes formerly declared in separate URL modules."""
    router = DefaultRouter()
    for name, model in inspect.getmembers(models, inspect.isclass):
        if issubclass(model, models.models.Model) and not model._meta.abstract:
            endpoint = re.sub(r"(?<!^)(?=[A-Z])", "-", name).lower() + "s"
            viewset = getattr(view_module, f"{name}ViewSet", None)
            if viewset:
                router.register(endpoint, viewset, basename=f"{basename_prefix}-{endpoint}")
    return router


staff_router = DefaultRouter()
staff_router.register("staff-profiles", StaffProfileViewSet, basename="staff-profile")

courses_router = DefaultRouter()
courses_router.register("categories", CourseCategoryViewSet, basename="course-category")
courses_router.register("courses", CourseViewSet, basename="course")
courses_router.register("wishlist", CourseWishlistViewSet, basename="course-wishlist")

lessons_router = DefaultRouter()
lessons_router.register("sections", CourseSectionViewSet, basename="course-section")
lessons_router.register("lessons", CourseLessonViewSet, basename="course-lesson")

assignments_router = build_model_router(assignments, "staff-assignment")
attendance_router = build_model_router(attendance, "staff-attendance")
certificates_router = build_model_router(certificates, "staff-certificate")
support_router = build_model_router(support, "staff-support")
teaching_router = build_model_router(teaching, "staff-teaching")

quizzes_router = DefaultRouter()
quizzes_router.register("quizzes", QuizViewSet, basename="quiz")

live_classes_router = DefaultRouter()
live_classes_router.register("live-classes", LiveClassViewSet, basename="live-classes")
live_classes_router.register("live-classs", LiveClassViewSet, basename="live-classs-alias")
live_classes_router.register("live-class-participants", LiveClassParticipantViewSet, basename="live-class-participants")
live_classes_router.register("zoom-webhooks", ZoomWebhookLogViewSet, basename="zoom-webhooks")

messaging_router = DefaultRouter()
messaging_router.register("conversations", ConversationViewSet, basename="conversation")
messaging_router.register("messages", MessageViewSet, basename="message")

urlpatterns = [
    # Staff dashboard and profile
    path("dashboard/", StaffDashboardView.as_view(), name="staff-dashboard"),
    path("monthly-analytics/", StaffMonthlyAnalyticsView.as_view(), name="staff-monthly-analytics"),
    path("clients/", StaffClientsView.as_view(), name="staff-clients"),
    path("", include(staff_router.urls)),

    # Courses and lessons
    path("courses/upload/", FileUploadView.as_view(), name="course-file-upload"),
    path("courses/", include(courses_router.urls)),
    path("lessons/upload/", FileUploadView.as_view(), name="lesson-file-upload"),
    path("lessons/", include(lessons_router.urls)),

    # Assignments: retain the existing explicit compatibility paths
    path("assignments/assignments/tab-summary/", AssignmentViewSet.as_view({"get": "tab_summary"}), name="assignment-tab-summary-explicit"),
    path("assignments/assignments/tab_summary/", AssignmentViewSet.as_view({"get": "tab_summary"}), name="assignment-tab-summary-underscore"),
    path("assignments/tab-summary/", AssignmentViewSet.as_view({"get": "tab_summary"}), name="assignment-tab-summary-direct"),
    path("assignments/", include(assignments_router.urls)),
    path("attendance/", include(attendance_router.urls)),
    path("certificates/", include(certificates_router.urls)),
    path("support/", include(support_router.urls)),
    path("teaching/", include(teaching_router.urls)),
    path("quizzes/", include(quizzes_router.urls)),
    path("live-classes/", include(live_classes_router.urls)),
    path("messaging/", include(messaging_router.urls)),
]
