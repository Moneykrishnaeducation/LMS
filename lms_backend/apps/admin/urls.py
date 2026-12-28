"""All Admin API routes, mounted at /admin/."""
import inspect
import re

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
from .views import coupons, memberships, payments, subscriptions, email_marketing
from . import models
from apps.admin_operations.urls import urlpatterns as admin_operations_urlpatterns

# Core Admin endpoints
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


def build_model_router(view_module, basename_prefix):
    """Build the model-backed routes previously declared in separate URL modules."""
    router = DefaultRouter()
    for name, model in inspect.getmembers(models, inspect.isclass):
        if issubclass(model, models.models.Model) and not model._meta.abstract:
            endpoint = re.sub(r"(?<!^)(?=[A-Z])", "-", name).lower() + "s"
            viewset = getattr(view_module, f"{name}ViewSet", None)
            if viewset:
                router.register(endpoint, viewset, basename=f"{basename_prefix}-{endpoint}")
    return router


coupons_router = build_model_router(coupons, "coupon")
memberships_router = build_model_router(memberships, "membership")
payments_router = build_model_router(payments, "payment")
subscriptions_router = build_model_router(subscriptions, "subscription")

urlpatterns = [
    path("dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("reports/", ReportsView.as_view(), name="analytics-reports"),
    path("", include(core_router.urls)),
    path("audit-logs/", include(audit_router.urls)),
    path("cms/", include(cms_router.urls)),
    path("email-marketing/", include(email_router.urls)),
    path("coupons/", include(coupons_router.urls)),
    path("memberships/", include(memberships_router.urls)),
    path("payments/", include(payments_router.urls)),
    path("subscriptions/", include(subscriptions_router.urls)),
]

# Admin Operations is part of the single Admin API surface. Keep its code in
# its existing Django app for now, but expose every route beneath /admin/.
urlpatterns += admin_operations_urlpatterns
