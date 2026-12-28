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
from apps.staff.views.live_classes import LiveClassViewSet, ZoomWebhookView

FRONTEND_DIST = settings.BASE_DIR.parent / 'lms_frontend' / 'dist'

# Shared meeting routes are defined here so the Staff URL module can remain
# the single owner of Staff endpoints without a cross-import from a legacy URL file.
meeting_patterns = [
    path('create/', LiveClassViewSet.as_view({'post': 'create'}), name='meetings-create'),
    path('', LiveClassViewSet.as_view({'get': 'list'}), name='meetings-list'),
    path('<int:pk>/', LiveClassViewSet.as_view({'get': 'retrieve'}), name='meetings-detail'),
    path('<int:pk>/update/', LiveClassViewSet.as_view({'patch': 'partial_update', 'put': 'update'}), name='meetings-update'),
    path('<int:pk>/delete/', LiveClassViewSet.as_view({'delete': 'destroy'}), name='meetings-delete'),
    path('<int:pk>/start/', LiveClassViewSet.as_view({'post': 'start'}), name='meetings-start'),
    path('<int:pk>/end/', LiveClassViewSet.as_view({'post': 'end'}), name='meetings-end'),
    path('<int:pk>/join/', LiveClassViewSet.as_view({'post': 'join'}), name='meetings-join'),
    path('<int:pk>/participants/', LiveClassViewSet.as_view({'get': 'participants'}), name='meetings-participants'),
    path('<int:pk>/recording/', LiveClassViewSet.as_view({'get': 'recording'}), name='meetings-recording'),
    path('<int:pk>/register/', LiveClassViewSet.as_view({'post': 'register'}), name='meetings-register'),
    path('<int:pk>/send-invites/', LiveClassViewSet.as_view({'post': 'send_invites'}), name='meetings-send-invites'),
    path('<int:pk>/registrants/', LiveClassViewSet.as_view({'get': 'registrants'}), name='meetings-registrants'),
    path('<int:pk>/registrants/<str:user_id>/', LiveClassViewSet.as_view({'delete': 'remove_registrant'}), name='meetings-remove-registrant'),
]


def _normalized_media_reference(value):
    if not value or not isinstance(value, str):
        return ''
    path = urlsplit(value).path.replace('\\\\', '/')
    marker = '/media/'
    if marker in path:
        return path.split(marker, 1)[1].lstrip('/')
    return path.lstrip('/')


def _can_access_private_media(request, path):
    normalized_path = path.replace('\\\\', '/').lstrip('/')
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
            # Anonymous users may access only explicitly public preview/free lessons.
            from apps.staff.models import Course
            for course in Course.objects.only('id', 'sections', 'access_type').iterator():
                for section in (course.sections or []):
                    for lesson in (section.get('lessons') or []):
                        if _normalized_media_reference(lesson.get('video_url', '')) != normalized_path:
                            continue
                        return bool(lesson.get('is_preview', False) or course.access_type == 'free')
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
        for course in Course.objects.only('id', 'sections', 'access_type').iterator():
            for section in (course.sections or []):
                for lesson in (section.get('lessons') or []):
                    if _normalized_media_reference(lesson.get('video_url', '')) != normalized_path:
                        continue
                    if lesson.get('is_preview', False) or course.access_type == 'free':
                        return True
                    if Enrollment.objects.filter(student=user, course=course, status__in=('active', 'completed')).exists():
                        return True
        # Unlinked or unknown video assets are private by default.
        return False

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
    range_match = re.match(r'^bytes=(\\d+)-(\\d*)$', range_header)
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
    """Root API discovery endpoint for the unversioned role-based API."""
    permission_classes = [AllowAny]

    def get(self, request, *args, **kwargs):
        base = request.build_absolute_uri('/')
        return Response({
            'name': 'LMS Backend API',
            'status': 'healthy',
            'debug': settings.DEBUG,
            'endpoints': {
                'django_admin': request.build_absolute_uri('/django-admin/'),
                'admin': request.build_absolute_uri('/admin/'),
                'staff': request.build_absolute_uri('/staff/'),
                'student': request.build_absolute_uri('/student/'),
                'auth': request.build_absolute_uri('/auth/'),
            },
            'panels': {
                'admin': f'{base}admin/',
                'staff': f'{base}staff/',
                'student': f'{base}student/',
            },
            'core_modules': {
                'authentication': f'{base}auth/',
                'accounts': f'{base}accounts/',
                'roles_permissions': f'{base}roles-permissions/',
                'organizations': f'{base}organizations/',
                'admin_operations': f'{base}admin-operations/',
                'meetings': f'{base}meetings/',
                'zoom_webhook': f'{base}webhooks/zoom/',
            }
        })


urlpatterns = [
    # Django's built-in administration remains separate from the LMS Admin API.
    path('django-admin/', admin.site.urls),

    # Role-based APIs: unversioned and without an /api/ prefix.
    path('admin/', include('apps.admin.urls')),
    path('staff/', include('apps.staff.urls')),
    path('student/', include('apps.students.urls')),

    # Shared platform APIs.
    path('auth/login/', AuditTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/register/', RegisterView.as_view(), name='token_register'),
    path('auth/refresh/', CookieTokenRefreshView.as_view(), name='token_refresh'),
    path('auth/verify/', TokenVerifyView.as_view(), name='token_verify'),
    path('auth/', include('apps.authentication.views.authentication_urls')),
    path('accounts/', include('apps.accounts.views.accounts_urls')),
    path('roles-permissions/', include('apps.roles_permissions.views.roles_permissions_urls')),
    path('organizations/', include('apps.organizations.views.organizations_urls')),
    path('admin-operations/', include('apps.admin_operations.urls')),

    # Shared integrations and system endpoints.
    path('meetings/', include((meeting_patterns, 'meetings'), namespace='meetings')),
    path('webhooks/zoom/', ZoomWebhookView.as_view(), name='zoom-webhook'),
    path('api-root/', APIRootView.as_view(), name='api-root-discovery'),
    re_path(r'^media/(?P<path>.*)$', serve_media, name='serve-media'),
]

if settings.DEBUG:
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)

# React Frontend SPA catch-all: reserve API namespaces so missing API routes stay 404s.
urlpatterns += [
    path('', serve_frontend_app, {'path': ''}, name='frontend-root'),
    re_path(
        r'^(?!admin/|staff/|student/|django-admin/|media/|static/)(?P<path>.*)$',
        serve_frontend_app,
        name='frontend-spa',
    ),
]
