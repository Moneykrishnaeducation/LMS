"""Root URL configuration for the LMS backend."""

import mimetypes
from pathlib import Path

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin as django_admin
from django.http import FileResponse, Http404, HttpResponse
from django.urls import include, path, re_path
from django.utils._os import safe_join
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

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
    path("api/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("api-auth/", include("rest_framework.urls")),
    path("django-admin/", django_admin.site.urls),
    path("api/admin/", include("admin.urls")),
    path("api/staff/", include("staff.urls")),
    path("api/student/", include("student.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

urlpatterns += [
    path("", serve_frontend_app, {"path": ""}, name="frontend-root"),
    re_path(r"^(?!api/|api-auth/|django-admin/|health/|media/|static/)(?P<path>.*)$", serve_frontend_app, name="frontend-spa"),
]
