"""
URL configuration for LMS Backend.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/stable/topics/http/urls/
"""

from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
    TokenVerifyView,
)


class APIRootView(APIView):
    """
    Root API endpoint providing discovery of available LMS modules and endpoints.
    """
    def get(self, request, *args, **kwargs):
        return Response({
            'name': 'Zenler-like LMS Backend API',
            'version': 'v1',
            'status': 'healthy',
            'panels': {
                'client': 'Learners & Students (/api/v1/students/, /api/v1/courses/, /api/v1/learning/)',
                'staff': 'Instructors & Staff (/api/v1/staff/, /api/v1/courses/, /api/v1/live-classes/)',
                'admin': 'Administrators (/api/v1/admin/dashboard/, /api/v1/analytics/, /api/v1/roles/)',
            },
            'core_modules': {
                'authentication': '/api/v1/auth/',
                'accounts': '/api/v1/accounts/',
                'roles_permissions': '/api/v1/roles-permissions/',
                'organizations': '/api/v1/organizations/',
                'students': '/api/v1/students/',
                'staff': '/api/v1/staff/',
                'instructors': '/api/v1/instructors/',
                'courses': '/api/v1/courses/',
                'lessons': '/api/v1/lessons/',
                'enrollments': '/api/v1/enrollments/',
                'learning_progress': '/api/v1/learning-progress/',
                'assignments': '/api/v1/assignments/',
                'quizzes': '/api/v1/quizzes/',
                'certificates': '/api/v1/certificates/',
                'live_classes': '/api/v1/live-classes/',
                'attendance': '/api/v1/attendance/',
                'community': '/api/v1/community/',
                'messaging': '/api/v1/messaging/',
                'memberships': '/api/v1/memberships/',
                'subscriptions': '/api/v1/subscriptions/',
                'payments': '/api/v1/payments/',
                'coupons': '/api/v1/coupons/',
                'reviews': '/api/v1/reviews/',
                'notifications': '/api/v1/notifications/',
                'email_marketing': '/api/v1/email-marketing/',
                'support': '/api/v1/support/',
                'cms': '/api/v1/cms/',
                'analytics': '/api/v1/analytics/',
                'audit_logs': '/api/v1/audit-logs/',
            }
        })


api_v1_patterns = [
    path('', APIRootView.as_view(), name='api-root'),

    # Direct Auth & JWT Shortcuts
    path('auth/login/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/verify/', TokenVerifyView.as_view(), name='token_verify'),

    # Apps Routing
    path('auth/', include('apps.authentication.urls')),
    path('accounts/', include('apps.accounts.urls')),
    path('roles-permissions/', include('apps.roles_permissions.urls')),
    path('organizations/', include('apps.organizations.urls')),
    path('students/', include('apps.students.urls')),
    path('staff/', include('apps.staff.urls')),
    path('instructors/', include('apps.instructors.urls')),
    path('courses/', include('apps.courses.urls')),
    path('lessons/', include('apps.lessons.urls')),
    path('enrollments/', include('apps.enrollments.urls')),
    path('learning-progress/', include('apps.learning_progress.urls')),
    path('assignments/', include('apps.assignments.urls')),
    path('quizzes/', include('apps.quizzes.urls')),
    path('certificates/', include('apps.certificates.urls')),
    path('live-classes/', include('apps.live_classes.urls')),
    path('attendance/', include('apps.attendance.urls')),
    path('community/', include('apps.community.urls')),
    path('messaging/', include('apps.messaging.urls')),
    path('memberships/', include('apps.memberships.urls')),
    path('subscriptions/', include('apps.subscriptions.urls')),
    path('payments/', include('apps.payments.urls')),
    path('coupons/', include('apps.coupons.urls')),
    path('reviews/', include('apps.reviews.urls')),
    path('notifications/', include('apps.notifications.urls')),
    path('email-marketing/', include('apps.email_marketing.urls')),
    path('support/', include('apps.support.urls')),
    path('cms/', include('apps.cms.urls')),
    path('analytics/', include('apps.analytics.urls')),
    path('audit-logs/', include('apps.audit_logs.urls')),
]

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/', include((api_v1_patterns, 'v1'), namespace='v1')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
