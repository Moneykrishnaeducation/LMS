from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

from django.conf import settings
from django.utils import timezone

from .models import UserSession


class CookieJWTAuthentication(JWTAuthentication):
    """Authenticate with the backend-issued HttpOnly access cookie and enforce CSRF."""

    def authenticate(self, request):
        raw_token = request.COOKIES.get(settings.AUTH_COOKIE_ACCESS_NAME)
        if not raw_token:
            return None
        try:
            validated_token = self.get_validated_token(raw_token)
            user = self.get_user(validated_token)
            session_id = validated_token.payload.get("session_id")
            if session_id and not UserSession.objects.filter(
                pk=session_id,
                user=user,
                revoked_at__isnull=True,
                expires_at__gt=timezone.now(),
            ).exists():
                raise AuthenticationFailed("This login session has been revoked or expired.")
        except (InvalidToken, TokenError) as exc:
            raise AuthenticationFailed('Authentication session is invalid or expired.') from exc
        if request.method not in ('GET', 'HEAD', 'OPTIONS', 'TRACE'):
            SessionAuthentication().enforce_csrf(request)
        return user, validated_token
