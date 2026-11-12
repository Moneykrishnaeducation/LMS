"""
URL configuration for LMS Backend.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/stable/topics/http/urls/
"""

from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from django.views.generic import RedirectView
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
    TokenVerifyView,
)


class APIRootView(APIView):
    """
    Root API endpoint providing discovery of available LMS modules and endpoints.
    """
    permission_classes = [AllowAny]

    def get(self, request, *args, **kwargs):
        base_api = request.build_absolute_uri('/api/v1/')
        return Response({
            'name': 'Zenler-like LMS Backend API',
            'version': 'v1',
            'status': 'healthy',
            'endpoints': {
                'admin_panel': request.build_absolute_uri('/admin/'),
                'api_v1_root': base_api,
                'frontend_app': 'http://localhost:5173',
            },
            'panels': {
                'client': f'{base_api}students/, {base_api}courses/, {base_api}learning-progress/',
                'staff': f'{base_api}staff/, {base_api}courses/, {base_api}live-classes/',
                'admin': f'{base_api}analytics/, {base_api}audit-logs/, {base_api}roles-permissions/',
            },
            'core_modules': {
                'authentication': f'{base_api}auth/',
                'accounts': f'{base_api}accounts/',
                'roles_permissions': f'{base_api}roles-permissions/',
                'organizations': f'{base_api}organizations/',
                'students': f'{base_api}students/',
                'staff': f'{base_api}staff/',
                'instructors': f'{base_api}instructors/',
                'courses': f'{base_api}courses/',
                'lessons': f'{base_api}lessons/',
                'enrollments': f'{base_api}enrollments/',
                'learning_progress': f'{base_api}learning-progress/',
                'assignments': f'{base_api}assignments/',
                'quizzes': f'{base_api}quizzes/',
                'certificates': f'{base_api}certificates/',
                'live_classes': f'{base_api}live-classes/',
                'attendance': f'{base_api}attendance/',
                'community': f'{base_api}community/',
                'messaging': f'{base_api}messaging/',
                'memberships': f'{base_api}memberships/',
                'subscriptions': f'{base_api}subscriptions/',
                'payments': f'{base_api}payments/',
                'coupons': f'{base_api}coupons/',
                'reviews': f'{base_api}reviews/',
                'notifications': f'{base_api}notifications/',
                'email_marketing': f'{base_api}email-marketing/',
                'support': f'{base_api}support/',
                'cms': f'{base_api}cms/',
                'analytics': f'{base_api}analytics/',
                'audit_logs': f'{base_api}audit-logs/',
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
    # Root Landing & API Discovery
    path('', APIRootView.as_view(), name='api-root-landing'),
    path('api/', RedirectView.as_view(url='/api/v1/', permanent=False)),

    # Django Admin Site
    path('admin/', admin.site.urls),

    # Versioned API (v1)
    path('api/v1/', include((api_v1_patterns, 'v1'), namespace='v1')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
