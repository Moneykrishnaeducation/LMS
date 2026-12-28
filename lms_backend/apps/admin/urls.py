"""All Admin API routes, mounted at /admin/."""

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views.admin_panel import AdminProfileViewSet
from .views.analytics import (
    UserActivityLogViewSet,
    DailyAnalyticsViewSet,
    AdminDashboardView,
    ReportsView,
)
from .views.audit_logs import AuditLogViewSet
from .views.cms import WebsitePageViewSet, BlogPostViewSet, WebsiteMenuViewSet
from .views import email_marketing
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from apps.students.models import Notification
from apps.roles_permissions.roles_permissions__permissions import IsAdmin
from apps.admin_operations.urls import urlpatterns as admin_operations_urlpatterns

# Core Admin endpoints. Register only explicit, implemented viewsets here:
# dynamically discovering models can accidentally expose unrelated records
# through a feature-specific URL namespace.
core_router = DefaultRouter()
core_router.register("profiles", AdminProfileViewSet, basename="admin-profile")
core_router.register("activity-logs", UserActivityLogViewSet, basename="activity-log")
core_router.register("daily", DailyAnalyticsViewSet, basename="daily-analytics")

audit_router = DefaultRouter()
audit_router.register("audit-logs", AuditLogViewSet, basename="audit-log")
audit_router.register("", AuditLogViewSet, basename="audit-log-root")

cms_router = DefaultRouter()
cms_router.register("website-pages", WebsitePageViewSet)
cms_router.register("blog-posts", BlogPostViewSet)
cms_router.register("website-menus", WebsiteMenuViewSet)

email_router = DefaultRouter()
email_router.register("email-campaigns", email_marketing.EmailCampaignViewSet)
email_router.register("email-templates", email_marketing.EmailTemplateViewSet)


class AdminNotificationDeleteView(APIView):
    permission_classes = [IsAdmin]

    def delete(self, request, pk):
        deleted, _ = Notification.objects.filter(pk=pk, user__isnull=True).delete()
        if not deleted:
            return Response({"detail": "Notification not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminNotificationListCreateView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        queryset = Notification.objects.all().order_by("-created_at")
        return Response([{
            "id": item.pk,
            "title": item.title,
            "message": item.message,
            "notification_type": item.notification_type,
            "reference_type": item.reference_type,
            "reference_id": item.reference_id,
            "created_at": item.created_at,
        } for item in queryset])

    def post(self, request):
        required = ("title", "message")
        missing = [field for field in required if not str(request.data.get(field, "")).strip()]
        if missing:
            return Response({"detail": "Title and message are required.", "fields": missing},
                            status=status.HTTP_400_BAD_REQUEST)
        item = Notification.objects.create(
            user=None,
            title=str(request.data["title"]).strip(),
            message=str(request.data["message"]).strip(),
            notification_type=request.data.get("notification_type", "system"),
            reference_type=str(request.data.get("reference_type", "all_users")),
        )
        return Response({
            "id": item.pk, "title": item.title, "message": item.message,
            "notification_type": item.notification_type,
            "reference_type": item.reference_type, "created_at": item.created_at,
        }, status=status.HTTP_201_CREATED)


urlpatterns = [
    path("dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("reports/", ReportsView.as_view(), name="analytics-reports"),
    path("notifications/", AdminNotificationListCreateView.as_view(), name="admin-notifications"),
    path("notifications/<int:pk>/", AdminNotificationDeleteView.as_view(), name="admin-notification-delete"),
    path("notifications/<int:pk>/", AdminNotificationDeleteView.as_view(), name="admin-notification-delete"),
    path("", include(core_router.urls)),
    path("audit-logs/", include(audit_router.urls)),
    path("cms/", include(cms_router.urls)),
    path("email-marketing/", include(email_router.urls)),
]

# Commerce routes are intentionally not mounted until their domain models,
# serializers, permissions, and business workflows exist. In particular,
# never map generic Admin models into coupon/payment/subscription endpoints.

# Admin Operations is part of the single Admin API surface. Keep its code in
# its existing Django app for now, but expose every route beneath /admin/.
urlpatterns += admin_operations_urlpatterns
