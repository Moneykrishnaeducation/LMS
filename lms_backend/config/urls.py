"""Root URL configuration for the LMS backend."""

import mimetypes
from pathlib import Path

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin as django_admin
from django.http import FileResponse, Http404, HttpResponse
from django.urls import include, path, re_path
from django.utils._os import safe_join
from django.views.static import serve as static_serve
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from admin.views.api import AdminFileUploadView
from admin.views.zoom import ZoomWebhookView
from admin.views.signup_requests import PublicSignupRequestView, SignupAccountSetPasswordView
from config.auth_views import (
    AccountRegisterView,
    CookieLoginView,
    CookieLogoutView,
    CookieRefreshView,
    CurrentUserAvatarView,
    CurrentUserMeView,
    csrf_cookie_view,
)

FRONTEND_STATIC_DIR = settings.BASE_DIR / "static"


class HealthCheckView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"status": "ok", "service": "lms-backend"})


def serve_frontend_app(request, path=""):
    """Serve the built React SPA and static assets from lms_backend/static/."""
    if path:
        try:
            target = Path(safe_join(str(FRONTEND_STATIC_DIR), path))
        except Exception as exc:
            raise Http404("Not found") from exc
        if target.exists() and target.is_file():
            content_type, _ = mimetypes.guess_type(str(target))
            return FileResponse(open(target, "rb"), content_type=content_type or "application/octet-stream")

    index_html = FRONTEND_STATIC_DIR / "index.html"
    if index_html.exists():
        return HttpResponse(index_html.read_text(encoding="utf-8"), content_type="text/html")

    raise Http404("Frontend build not found in static/index.html.")


urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path("auth/csrf/", csrf_cookie_view, name="auth-csrf"),
    path("auth/login/", CookieLoginView.as_view(), name="auth-login"),
    path("auth/signup-request/", PublicSignupRequestView.as_view(), name="auth-signup-request"),
    path("auth/set-password/", SignupAccountSetPasswordView.as_view(), name="auth-set-password"),
    path("auth/refresh/", CookieRefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", CookieLogoutView.as_view(), name="auth-logout"),
    path("accounts/auth/register/", AccountRegisterView.as_view(), name="accounts-auth-register"),
    path("accounts/users/me/", CurrentUserMeView.as_view(), name="accounts-user-me"),
    path("accounts/users/me/avatar/", CurrentUserAvatarView.as_view(), name="accounts-user-me-avatar"),
    path("api/auth/csrf/", csrf_cookie_view, name="api-auth-csrf"),
    path("api/auth/login/", CookieLoginView.as_view(), name="api-auth-login"),
    path("api/auth/signup-request/", PublicSignupRequestView.as_view(), name="api-auth-signup-request"),
    path("api/auth/set-password/", SignupAccountSetPasswordView.as_view(), name="api-auth-set-password"),
    path("api/auth/refresh/", CookieRefreshView.as_view(), name="api-auth-refresh"),
    path("api/auth/logout/", CookieLogoutView.as_view(), name="api-auth-logout"),
    path("api/accounts/auth/register/", AccountRegisterView.as_view(), name="api-accounts-auth-register"),
    path("api/accounts/users/me/", CurrentUserMeView.as_view(), name="api-accounts-user-me"),
    path("api/accounts/users/me/avatar/", CurrentUserAvatarView.as_view(), name="api-accounts-user-me-avatar"),
    path("api/v1/auth/csrf/", csrf_cookie_view, name="v1-auth-csrf"),
    path("api/v1/auth/login/", CookieLoginView.as_view(), name="v1-auth-login"),
    path("api/v1/auth/signup-request/", PublicSignupRequestView.as_view(), name="v1-auth-signup-request"),
    path("api/v1/auth/set-password/", SignupAccountSetPasswordView.as_view(), name="v1-auth-set-password"),
    path("api/v1/auth/refresh/", CookieRefreshView.as_view(), name="v1-auth-refresh"),
    path("api/v1/auth/logout/", CookieLogoutView.as_view(), name="v1-auth-logout"),
    path("api/v1/accounts/auth/register/", AccountRegisterView.as_view(), name="v1-accounts-auth-register"),
    path("api/v1/accounts/users/me/", CurrentUserMeView.as_view(), name="v1-accounts-user-me"),
    path("api/v1/accounts/users/me/avatar/", CurrentUserAvatarView.as_view(), name="v1-accounts-user-me-avatar"),
    path("api/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("api-auth/", include("rest_framework.urls")),
    path("django-admin/", django_admin.site.urls),
    path("api/admin/", include("admin.urls")),
    path("api/staff/", include("staff.urls")),
    path("api/student/", include("student.urls")),
    path("api/webhooks/zoom/", ZoomWebhookView.as_view(), name="zoom-webhook"),
    path("staff/lessons/upload/", AdminFileUploadView.as_view(), name="legacy-lesson-upload"),
]

def serve_protected_media(request, path=""):
    """Serve media files, enforcing auth + ownership for private folders."""
    clean = (path or "").lstrip("/")
    if clean.startswith(("assignments/", "verifications/")):
        from config.cookie_auth import CookieJWTAuthentication
        from config.auth_views import resolve_user_role

        user = getattr(request, "user", None)
        if not (user and getattr(user, "is_authenticated", False)):
            try:
                auth_res = CookieJWTAuthentication().authenticate(request)
                if auth_res:
                    user = auth_res[0]
            except Exception:
                user = None
        if not (user and getattr(user, "is_authenticated", False)):
            return HttpResponse("Authentication required.", status=401)
        role = resolve_user_role(user)
        if role not in ("admin", "staff"):
            if clean.startswith("assignments/"):
                from admin.models import AssignmentSubmission

                owns = AssignmentSubmission.objects.filter(
                    student=user, file_url__icontains=clean
                ).exists()
                if not owns:
                    return HttpResponse("Forbidden.", status=403)
            else:
                return HttpResponse("Forbidden.", status=403)
    return static_serve(request, clean, document_root=settings.MEDIA_ROOT)


urlpatterns += [
    re_path(r"^media/(?P<path>.*)$", serve_protected_media, name="protected-media"),
]

urlpatterns += [
    path("", serve_frontend_app, {"path": ""}, name="frontend-root"),
    re_path(r"^(?!api/|api-auth/|auth/|accounts/|django-admin/|health/|media/|static/)(?P<path>.*)$", serve_frontend_app, name="frontend-spa"),
]
