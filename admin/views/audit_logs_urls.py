from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .audit_logs import AuditLogViewSet

router = DefaultRouter()
router.register('audit-logs', AuditLogViewSet, basename='audit-log')
router.register('', AuditLogViewSet, basename='audit-log-root')

urlpatterns = [
    path('', include(router.urls)),
]
