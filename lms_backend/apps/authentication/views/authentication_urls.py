from django.urls import path, include
from rest_framework.routers import DefaultRouter
from django.http import JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from .authentication import AuditTokenObtainPairView, CookieTokenRefreshView, LogoutView, UserSessionViewSet, EmailVerificationViewSet, PasswordResetTokenViewSet, ForgotPasswordSendOTPView, ForgotPasswordVerifyOTPView, ForgotPasswordResetView, ChangePasswordView, TwoFactorStatusView, TwoFactorSetupView, TwoFactorEnableView, TwoFactorDisableView, TwoFactorVerifyLoginView, TwoFactorResendLoginOTPView


@ensure_csrf_cookie
def csrf_cookie(request):
    return JsonResponse({'detail': 'CSRF cookie set.'})

router = DefaultRouter()
router.register(r'sessions', UserSessionViewSet, basename='user-session')
router.register(r'email-verifications', EmailVerificationViewSet, basename='email-verification')
router.register(r'password-reset-tokens', PasswordResetTokenViewSet, basename='password-reset-token')

urlpatterns = [
    path('csrf/', csrf_cookie, name='csrf_cookie'),
    path('login/', AuditTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('refresh/', CookieTokenRefreshView.as_view(), name='token_refresh'),
    path('logout/', LogoutView.as_view(), name='auth_logout'),
    path('change-password/', ChangePasswordView.as_view(), name='change_password'),
    path('2fa/status/', TwoFactorStatusView.as_view(), name='two_factor_status'),
    path('2fa/setup/', TwoFactorSetupView.as_view(), name='two_factor_setup'),
    path('2fa/enable/', TwoFactorEnableView.as_view(), name='two_factor_enable'),
    path('2fa/disable/', TwoFactorDisableView.as_view(), name='two_factor_disable'),
    path('2fa/verify-login/', TwoFactorVerifyLoginView.as_view(), name='two_factor_verify_login'),
    path('2fa/resend-login-otp/', TwoFactorResendLoginOTPView.as_view(), name='two_factor_resend_login_otp'),
    path('forgot-password/send-otp/', ForgotPasswordSendOTPView.as_view(), name='forgot_password_send_otp'),
    path('forgot-password/verify-otp/', ForgotPasswordVerifyOTPView.as_view(), name='forgot_password_verify_otp'),
    path('forgot-password/reset/', ForgotPasswordResetView.as_view(), name='forgot_password_reset'),
    path('', include(router.urls)),
]
