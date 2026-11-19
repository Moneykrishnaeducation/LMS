from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    StaffProfileViewSet,
    StaffDashboardView,
    StaffMonthlyAnalyticsView,
    StaffClientsView,
)

router = DefaultRouter()
router.register(r'staff-profiles', StaffProfileViewSet, basename='staff-profile')

urlpatterns = [
    # Single unified dashboard endpoint for Staff Dashboard
    path('dashboard/', StaffDashboardView.as_view(), name='staff-dashboard'),
    path('monthly-analytics/', StaffMonthlyAnalyticsView.as_view(), name='staff-monthly-analytics'),
    path('clients/', StaffClientsView.as_view(), name='staff-clients'),
    path('', include(router.urls)),
]
