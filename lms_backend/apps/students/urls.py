from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    StudentProfileViewSet, 
    StudentNoteViewSet, 
    StudentDashboardView, 
    StudentProgressView,
    StudentVerificationViewSet
)

router = DefaultRouter()
router.register(r'student-profiles', StudentProfileViewSet, basename='student-profile')
router.register(r'student-notes', StudentNoteViewSet, basename='student-note')
router.register(r'verifications', StudentVerificationViewSet, basename='student-verification')

urlpatterns = [
    path('dashboard/', StudentDashboardView.as_view(), name='student-dashboard'),
    path('progress/', StudentProgressView.as_view(), name='student-progress'),
    path('', include(router.urls)),
]
