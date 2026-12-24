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
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.authentication import SessionAuthentication
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from ..authentication__emails import send_password_reset_otp_email, send_two_factor_otp_email
from ..models import UserSession, EmailVerification, PasswordResetToken, TwoFactorSetting, TwoFactorChallenge
from ..serializers.authentication import UserSessionSerializer, EmailVerificationSerializer, PasswordResetTokenSerializer
from ..authentication__totp import build_otpauth_uri, generate_base32_secret, verify_totp_code
from apps.admin.audit_logs__utils import log_audit_event, get_client_ip
from apps.roles_permissions.roles_permissions__permissions import IsAdmin, is_account_manager_user, is_admin_user

User = get_user_model()


def _set_auth_cookies(response, access_token, refresh_token=None):
    access_lifetime = settings.SIMPLE_JWT['ACCESS_TOKEN_LIFETIME']
    refresh_lifetime = settings.SIMPLE_JWT['REFRESH_TOKEN_LIFETIME']
    common = {
        'httponly': True,
        'secure': settings.AUTH_COOKIE_SECURE,
        'samesite': settings.AUTH_COOKIE_SAMESITE,
        'path': settings.AUTH_COOKIE_PATH,
        'domain': settings.AUTH_COOKIE_DOMAIN,
    }
    response.set_cookie(settings.AUTH_COOKIE_ACCESS_NAME, access_token,
                        max_age=int(access_lifetime.total_seconds()), **common)
    if refresh_token:
        response.set_cookie(settings.AUTH_COOKIE_REFRESH_NAME, refresh_token,
                            max_age=int(refresh_lifetime.total_seconds()), **common)
    return response


def _clear_auth_cookies(response):
    # HttpResponse.delete_cookie() accepts path, domain and samesite.
    # secure and httponly are not valid keyword arguments for this method.
    common = {
        'path': settings.AUTH_COOKIE_PATH,
        'domain': settings.AUTH_COOKIE_DOMAIN,
        'samesite': settings.AUTH_COOKIE_SAMESITE,
    }
    response.delete_cookie(settings.AUTH_COOKIE_ACCESS_NAME, **common)
    response.delete_cookie(settings.AUTH_COOKIE_REFRESH_NAME, **common)
    return response


def _create_tracked_session(user, request, refresh):
    """Attach a database-backed session ID to JWTs and store only a hash of refresh."""
    now = timezone.now()
    session = UserSession.objects.create(
        user=user,
        session_token_hash="",
        ip_address=get_client_ip(request),
        user_agent=(request.META.get("HTTP_USER_AGENT") or "")[:2000],
        device_name=(request.META.get("HTTP_SEC_CH_UA_PLATFORM") or "")[:150],
        expires_at=now + settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"],
    )
    refresh["session_id"] = session.pk
    refresh_value = str(refresh)
    session.session_token_hash = make_password(refresh_value)
    session.save(update_fields=["session_token_hash"])
    return str(refresh.access_token), refresh_value


class CookieTokenRefreshView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        SessionAuthentication().enforce_csrf(request)
        refresh_token = request.COOKIES.get(settings.AUTH_COOKIE_REFRESH_NAME)
        if not refresh_token:
            response = Response({'detail': 'Refresh cookie is missing.'}, status=status.HTTP_401_UNAUTHORIZED)
            return _clear_auth_cookies(response)

        try:
            incoming = RefreshToken(refresh_token)
            session_id = incoming.payload.get("session_id")
            user_id = incoming.payload.get("user_id")
        except TokenError:
            response = Response({'detail': 'Refresh token is invalid or expired.'}, status=status.HTTP_401_UNAUTHORIZED)
            return _clear_auth_cookies(response)

        session = None
        if session_id:
            session = UserSession.objects.filter(
                pk=session_id,
                user_id=user_id,
                revoked_at__isnull=True,
                expires_at__gt=timezone.now(),
            ).first()
            if not session or not check_password(refresh_token, session.session_token_hash):
                response = Response({'detail': 'This login session has been revoked or expired.'}, status=status.HTTP_401_UNAUTHORIZED)
                return _clear_auth_cookies(response)

        serializer = TokenRefreshSerializer(data={'refresh': refresh_token})
        try:
            serializer.is_valid(raise_exception=True)
        except Exception:
            response = Response({'detail': 'Refresh token is invalid or expired.'}, status=status.HTTP_401_UNAUTHORIZED)
            return _clear_auth_cookies(response)

        tokens = serializer.validated_data
        access = tokens.pop('access', None)
        rotated_refresh = tokens.pop('refresh', None) or refresh_token

        if session:
            session.session_token_hash = make_password(rotated_refresh)
            session.expires_at = timezone.now() + settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"]
            session.save(update_fields=["session_token_hash", "expires_at"])
        else:
            # Backward compatibility: upgrade a valid pre-session refresh token.
            user = User.objects.filter(pk=user_id).first()
            if not user:
                response = Response({'detail': 'The account for this session no longer exists.'}, status=status.HTTP_401_UNAUTHORIZED)
                return _clear_auth_cookies(response)
            access, rotated_refresh = _create_tracked_session(user, request, RefreshToken(rotated_refresh))

        response = Response({'message': 'Session refreshed.'}, status=status.HTTP_200_OK)
        return _set_auth_cookies(response, access, rotated_refresh)


def _mask_email(email: str) -> str:
    if '@' not in email:
        return email
    local, domain = email.split('@', 1)
    if len(local) <= 2:
        masked_local = local[0] + '*' * max(1, len(local) - 1)
    else:
        masked_local = local[:2] + '*' * (len(local) - 2)
    return f"{masked_local}@{domain}"


def _generate_backup_codes(count: int = 6) -> list[str]:
    alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    codes = []
    for _ in range(count):
        part1 = ''.join(secrets.choice(alphabet) for _ in range(4))
        part2 = ''.join(secrets.choice(alphabet) for _ in range(4))
        codes.append(f"{part1}-{part2}")
    return codes


def _consume_backup_code(tfa: TwoFactorSetting, raw_code: str) -> bool:
    normalized = (raw_code or '').strip().upper()
    if not normalized or not tfa.backup_codes_hash:
        return False
    remaining = []
    matched = False
    for code_hash in tfa.backup_codes_hash:
        if not matched and check_password(normalized, code_hash):
            matched = True
        else:
            remaining.append(code_hash)
    if matched:
        tfa.backup_codes_hash = remaining
        tfa.save(update_fields=['backup_codes_hash', 'updated_at'])
    return matched


class AuditTokenObtainPairView(TokenObtainPairView):
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'login'
    def post(self, request, *args, **kwargs):
        SessionAuthentication().enforce_csrf(request)
        response = super().post(request, *args, **kwargs)
        email_or_user = request.data.get('email') or request.data.get('username') or ''
        client_ip = get_client_ip(request)

        if response.status_code == 200:
            user = None
            if email_or_user:
                user = User.objects.filter(
                    Q(email__iexact=email_or_user) | Q(username__iexact=email_or_user)
                ).first()

            if user:
                tfa = TwoFactorSetting.objects.filter(user=user, is_enabled=True).first()
                if tfa:
                    now = timezone.now()
                    TwoFactorChallenge.objects.filter(
                        user=user,
                        purpose='login',
                        used_at__isnull=True,
                    ).update(used_at=now)

                    challenge_token = secrets.token_urlsafe(32)
                    code_hash = ''
                    delivery_mode = 'totp'

                    if tfa.method == 'email':
                        otp = f"{secrets.randbelow(1_000_000):06d}"
                        code_hash = make_password(otp)
                        challenge = TwoFactorChallenge.objects.create(
                            user=user,
                            challenge_token=challenge_token,
                            purpose='login',
                            method='email',
                            code_hash=code_hash,
                            otp_code='',
                            expires_at=now + timedelta(minutes=10),
                        )
                        try:
                            send_two_factor_otp_email(user=user, otp=otp, expiry_minutes=10, purpose='login')
                        except Exception:
                            challenge.used_at = timezone.now()
                            challenge.save(update_fields=['used_at'])
                            return Response(
                                {'detail': 'Failed to deliver 2FA verification email. Please check mail configuration.'},
                                status=status.HTTP_502_BAD_GATEWAY,
                            )
                        delivery_mode = 'console' if 'console' in settings.EMAIL_BACKEND.lower() else 'email'
                    else:
                        challenge = TwoFactorChallenge.objects.create(
                            user=user,
                            challenge_token=challenge_token,
                            purpose='login',
                            method='totp',
                            code_hash='',
                            expires_at=now + timedelta(minutes=10),
                        )

                    log_audit_event(
                        action='USER_LOGIN_2FA_CHALLENGE',
                        module='authentication',
                        user=user,
                        request=request,
                        object_type='User',
                        object_id=str(user.id),
                        new_values={'method': tfa.method},
                        ip_address=client_ip,
                    )

                    return Response(
                        {
                            'requires_2fa': True,
                            'challenge_token': challenge.challenge_token,
                            'method': tfa.method,
                            'email': _mask_email(user.email),
                            'delivery': delivery_mode,
                            'message': (
                                f'Enter the 6-digit verification code sent to {_mask_email(user.email)}.'
                                if tfa.method == 'email'
                                else 'Enter the 6-digit code from your authenticator app.'
                            ),
                        },
                        status=status.HTTP_200_OK,
                    )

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
            if user:
                try:
                    from apps.students.notifications__services import send_notification
                    send_notification(
                        user,
                        title='New Sign-In Detected',
                        message=f"Your account signed in successfully from IP {client_ip or 'unknown'}.",
                        notification_type='security',
                        reference_type='session',
                        reference_id=user.id,
                    )
                except Exception:
                    pass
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
        if response.status_code == 200 and not response.data.get('requires_2fa'):
            access = response.data.pop('access', None)
            refresh = response.data.pop('refresh', None)
            if access and refresh:
                if user is None:
                    try:
                        user = User.objects.filter(pk=RefreshToken(refresh).payload.get("user_id")).first()
                    except TokenError:
                        user = None
                if user:
                    access, refresh = _create_tracked_session(user, request, RefreshToken(refresh))
                _set_auth_cookies(response, access, refresh)
        return response


class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        SessionAuthentication().enforce_csrf(request)
        refresh_token = request.COOKIES.get(settings.AUTH_COOKIE_REFRESH_NAME)
        user = None
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                user_id = token.payload.get("user_id")
                session_id = token.payload.get("session_id")
                user = User.objects.filter(pk=user_id).first()
                if session_id:
                    session = UserSession.objects.filter(
                        pk=session_id, user_id=user_id, revoked_at__isnull=True
                    ).first()
                    if session and check_password(refresh_token, session.session_token_hash):
                        session.revoked_at = timezone.now()
                        session.save(update_fields=["revoked_at"])
                token.blacklist()
            except TokenError:
                pass

        if user:
            log_audit_event(
                action='USER_LOGOUT',
                module='authentication',
                user=user,
                request=request,
                object_type='User',
                object_id=str(user.id),
                new_values={'status': 'session_revoked'}
            )
        response = Response({'message': 'Logged out successfully'}, status=status.HTTP_200_OK)
        return _clear_auth_cookies(response)


class UserSessionViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = UserSession.objects.select_related("user").all()
    serializer_class = UserSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if self.request.user.is_superuser or is_admin_user(self.request.user):
            return UserSession.objects.select_related("user").all()
        return UserSession.objects.filter(user=self.request.user)

    @action(detail=True, methods=["post"])
    def revoke(self, request, pk=None):
        session = self.get_object()
        if session.user_id != request.user.pk and not (request.user.is_superuser or is_admin_user(request.user)):
            raise PermissionDenied("Only an administrator can revoke another user's session.")
        if session.revoked_at is None:
            session.revoked_at = timezone.now()
            session.save(update_fields=["revoked_at"])
            log_audit_event(
                action="USER_SESSION_REVOKED",
                module="authentication",
                user=request.user,
                request=request,
                object_type="UserSession",
                object_id=str(session.pk),
                new_values={"session_user_id": session.user_id},
            )
        return Response({"id": session.pk, "revoked": True}, status=status.HTTP_200_OK)


class EmailVerificationViewSet(viewsets.ModelViewSet):
    queryset = EmailVerification.objects.all()
    serializer_class = EmailVerificationSerializer
    permission_classes = [IsAdmin]


class PasswordResetTokenViewSet(viewsets.ModelViewSet):
    queryset = PasswordResetToken.objects.all()
    serializer_class = PasswordResetTokenSerializer
    permission_classes = [IsAdmin]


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
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'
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
            # Keep the response indistinguishable from a successful request to reduce
            # account-enumeration risk on the public password-reset endpoint.
            return Response(
                {
                    'message': 'If an active account matches that email address, a verification code will be sent.',
                    'email': _mask_email(email),
                    'expires_in_minutes': 10,
                    'delivery': 'email',
                },
                status=status.HTTP_200_OK,
            )

        now = timezone.now()
        PasswordResetToken.objects.filter(user=user, used_at__isnull=True).update(used_at=now)

        otp = f"{secrets.randbelow(1_000_000):06d}"
        reset_token = PasswordResetToken.objects.create(
            user=user,
            token_hash=make_password(otp),
            otp_code='',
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
                'message': 'If an active account matches that email address, a verification code has been sent.',
                'email': _mask_email(user.email),
                'expires_in_minutes': 10,
                'delivery': delivery_mode,
            },
            status=status.HTTP_200_OK,
        )


class ForgotPasswordVerifyOTPView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'otp_verify'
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
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'otp_verify'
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


class ChangePasswordView(APIView):
    """
    Allows an authenticated user to update their password after verifying their current password.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        current_password = request.data.get('current_password') or ''
        new_password = request.data.get('new_password') or ''
        confirm_password = request.data.get('confirm_password') or ''

        if not current_password or not new_password:
            return Response(
                {'detail': 'Current password and new password are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not user.check_password(current_password):
            return Response(
                {'detail': 'Current password is incorrect.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if confirm_password and new_password != confirm_password:
            return Response(
                {'detail': 'New password and confirmation password do not match.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if current_password == new_password:
            return Response(
                {'detail': 'New password must be different from your current password.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(new_password, user)
        except DjangoValidationError as exc:
            return Response(
                {'detail': ' '.join(exc.messages)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.set_password(new_password)
        user.save(update_fields=['password'])

        log_audit_event(
            action='USER_PASSWORD_CHANGED',
            module='authentication',
            user=user,
            request=request,
            object_type='User',
            object_id=str(user.id),
            new_values={'email': user.email},
            ip_address=get_client_ip(request),
        )
        try:
            from apps.students.notifications__services import send_notification
            send_notification(
                user,
                title='Password Updated',
                message='Your account password was changed successfully. If this was not you, reset it immediately.',
                notification_type='security',
                reference_type='session',
                reference_id=user.id,
            )
        except Exception:
            pass

        return Response({'message': 'Password updated securely!'}, status=status.HTTP_200_OK)


class TwoFactorStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        tfa, _ = TwoFactorSetting.objects.get_or_create(user=request.user)
        return Response(
            {
                'is_enabled': bool(tfa.is_enabled),
                'method': tfa.method,
                'has_backup_codes': bool(tfa.backup_codes_hash),
                'backup_codes_remaining': len(tfa.backup_codes_hash or []),
                'last_verified_at': tfa.last_verified_at,
                'updated_at': tfa.updated_at,
            },
            status=status.HTTP_200_OK,
        )


class TwoFactorSetupView(APIView):
    """
    Initiates 2FA setup for the authenticated user.
    - 'email': sends a 6-digit setup verification code to the user's email.
    - 'totp': generates an authenticator secret & otpauth:// URI for TOTP apps.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        method = (request.data.get('method') or 'email').strip().lower()
        if method not in ('email', 'totp'):
            return Response(
                {'detail': "Invalid 2FA method. Choose 'email' or 'totp'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        tfa, _ = TwoFactorSetting.objects.get_or_create(user=user)
        now = timezone.now()

        if method == 'totp':
            secret = generate_base32_secret()
            tfa.totp_secret = secret
            tfa.save(update_fields=['totp_secret', 'updated_at'])
            otpauth_uri = build_otpauth_uri(secret, user.email)
            return Response(
                {
                    'method': 'totp',
                    'secret': secret,
                    'otpauth_uri': otpauth_uri,
                    'message': 'Add this secret key to Google Authenticator or Authy, then enter the 6-digit code to enable 2FA.',
                },
                status=status.HTTP_200_OK,
            )

        TwoFactorChallenge.objects.filter(
            user=user,
            purpose='setup',
            used_at__isnull=True,
        ).update(used_at=now)

        otp = f"{secrets.randbelow(1_000_000):06d}"
        challenge = TwoFactorChallenge.objects.create(
            user=user,
            challenge_token=secrets.token_urlsafe(24),
            purpose='setup',
            method='email',
            code_hash=make_password(otp),
            otp_code='',
            expires_at=now + timedelta(minutes=10),
        )

        try:
            send_two_factor_otp_email(user=user, otp=otp, expiry_minutes=10, purpose='setup')
        except Exception:
            challenge.used_at = timezone.now()
            challenge.save(update_fields=['used_at'])
            return Response(
                {'detail': 'Failed to send 2FA setup verification email. Check mail server configuration.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        delivery_mode = 'console' if 'console' in settings.EMAIL_BACKEND.lower() else 'email'
        return Response(
            {
                'method': 'email',
                'email': _mask_email(user.email),
                'expires_in_minutes': 10,
                'delivery': delivery_mode,
                'message': f'A 6-digit verification code has been sent to {user.email}.',
            },
            status=status.HTTP_200_OK,
        )


class TwoFactorEnableView(APIView):
    """
    Verifies the 6-digit setup code and enables 2FA, returning one-time backup recovery codes.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        method = (request.data.get('method') or 'email').strip().lower()
        code = (request.data.get('code') or '').strip().replace(' ', '')

        if method not in ('email', 'totp'):
            return Response(
                {'detail': "Invalid 2FA method. Choose 'email' or 'totp'."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not code:
            return Response(
                {'detail': 'Please enter the 6-digit verification code.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        tfa, _ = TwoFactorSetting.objects.get_or_create(user=user)
        now = timezone.now()

        if method == 'totp':
            if not tfa.totp_secret or not verify_totp_code(tfa.totp_secret, code):
                return Response(
                    {'detail': 'Invalid authenticator code. Please check your device clock and try again.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            challenge = (
                TwoFactorChallenge.objects.filter(
                    user=user,
                    purpose='setup',
                    method='email',
                    used_at__isnull=True,
                    expires_at__gt=now,
                )
                .order_by('-created_at')
                .first()
            )
            if not challenge:
                return Response(
                    {'detail': 'No active setup code found or code expired. Please request a new code.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if challenge.attempts >= 5:
                return Response(
                    {'detail': 'Too many invalid attempts. Please request a new setup code.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if not check_password(code, challenge.code_hash):
                challenge.attempts += 1
                challenge.save(update_fields=['attempts'])
                return Response(
                    {'detail': 'Invalid verification code.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            challenge.used_at = now
            challenge.save(update_fields=['used_at'])

        backup_codes = _generate_backup_codes(6)
        tfa.is_enabled = True
        tfa.method = method
        if method == 'email':
            tfa.totp_secret = ''
        tfa.backup_codes_hash = [make_password(c) for c in backup_codes]
        tfa.last_verified_at = now
        tfa.save()

        log_audit_event(
            action='USER_2FA_ENABLED',
            module='authentication',
            user=user,
            request=request,
            object_type='User',
            object_id=str(user.id),
            new_values={'method': method},
            ip_address=get_client_ip(request),
        )
        try:
            from apps.students.notifications__services import send_notification
            send_notification(
                user,
                title='Two-Factor Authentication Enabled',
                message=f"2FA protection ({'Authenticator App' if method == 'totp' else 'Email OTP'}) is now active on your account.",
                notification_type='security',
                reference_type='session',
                reference_id=user.id,
            )
        except Exception:
            pass

        return Response(
            {
                'is_enabled': True,
                'method': method,
                'backup_codes': backup_codes,
                'backup_codes_remaining': len(backup_codes),
                'message': 'Two-Factor Authentication enabled successfully!',
            },
            status=status.HTTP_200_OK,
        )


class TwoFactorDisableView(APIView):
    """
    Disables 2FA after verifying the authenticated user's password.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        password = request.data.get('password') or ''
        if not password or not user.check_password(password):
            return Response(
                {'detail': 'Please enter your valid account password to disable 2FA.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        tfa, _ = TwoFactorSetting.objects.get_or_create(user=user)
        tfa.is_enabled = False
        tfa.totp_secret = ''
        tfa.backup_codes_hash = []
        tfa.save(update_fields=['is_enabled', 'totp_secret', 'backup_codes_hash', 'updated_at'])

        TwoFactorChallenge.objects.filter(user=user, used_at__isnull=True).update(used_at=timezone.now())

        log_audit_event(
            action='USER_2FA_DISABLED',
            module='authentication',
            user=user,
            request=request,
            object_type='User',
            object_id=str(user.id),
            new_values={'is_enabled': False},
            ip_address=get_client_ip(request),
        )
        try:
            from apps.students.notifications__services import send_notification
            send_notification(
                user,
                title='Two-Factor Authentication Disabled',
                message='2FA verification was disabled on your account. Re-enable it anytime in Security Settings.',
                notification_type='security',
                reference_type='session',
                reference_id=user.id,
            )
        except Exception:
            pass

        return Response(
            {'is_enabled': False, 'message': 'Two-Factor Authentication disabled.'},
            status=status.HTTP_200_OK,
        )


class TwoFactorVerifyLoginView(APIView):
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'otp_verify'
    """
    Completes sign-in by verifying a 6-digit 2FA code and issuing SimpleJWT access & refresh tokens.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        SessionAuthentication().enforce_csrf(request)
        challenge_token = (request.data.get('challenge_token') or '').strip()
        code = (request.data.get('code') or '').strip()

        if not challenge_token or not code:
            return Response(
                {'detail': 'Challenge token and verification code are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        challenge = (
            TwoFactorChallenge.objects.select_related('user')
            .filter(
                challenge_token=challenge_token,
                purpose='login',
                used_at__isnull=True,
                expires_at__gt=now,
            )
            .first()
        )
        if not challenge:
            return Response(
                {'detail': '2FA session expired or invalid. Please sign in again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if challenge.attempts >= 5:
            return Response(
                {'detail': 'Too many invalid 2FA attempts. Please sign in again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = challenge.user
        tfa = TwoFactorSetting.objects.filter(user=user, is_enabled=True).first()
        if not tfa:
            return Response(
                {'detail': '2FA is no longer active for this account. Please sign in again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cleaned_code = code.replace(' ', '')
        verified = False
        used_backup = False

        if challenge.method == 'totp':
            verified = verify_totp_code(tfa.totp_secret, cleaned_code)
        else:
            verified = bool(challenge.code_hash and check_password(cleaned_code, challenge.code_hash))

        if not verified and _consume_backup_code(tfa, code):
            verified = True
            used_backup = True

        if not verified:
            challenge.attempts += 1
            challenge.save(update_fields=['attempts'])
            return Response(
                {'detail': 'Invalid 2FA verification code.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        challenge.used_at = now
        challenge.save(update_fields=['used_at'])
        tfa.last_verified_at = now
        tfa.save(update_fields=['last_verified_at', 'updated_at'])

        refresh = RefreshToken.for_user(user)
        access, refresh_value = _create_tracked_session(user, request, refresh)
        client_ip = get_client_ip(request)

        log_audit_event(
            action='USER_LOGIN_SUCCESS',
            module='authentication',
            user=user,
            request=request,
            object_type='User',
            object_id=str(user.id),
            new_values={
                'auth_method': 'JWT_2FA_BACKUP' if used_backup else f'JWT_2FA_{challenge.method.upper()}',
                'email': user.email,
            },
            ip_address=client_ip,
        )
        try:
            from apps.students.notifications__services import send_notification
            send_notification(
                user,
                title='New Sign-In Verified (2FA)',
                message=f"Your account passed 2FA verification and signed in from IP {client_ip or 'unknown'}.",
                notification_type='security',
                reference_type='session',
                reference_id=user.id,
            )
        except Exception:
            pass

        response = Response(
            {'used_backup_code': used_backup},
            status=status.HTTP_200_OK,
        )
        return _set_auth_cookies(response, access, refresh_value)


class TwoFactorResendLoginOTPView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = 'password_reset'
    """
    Resends a fresh 6-digit email OTP for an active email 2FA login challenge.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        challenge_token = (request.data.get('challenge_token') or '').strip()
        if not challenge_token:
            return Response({'detail': 'Challenge token is required.'}, status=status.HTTP_400_BAD_REQUEST)

        now = timezone.now()
        challenge = (
            TwoFactorChallenge.objects.select_related('user')
            .filter(
                challenge_token=challenge_token,
                purpose='login',
                method='email',
                used_at__isnull=True,
                expires_at__gt=now,
            )
            .first()
        )
        if not challenge:
            return Response(
                {'detail': '2FA login session expired. Please sign in again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        otp = f"{secrets.randbelow(1_000_000):06d}"
        challenge.code_hash = make_password(otp)
        challenge.attempts = 0
        challenge.expires_at = now + timedelta(minutes=10)
        challenge.save(update_fields=['code_hash', 'attempts', 'expires_at'])

        try:
            send_two_factor_otp_email(user=challenge.user, otp=otp, expiry_minutes=10, purpose='login')
        except Exception:
            return Response(
                {'detail': 'Failed to resend 2FA verification email.'},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        delivery_mode = 'console' if 'console' in settings.EMAIL_BACKEND.lower() else 'email'
        return Response(
            {
                'message': f'A new 6-digit code was sent to {_mask_email(challenge.user.email)}.',
                'delivery': delivery_mode,
                'expires_in_minutes': 10,
            },
            status=status.HTTP_200_OK,
        )
