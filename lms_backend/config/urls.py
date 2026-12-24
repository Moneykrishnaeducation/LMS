"""
URL configuration for LMS Backend.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/stable/topics/http/urls/
"""

import os
import re
import mimetypes
from pathlib import Path
from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.views.generic import RedirectView
from django.http import HttpResponse, FileResponse, Http404, StreamingHttpResponse
from django.utils._os import safe_join
from django.views.static import serve
from django.views.decorators.clickjacking import xframe_options_exempt
from urllib.parse import urlsplit
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.authentication import JWTAuthentication
from apps.roles_permissions.roles_permissions__permissions import is_admin_user
from rest_framework_simplejwt.views import TokenVerifyView
from apps.authentication.views.authentication import AuditTokenObtainPairView, CookieTokenRefreshView
from apps.accounts.views.accounts import RegisterView
from apps.staff.views.live_classes_urls import meeting_patterns
from apps.staff.views.live_classes import ZoomWebhookView

FRONTEND_DIST = settings.BASE_DIR.parent / 'lms_frontend' / 'dist'


def _normalized_media_reference(value):
    if not value or not isinstance(value, str):
        return ''
    path = urlsplit(value).path.replace('\\', '/')
    marker = '/media/'
    if marker in path:
        return path.split(marker, 1)[1].lstrip('/')
    return path.lstrip('/')


def _can_access_private_media(request, path):
    normalized_path = path.replace('\\', '/').lstrip('/')
    is_verification = normalized_path.startswith('verifications/')
    is_submission = normalized_path.startswith('assignments/submissions/')
    is_course_video = normalized_path.startswith(('uploads/videos/', 'videos/'))
    if not (is_verification or is_submission or is_course_video):
        return True

    user = request.user if getattr(request.user, 'is_authenticated', False) else None
    if not user:
        raw_token = request.COOKIES.get(settings.AUTH_COOKIE_ACCESS_NAME)
        if raw_token:
            request.META['HTTP_AUTHORIZATION'] = f'Bearer {raw_token}'
            try:
                authenticated = JWTAuthentication().authenticate(request)
            except Exception:
                return False
            user = authenticated[0] if authenticated else None
    if not user or not user.is_active:
        if is_course_video:
            # Legacy generic uploads are not course-gated unless a lesson references them.
            from apps.staff.models import Course
            matched_lesson = False
            for course in Course.objects.only('id', 'sections', 'access_type').iterator():
                for section in (course.sections or []):
                    for lesson in (section.get('lessons') or []):
                        if _normalized_media_reference(lesson.get('video_url', '')) != normalized_path:
                            continue
                        matched_lesson = True
                        if lesson.get('is_preview', False) or course.access_type == 'free':
                            return True
            return not matched_lesson
        return False
    if is_admin_user(user):
        return True

    if is_verification:
        from apps.students.models import StudentVerification
        for verification in StudentVerification.objects.filter(user=user).only(
            'id_proof_file', 'id_proof_url', 'address_proof_file', 'address_proof_url'
        ):
            references = (
                getattr(verification.id_proof_file, 'name', ''),
                verification.id_proof_url,
                getattr(verification.address_proof_file, 'name', ''),
                verification.address_proof_url,
            )
            if any(_normalized_media_reference(ref) == normalized_path for ref in references):
                return True
        return False

    from django.db.models import Q
    from apps.staff.models import AssignmentSubmission
    from apps.roles_permissions.roles_permissions__permissions import is_staff_or_admin_user

    if is_course_video:
        if is_staff_or_admin_user(user):
            return True
        from apps.staff.models import Course
        from apps.students.models import Enrollment
        matched_lesson = False
        for course in Course.objects.only('id', 'sections', 'access_type').iterator():
            for section in (course.sections or []):
                for lesson in (section.get('lessons') or []):
                    if _normalized_media_reference(lesson.get('video_url', '')) != normalized_path:
                        continue
                    matched_lesson = True
                    if lesson.get('is_preview', False) or course.access_type == 'free':
                        return True
                    if Enrollment.objects.filter(student=user, course=course, status__in=('active', 'completed')).exists():
                        return True
        # Preserve legacy generic uploads that are not attached to a course lesson.
        # Lesson-linked video assets are protected above according to course access rules.
        return not matched_lesson

    submissions = AssignmentSubmission.objects.filter(
        Q(student=user) | Q(assignment__instructor=user)
    ).only('submitted_file', 'files')
    for submission in submissions:
        references = [submission.submitted_file]
        references.extend(
            item.get('file_url', '') if isinstance(item, dict) else item
            for item in (submission.files or [])
        )
        if any(_normalized_media_reference(ref) == normalized_path for ref in references):
            return True
    return False


def _iter_file_range(file_path: str, start: int, length: int, chunk_size: int = 8192):
    with open(file_path, 'rb') as f:
        f.seek(start)
        remaining = length
        while remaining > 0:
            chunk = f.read(min(chunk_size, remaining))
            if not chunk:
                break
            remaining -= len(chunk)
            yield chunk


@xframe_options_exempt
def serve_media(request, path=''):
    """
    Serves uploaded media files (PDFs, Word documents, Excel sheets, videos, images)
    with HTTP Range (206 Partial Content) support for video/audio streaming and
    X-Frame-Options exempted for inline modal/iframe previews.
    """
    if not _can_access_private_media(request, path):
        # Do not disclose whether a private document exists.
        raise Http404('Media file not found.')

    full_path = safe_join(str(settings.MEDIA_ROOT), path)
    if not os.path.isfile(full_path):
        raise Http404('Media file not found.')

    file_size = os.path.getsize(full_path)
    content_type, _ = mimetypes.guess_type(full_path)
    content_type = content_type or 'application/octet-stream'

    range_header = request.META.get('HTTP_RANGE', '').strip()
    range_match = re.match(r'^bytes=(\d+)-(\d*)$', range_header)
    if range_match and file_size > 0:
        first_byte = int(range_match.group(1))
        last_byte = int(range_match.group(2)) if range_match.group(2) else file_size - 1
        last_byte = min(last_byte, file_size - 1)
        if first_byte >= file_size or first_byte > last_byte:
            resp = HttpResponse(status=416)
            resp['Content-Range'] = f'bytes */{file_size}'
            return resp
        length = last_byte - first_byte + 1
        response = StreamingHttpResponse(
            _iter_file_range(full_path, first_byte, length),
            status=206,
            content_type=content_type,
        )
        response['Content-Length'] = str(length)
        response['Content-Range'] = f'bytes {first_byte}-{last_byte}/{file_size}'
        response['Accept-Ranges'] = 'bytes'
    else:
        response = serve(request, path, document_root=settings.MEDIA_ROOT)
        response['Accept-Ranges'] = 'bytes'

    if 'X-Frame-Options' in response:
        del response['X-Frame-Options']
    if path.lower().endswith('.pdf'):
        filename = path.split('/')[-1]
        response['Content-Disposition'] = f'inline; filename="{filename}"'
    return response


@xframe_options_exempt
def serve_frontend_app(request, path=''):
    """
    Serves the React frontend single-page application (SPA) build from lms_frontend/dist.
    Handles static assets, index.html, and client-side SPA routing.
    """
    if path:
        target = FRONTEND_DIST / path
        if target.exists() and target.is_file():
            content_type, _ = mimetypes.guess_type(str(target))
            return FileResponse(open(target, 'rb'), content_type=content_type or 'application/octet-stream')

    index_html = FRONTEND_DIST / 'index.html'
    if index_html.exists():
        return HttpResponse(index_html.read_text(encoding='utf-8'), content_type='text/html')

    return APIRootView.as_view()(request)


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
            'debug': settings.DEBUG,
            'endpoints': {
                'django_admin': request.build_absolute_uri('/django-admin/'),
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
                'admin_panel': f'{base_api}admin-panel/',
                'admin_operations': f'{base_api}admin-operations/',
                'students': f'{base_api}students/',
                'staff': f'{base_api}staff/',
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
    path('auth/login/', AuditTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/register/', RegisterView.as_view(), name='token_register'),
    path('auth/refresh/', CookieTokenRefreshView.as_view(), name='token_refresh'),
    path('auth/verify/', TokenVerifyView.as_view(), name='token_verify'),

    # Apps Routing
    path('auth/', include('apps.authentication.views.authentication_urls')),
    path('accounts/', include('apps.accounts.views.accounts_urls')),
    path('roles-permissions/', include('apps.roles_permissions.views.roles_permissions_urls')),
    path('organizations/', include('apps.organizations.views.organizations_urls')),
    path('admin-panel/', include('apps.admin.views.admin_panel_urls')),
    path('admin-operations/', include('apps.admin_operations.urls')),
    path('students/', include('apps.students.views.students_urls')),
    path('staff/', include('apps.staff.urls')),
    path('courses/', include('apps.staff.views.courses_urls')),
    path('lessons/', include('apps.staff.views.lessons_urls')),
    path('enrollments/', include('apps.students.views.enrollments_urls')),
    path('learning-progress/', include('apps.students.views.learning_progress_urls')),
    path('assignments/', include('apps.staff.views.assignments_urls')),
    path('quizzes/', include('apps.staff.views.quizzes_urls')),
    path('certificates/', include('apps.staff.views.certificates_urls')),
    path('live-classes/', include('apps.staff.views.live_classes_urls')),
    path('meetings/', include((meeting_patterns, 'meetings'), namespace='v1-meetings')),
    path('webhooks/zoom/', ZoomWebhookView.as_view(), name='v1-zoom-webhook'),
    path('attendance/', include('apps.staff.views.attendance_urls')),
    path('community/', include('apps.students.views.community_urls')),
    path('messaging/', include('apps.staff.views.messaging_urls')),
    path('reviews/', include('apps.students.views.reviews_urls')),
    path('notifications/', include('apps.students.views.notifications_urls')),
    path('email-marketing/', include('apps.admin.views.email_marketing_urls')),
    path('support/', include('apps.staff.views.support_urls')),
    path('cms/', include('apps.admin.views.cms_urls')),
    path('analytics/', include('apps.admin.views.analytics_urls')),
    path('audit-logs/', include('apps.admin.views.audit_logs_urls')),
]

urlpatterns = [
    # Django Built-in Admin Site (moved to /django-admin/ so LMS SPA /admin/* routes work cleanly)
    path('django-admin/', admin.site.urls),

    # Versioned API (v1)
    path('api/v1/', include((api_v1_patterns, 'v1'), namespace='v1')),
    path('api/meetings/', include((meeting_patterns, 'meetings'), namespace='meetings')),
    path('api/webhooks/zoom/', ZoomWebhookView.as_view(), name='zoom-webhook'),
    path('api/', RedirectView.as_view(url='/api/v1/', permanent=False)),
    path('api-root/', APIRootView.as_view(), name='api-root-discovery'),
    re_path(r'^media/(?P<path>.*)$', serve_media, name='serve-media'),
]

if settings.DEBUG:
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)

# React Frontend SPA catch-all (serves React app at http://localhost:8000/)
# Excludes /api/, /django-admin/, /media/, and /static/ so API 404s return JSON, not HTML
urlpatterns += [
    path('', serve_frontend_app, {'path': ''}, name='frontend-root'),
    re_path(r'^(?!api/|django-admin/|media/|static/)(?P<path>.*)$', serve_frontend_app, name='frontend-spa'),
]
