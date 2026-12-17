from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .accounts import UserViewSet, UserProfileViewSet, CurrentUserView, RegisterView, AvatarUploadView

router = DefaultRouter()
router.register(r'users', UserViewSet, basename='user')
router.register(r'profiles', UserProfileViewSet, basename='user-profile')

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='auth-register'),
    path('users/me/avatar/', AvatarUploadView.as_view(), name='user-avatar'),
    path('users/me/', CurrentUserView.as_view(), name='user-me'),
    path('', include(router.urls)),
]
