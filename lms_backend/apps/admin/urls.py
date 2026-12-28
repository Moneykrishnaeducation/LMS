"""All Admin API routes, mounted at /admin/."""

from django.urls import include, path
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Max, Q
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
        deleted, _ = Notification.objects.filter(
            reference_type__startswith="admin_broadcast:",
            reference_id=pk,
        ).delete()
        if not deleted:
            return Response({"detail": "Notification broadcast not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminNotificationListCreateView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        queryset = (
            Notification.objects
            .filter(reference_type__startswith="admin_broadcast:")
            .values("reference_id", "title", "message", "notification_type", "reference_type")
            .annotate(created_at=Max("created_at"), recipient_count=Count("id"))
            .order_by("-created_at")
        )
        broadcasts = {}
        for item in queryset:
            key = item["reference_id"]
            if key not in broadcasts:
                broadcasts[key] = {
                    "id": key,
                    "title": item["title"],
                    "message": item["message"],
                    "notification_type": item["notification_type"],
                    "reference_type": item["reference_type"],
                    "audience": item["reference_type"].split(":", 1)[-1],
                    "recipient_count": item["recipient_count"],
                    "created_at": item["created_at"],
                }
        return Response(list(broadcasts.values()))

    def post(self, request):
        title = str(request.data.get("title", "")).strip()
        message = str(request.data.get("message", "")).strip()
        audience = str(request.data.get("reference_type", "All Users")).strip()
        if not title or not message:
            return Response({"detail": "Title and message are required."}, status=status.HTTP_400_BAD_REQUEST)

        User = get_user_model()
        active = User.objects.filter(is_active=True)
        audience_key = audience.lower().replace(" ", "_")
        privileged_role_codes = ("admin", "super_admin", "administrator")
        staff_role_codes = ("staff", "instructor", "manager", "support_staff", "content_manager")
        if audience.lower() == "students":
            recipients = active.filter(
                is_staff=False,
                is_superuser=False,
            ).exclude(
                user_roles__role__code__in=(*privileged_role_codes, *staff_role_codes)
            ).distinct()
        elif audience.lower() == "instructors":
            recipients = active.filter(
                Q(is_staff=True) | Q(user_roles__role__code__in=staff_role_codes)
            ).exclude(user_roles__role__code__in=privileged_role_codes).distinct()
        elif audience.lower() == "administrators":
            recipients = active.filter(
                Q(is_superuser=True) | Q(user_roles__role__code__in=("admin", "super_admin", "administrator"))
            ).distinct()
        elif audience.lower() in ("all users", "all active learners", "all active learners (14,800)"):
            audience_key = "all_users"
            recipients = active
        else:
            return Response({"detail": "Unsupported notification audience."}, status=status.HTTP_400_BAD_REQUEST)

        recipient_ids = list(recipients.values_list("id", flat=True))
        if not recipient_ids:
            return Response({"detail": "No active recipients match this audience."}, status=status.HTTP_400_BAD_REQUEST)

        notification_type = str(request.data.get("notification_type", "info")).strip() or "info"
        reference_type = f"admin_broadcast:{audience_key}"
        with transaction.atomic():
            first = Notification.objects.create(
                user_id=recipient_ids[0],
                title=title,
                message=message,
                notification_type=notification_type,
                reference_type=reference_type,
                reference_id=0,
            )
            first.reference_id = first.pk
            first.save(update_fields=("reference_id",))
            if len(recipient_ids) > 1:
                Notification.objects.bulk_create([
                    Notification(
                        user_id=user_id,
                        title=title,
                        message=message,
                        notification_type=notification_type,
                        reference_type=reference_type,
                        reference_id=first.pk,
                    )
                    for user_id in recipient_ids[1:]
                ], batch_size=1000)

        return Response({
            "id": first.pk,
            "title": title,
            "message": message,
            "notification_type": notification_type,
            "reference_type": reference_type,
            "audience": audience_key,
            "recipient_count": len(recipient_ids),
            "created_at": first.created_at,
        }, status=status.HTTP_201_CREATED)


urlpatterns = [
    path("dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("reports/", ReportsView.as_view(), name="analytics-reports"),
    path("notifications/", AdminNotificationListCreateView.as_view(), name="admin-notifications"),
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
