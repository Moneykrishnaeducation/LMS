from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    UserActivityLogViewSet,
    DailyAnalyticsViewSet,
    AdminDashboardView,
    ReportsView,
)

router = DefaultRouter()
router.register(r'activity-logs', UserActivityLogViewSet, basename='activity-log')
router.register(r'daily', DailyAnalyticsViewSet, basename='daily-analytics')

urlpatterns = [
    path('dashboard/', AdminDashboardView.as_view(), name='admin-dashboard'),
    path('reports/', ReportsView.as_view(), name='analytics-reports'),
    path('', include(router.urls)),
]
