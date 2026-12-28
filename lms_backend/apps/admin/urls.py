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

urlpatterns = [
    path("dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("reports/", ReportsView.as_view(), name="analytics-reports"),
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
