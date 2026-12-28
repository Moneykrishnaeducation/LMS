"""Root URL configuration for the LMS backend."""

from django.contrib import admin as django_admin
from django.urls import include, path
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView


class HealthCheckView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        return Response({"status": "ok", "service": "lms-backend"})


urlpatterns = [
    path("health/", HealthCheckView.as_view(), name="health-check"),
    path("api/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("django-admin/", django_admin.site.urls),
    path("admin/api/", include("admin.urls")),
    path("staff/api/", include("staff.urls")),
    path("student/api/", include("student.urls")),
]
