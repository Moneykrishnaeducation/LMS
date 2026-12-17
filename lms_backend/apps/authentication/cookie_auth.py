from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

from django.conf import settings


class CookieJWTAuthentication(JWTAuthentication):
    """Authenticate with the backend-issued HttpOnly access cookie and enforce CSRF."""

    def authenticate(self, request):
        raw_token = request.COOKIES.get(settings.AUTH_COOKIE_ACCESS_NAME)
        if not raw_token:
            return None
        try:
            validated_token = self.get_validated_token(raw_token)
            user = self.get_user(validated_token)
        except (InvalidToken, TokenError) as exc:
            raise AuthenticationFailed('Authentication session is invalid or expired.') from exc
        if request.method not in ('GET', 'HEAD', 'OPTIONS', 'TRACE'):
            SessionAuthentication().enforce_csrf(request)
        return user, validated_token
