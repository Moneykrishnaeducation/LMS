from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .views import (
    LogoutView,
    UserSessionViewSet,
    EmailVerificationViewSet,
    PasswordResetTokenViewSet,
    ForgotPasswordSendOTPView,
    ForgotPasswordVerifyOTPView,
    ForgotPasswordResetView,
)

router = DefaultRouter()
router.register(r'sessions', UserSessionViewSet, basename='user-session')
router.register(r'email-verifications', EmailVerificationViewSet, basename='email-verification')
router.register(r'password-reset-tokens', PasswordResetTokenViewSet, basename='password-reset-token')

urlpatterns = [
    path('login/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('logout/', LogoutView.as_view(), name='auth_logout'),
    path('forgot-password/send-otp/', ForgotPasswordSendOTPView.as_view(), name='forgot_password_send_otp'),
    path('forgot-password/verify-otp/', ForgotPasswordVerifyOTPView.as_view(), name='forgot_password_verify_otp'),
    path('forgot-password/reset/', ForgotPasswordResetView.as_view(), name='forgot_password_reset'),
    path('', include(router.urls)),
]
