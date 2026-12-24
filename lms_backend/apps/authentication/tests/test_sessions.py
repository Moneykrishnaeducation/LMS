from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.test import TestCase
from django.utils import timezone
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.test import APIRequestFactory
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import User
from apps.authentication.cookie_auth import CookieJWTAuthentication
from apps.authentication.models import UserSession
from apps.authentication.serializers.authentication import UserSessionSerializer


class UserSessionSecurityTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="session-user@example.test",
            username="session-user",
            password="StrongPass123!",
            first_name="Session",
            last_name="User",
        )

    def test_session_serializer_never_exposes_refresh_token_hash(self):
        session = UserSession.objects.create(
            user=self.user,
            session_token_hash="private-hash-value",
            expires_at=timezone.now() + timedelta(days=7),
        )
        payload = UserSessionSerializer(session).data
        self.assertNotIn("session_token_hash", payload)
        self.assertEqual(payload["user_email"], self.user.email)
        self.assertTrue(payload["is_active"])

    def test_revoked_session_invalidates_its_access_cookie(self):
        refresh = RefreshToken.for_user(self.user)
        session = UserSession.objects.create(
            user=self.user,
            session_token_hash="",
            expires_at=timezone.now() + timedelta(days=7),
        )
        refresh["session_id"] = session.pk
        refresh_value = str(refresh)
        session.session_token_hash = make_password(refresh_value)
        session.save(update_fields=["session_token_hash"])
        access_value = str(refresh.access_token)

        request = APIRequestFactory().get("/")
        request.COOKIES[settings.AUTH_COOKIE_ACCESS_NAME] = access_value
        authenticator = CookieJWTAuthentication()
        authenticated_user, _ = authenticator.authenticate(request)
        self.assertEqual(authenticated_user.pk, self.user.pk)

        session.revoked_at = timezone.now()
        session.save(update_fields=["revoked_at"])
        with self.assertRaises(AuthenticationFailed):
            authenticator.authenticate(request)
