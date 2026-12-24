"""Role-level URL configuration for Admin APIs.

Keep the public URL prefixes here so the API can be organized by role without
changing existing /api/v1/ endpoint paths.
"""
from django.urls import include, path

urlpatterns = [
    path('admin-panel/', include('apps.admin.views.admin_panel_urls')),
    path('analytics/', include('apps.admin.views.analytics_urls')),
    path('audit-logs/', include('apps.admin.views.audit_logs_urls')),
    path('cms/', include('apps.admin.views.cms_urls')),
    path('email-marketing/', include('apps.admin.views.email_marketing_urls')),
    path('coupons/', include('apps.admin.views.coupons_urls')),
    path('memberships/', include('apps.admin.views.memberships_urls')),
    path('payments/', include('apps.admin.views.payments_urls')),
    path('subscriptions/', include('apps.admin.views.subscriptions_urls')),
]
