"""Admin API routes.

Public endpoints are mounted directly under /admin/ by config.urls.
"""
from django.urls import include, path

urlpatterns = [
    # Dashboard, reports and analytics resources:
    # /admin/dashboard/, /admin/reports/, /admin/activity-logs/, /admin/daily/
    path('', include('apps.admin.views.analytics_urls')),
    path('', include('apps.admin.views.admin_panel_urls')),
    path('audit-logs/', include('apps.admin.views.audit_logs_urls')),
    path('cms/', include('apps.admin.views.cms_urls')),
    path('email-marketing/', include('apps.admin.views.email_marketing_urls')),
    path('coupons/', include('apps.admin.views.coupons_urls')),
    path('memberships/', include('apps.admin.views.memberships_urls')),
    path('payments/', include('apps.admin.views.payments_urls')),
    path('subscriptions/', include('apps.admin.views.subscriptions_urls')),
]
