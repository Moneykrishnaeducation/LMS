import secrets
from datetime import timedelta
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from .emails import send_password_reset_otp_email
from .models import UserSession, EmailVerification, PasswordResetToken
from .serializers import UserSessionSerializer, EmailVerificationSerializer, PasswordResetTokenSerializer
from apps.audit_logs.utils import log_audit_event, get_client_ip

User = get_user_model()


class AuditTokenObtainPairView(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        email_or_user = request.data.get('email') or request.data.get('username') or ''
        client_ip = get_client_ip(request)

        if response.status_code == 200:
            user = None
            if email_or_user:
                user = User.objects.filter(
                    Q(email__iexact=email_or_user) | Q(username__iexact=email_or_user)
                ).first()
            log_audit_event(
                action='USER_LOGIN_SUCCESS',
                module='authentication',
                user=user,
                request=request,
                object_type='User',
                object_id=str(user.id) if user else '',
                new_values={'auth_method': 'JWT_BEARER', 'identifier': email_or_user},
                ip_address=client_ip
            )
        else:
            log_audit_event(
                action='USER_LOGIN_FAILED',
                module='authentication',
                request=request,
                object_type='User',
                object_id='',
                new_values={'attempted_identifier': email_or_user, 'status_code': response.status_code},
                ip_address=client_ip
            )
        return response


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        try:
            refresh_token = request.data.get('refresh')
            if refresh_token:
                token = RefreshToken(refresh_token)
                token.blacklist()
            log_audit_event(
                action='USER_LOGOUT',
                module='authentication',
                user=user,
                request=request,
                object_type='User',
                object_id=str(user.id) if user else '',
                new_values={'status': 'session_revoked'}
            )
            return Response({'message': 'Logged out successfully'}, status=status.HTTP_200_OK)
        except Exception:
            log_audit_event(
                action='USER_LOGOUT',
                module='authentication',
                user=user,
                request=request,
                object_type='User',
                object_id=str(user.id) if user else '',
                new_values={'status': 'session_ended'}
            )
            return Response({'message': 'Session ended'}, status=status.HTTP_200_OK)


class UserSessionViewSet(viewsets.ModelViewSet):
    queryset = UserSession.objects.all()
    serializer_class = UserSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if self.request.user.is_staff or self.request.user.is_superuser:
            return UserSession.objects.all()
        return UserSession.objects.filter(user=self.request.user)


class EmailVerificationViewSet(viewsets.ModelViewSet):
    queryset = EmailVerification.objects.all()
    serializer_class = EmailVerificationSerializer
    permission_classes = [permissions.IsAdminUser]


class PasswordResetTokenViewSet(viewsets.ModelViewSet):
    queryset = PasswordResetToken.objects.all()
    serializer_class = PasswordResetTokenSerializer
    permission_classes = [permissions.IsAdminUser]


def _get_latest_valid_otp_token(user, otp):
    """Return latest unused, non-expired PasswordResetToken matching otp, else None."""
    now = timezone.now()
    token = (
        PasswordResetToken.objects.filter(user=user, used_at__isnull=True, expires_at__gt=now)
        .order_by('-created_at')
        .first()
    )
    if not token or not check_password(otp, token.token_hash):
        return None
    return token


class ForgotPasswordSendOTPView(APIView):
    """
    Sends a 6-digit password reset OTP to an active user's registered email address.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = (request.data.get('email') or '').strip()
        if not email:
            return Response(
                {'detail': 'Please enter your registered email address.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if not user:
            return Response(
                {'detail': 'No active registered account found with this email address.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        now = timezone.now()
        PasswordResetToken.objects.filter(user=user, used_at__isnull=True).update(used_at=now)

        otp = f"{secrets.randbelow(1_000_000):06d}"
        reset_token = PasswordResetToken.objects.create(
            user=user,
            token_hash=make_password(otp),
            expires_at=now + timedelta(minutes=10),
        )

        try:
            send_password_reset_otp_email(user=user, otp=otp, expiry_minutes=10)
        except Exception:
            reset_token.used_at = timezone.now()
            reset_token.save(update_fields=['used_at'])
            return Response(
                {'detail': 'Failed to send OTP email. Please check mail server configuration.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        log_audit_event(
            action='USER_PASSWORD_RESET_OTP_SENT',
            module='authentication',
            user=user,
            request=request,
            object_type='User',
            object_id=str(user.id),
            new_values={'email': user.email},
            ip_address=get_client_ip(request),
        )

        delivery_mode = 'console' if 'console' in settings.EMAIL_BACKEND.lower() else 'email'
        return Response(
            {
                'message': f'A 6-digit OTP has been sent to {user.email}.',
                'email': user.email,
                'expires_in_minutes': 10,
                'delivery': delivery_mode,
            },
            status=status.HTTP_200_OK,
        )


class ForgotPasswordVerifyOTPView(APIView):
    """
    Verifies a 6-digit password reset OTP for a registered email address.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = (request.data.get('email') or '').strip()
        otp = (request.data.get('otp') or '').strip()
        if not email or not otp:
            return Response(
                {'detail': 'Email and 6-digit OTP are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if not user or not _get_latest_valid_otp_token(user, otp):
            return Response(
                {'detail': 'Invalid or expired OTP code.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({'valid': True, 'message': 'OTP verified successfully.'}, status=status.HTTP_200_OK)


class ForgotPasswordResetView(APIView):
    """
    Resets an active user's password after verifying their 6-digit email OTP.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = (request.data.get('email') or '').strip()
        otp = (request.data.get('otp') or '').strip()
        new_password = request.data.get('new_password') or ''
        confirm_password = request.data.get('confirm_password') or ''

        if not email or not otp or not new_password:
            return Response(
                {'detail': 'Email, OTP, and new password are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if confirm_password and new_password != confirm_password:
            return Response(
                {'detail': 'New password and confirmation password do not match.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email, is_active=True).first()
        token = _get_latest_valid_otp_token(user, otp) if user else None
        if not user or not token:
            return Response(
                {'detail': 'Invalid or expired OTP code.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(new_password, user)
        except DjangoValidationError as exc:
            return Response(
                {'detail': ' '.join(exc.messages)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        user.set_password(new_password)
        user.save(update_fields=['password'])

        token.used_at = now
        token.save(update_fields=['used_at'])
        UserSession.objects.filter(user=user, revoked_at__isnull=True).update(revoked_at=now)

        log_audit_event(
            action='USER_PASSWORD_RESET_COMPLETED',
            module='authentication',
            user=user,
            request=request,
            object_type='User',
            object_id=str(user.id),
            new_values={'email': user.email},
            ip_address=get_client_ip(request),
        )

        return Response(
            {'message': 'Password reset successful. You can now sign in with your new password.'},
            status=status.HTTP_200_OK,
        )
