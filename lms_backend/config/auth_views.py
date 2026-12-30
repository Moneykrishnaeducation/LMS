"""Cookie-based authentication and current-user endpoints for the LMS SPA."""

import os
import re
import secrets
import string
import uuid
from urllib.parse import urlsplit

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.files.storage import default_storage
from django.db.models import Q
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import permissions, status
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()


def resolve_user_role(user) -> str:
    """Return normalized primary role: admin, staff, or student."""
    explicit = (getattr(user, "role", "") or "").strip().lower()
    if getattr(user, "is_superuser", False) or explicit == "admin":
        return "admin"
    if explicit == "staff" or getattr(user, "is_staff", False):
        return "staff"
    return "student"


def _normalize_media_url(raw_url: str) -> str:
    """Return relative /media/... path for local uploads instead of hardcoded localhost origin."""
    value = (raw_url or "").strip()
    if not value:
        return ""
    if value.startswith("/"):
        return value
    parsed = urlsplit(value)
    if parsed.path.startswith("/media/") and parsed.hostname in {"localhost", "127.0.0.1"}:
        return f"{parsed.path}{'?' + parsed.query if parsed.query else ''}"
    return value


def serialize_user_payload(user) -> dict:
    role = resolve_user_role(user)
    normalized_avatar = _normalize_media_url(getattr(user, "avatar_url", "") or "")
    creator = getattr(user, "created_by", None)
    creator_name = (
        ((creator.get_full_name() or "").strip() or creator.username or creator.email)
        if creator
        else ""
    )
    return {
        "id": user.id,
        "email": user.email,
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": user.get_full_name() or user.username,
        "phone": getattr(user, "phone_number", "") or "",
        "profile_image": normalized_avatar or None,
        "is_active": bool(user.is_active),
        "is_verified": bool(getattr(user, "is_email_verified", False)),
        "is_staff": bool(user.is_staff),
        "is_superuser": bool(user.is_superuser),
        "role": role,
        "roles": [role.upper()],
        "created_by": user.created_by_id,
        "created_by_name": creator_name,
        "created_by_email": creator.email if creator else "",
        "created_at": user.date_joined.isoformat() if getattr(user, "date_joined", None) else None,
    }


def _set_auth_cookies(response, access_token: str, refresh_token: str | None = None, role: str | None = None):
    access_max_age = int(settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"].total_seconds())
    refresh_max_age = int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds())
    common = {
        "secure": settings.AUTH_COOKIE_SECURE,
        "samesite": settings.AUTH_COOKIE_SAMESITE,
        "path": settings.AUTH_COOKIE_PATH,
        "domain": settings.AUTH_COOKIE_DOMAIN,
    }
    response.set_cookie(settings.AUTH_COOKIE_ACCESS_NAME, access_token, httponly=True, max_age=access_max_age, **common)
    if refresh_token:
        response.set_cookie(settings.AUTH_COOKIE_REFRESH_NAME, refresh_token, httponly=True, max_age=refresh_max_age, **common)
    if role:
        response.set_cookie(settings.AUTH_COOKIE_ROLE_NAME, role, httponly=False, max_age=refresh_max_age, **common)
    return response


def _clear_auth_cookies(response):
    common = {
        "path": settings.AUTH_COOKIE_PATH,
        "domain": settings.AUTH_COOKIE_DOMAIN,
        "samesite": settings.AUTH_COOKIE_SAMESITE,
    }
    response.delete_cookie(settings.AUTH_COOKIE_ACCESS_NAME, **common)
    response.delete_cookie(settings.AUTH_COOKIE_REFRESH_NAME, **common)
    response.delete_cookie(settings.AUTH_COOKIE_ROLE_NAME, **common)
    return response


@api_view(["GET"])
@authentication_classes([])
@permission_classes([permissions.AllowAny])
@ensure_csrf_cookie
def csrf_cookie_view(request):
    """Issue CSRF cookie for SPA state-changing requests."""
    return Response({"csrfToken": get_token(request)}, status=status.HTTP_200_OK)


class CookieLoginView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        SessionAuthentication().enforce_csrf(request)
        identifier = (request.data.get("email") or request.data.get("username") or "").strip()
        password = request.data.get("password") or ""

        if not identifier or not password:
            return Response(
                {"detail": "Email/username and password are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(
            Q(email__iexact=identifier) | Q(username__iexact=identifier)
        ).first()
        if not user or not user.check_password(password):
            return Response(
                {"detail": "Invalid credentials."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        if not user.is_active:
            return Response(
                {"detail": "User account is disabled."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        refresh = RefreshToken.for_user(user)
        access = str(refresh.access_token)
        role = resolve_user_role(user)
        get_token(request)
        response = Response({"user": serialize_user_payload(user)}, status=status.HTTP_200_OK)
        return _set_auth_cookies(response, access, str(refresh), role=role)


class CookieRefreshView(APIView):
    """Rotate the HttpOnly refresh cookie and issue a fresh access cookie."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    @staticmethod
    def _no_store(response):
        # Authentication responses must never be cached by browsers or proxies.
        response["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response["Pragma"] = "no-cache"
        response["Vary"] = "Cookie"
        return response

    def post(self, request):
        SessionAuthentication().enforce_csrf(request)
        refresh_token = request.COOKIES.get(settings.AUTH_COOKIE_REFRESH_NAME)
        if not refresh_token:
            response = Response(
                {"detail": "Refresh cookie is missing."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            return self._no_store(_clear_auth_cookies(response))

        serializer = TokenRefreshSerializer(data={"refresh": refresh_token})
        try:
            serializer.is_valid(raise_exception=True)
        except (TokenError, InvalidToken, DRFValidationError):
            response = Response(
                {"detail": "Refresh token is invalid or expired."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            return self._no_store(_clear_auth_cookies(response))

        tokens = serializer.validated_data
        access = tokens.get("access")
        rotated_refresh = tokens.get("refresh") or refresh_token
        if not access:
            response = Response(
                {"detail": "Refresh token did not produce an access token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            return self._no_store(_clear_auth_cookies(response))

        response = Response(
            {"message": "Session refreshed."},
            status=status.HTTP_200_OK,
        )
        response = _set_auth_cookies(response, access, rotated_refresh)
        return self._no_store(response)


class CookieLogoutView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        SessionAuthentication().enforce_csrf(request)
        refresh_token = request.COOKIES.get(settings.AUTH_COOKIE_REFRESH_NAME)
        if refresh_token:
            try:
                RefreshToken(refresh_token).blacklist()
            except TokenError:
                pass
        response = Response({"message": "Logged out successfully."}, status=status.HTTP_200_OK)
        return _clear_auth_cookies(response)


class CurrentUserMeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(serialize_user_payload(request.user), status=status.HTTP_200_OK)

    def patch(self, request):
        user = request.user
        for field in ("first_name", "last_name", "phone_number"):
            if field in request.data:
                setattr(user, field, request.data[field])
        if "phone" in request.data:
            user.phone_number = request.data["phone"] or ""
        user.save()
        return Response(serialize_user_payload(user), status=status.HTTP_200_OK)


class CurrentUserAvatarView(APIView):
    """Upload or remove the authenticated user's profile photo."""

    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
    MAX_AVATAR_BYTES = 5 * 1024 * 1024

    def post(self, request):
        file_obj = (
            request.FILES.get("profile_image")
            or request.FILES.get("avatar")
            or request.FILES.get("file")
        )
        if not file_obj:
            return Response(
                {"detail": "Please provide an image file under 'profile_image'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ext = os.path.splitext(file_obj.name or "")[1].lower()
        content_type = (getattr(file_obj, "content_type", "") or "").lower()
        if ext not in self.ALLOWED_EXTENSIONS or (content_type and not content_type.startswith("image/")):
            return Response(
                {"detail": "Unsupported image format. Allowed: JPG, JPEG, PNG, WEBP, GIF."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if file_obj.size and file_obj.size > self.MAX_AVATAR_BYTES:
            return Response(
                {"detail": "Image size exceeds the 5 MB limit."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        relative_path = f"avatars/user_{request.user.id}_{uuid.uuid4().hex[:10]}{ext}"
        saved_path = default_storage.save(relative_path, file_obj)
        avatar_url = _normalize_media_url(default_storage.url(saved_path))

        request.user.avatar_url = avatar_url
        request.user.save(update_fields=["avatar_url"])

        return Response(
            {"profile_image": avatar_url, "user": serialize_user_payload(request.user)},
            status=status.HTTP_200_OK,
        )

    def delete(self, request):
        request.user.avatar_url = ""
        request.user.save(update_fields=["avatar_url"])
        return Response(
            {"profile_image": None, "user": serialize_user_payload(request.user)},
            status=status.HTTP_200_OK,
        )


def _generate_temp_password(length: int = 12) -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
    chars = [
        secrets.choice(string.ascii_uppercase),
        secrets.choice(string.ascii_lowercase),
        secrets.choice(string.digits),
        secrets.choice("!@#$%^&*"),
    ]
    chars.extend(secrets.choice(alphabet) for _ in range(max(length, 10) - len(chars)))
    secrets.SystemRandom().shuffle(chars)
    return "".join(chars)


class AccountRegisterView(APIView):
    """Staff/Admin-only account provisioning endpoint."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        actor_role = resolve_user_role(request.user)
        if actor_role not in ("admin", "staff"):
            return Response(
                {"detail": "Only administrators or staff can create accounts."},
                status=status.HTTP_403_FORBIDDEN,
            )

        email = (request.data.get("email") or "").strip().lower()
        first_name = (request.data.get("first_name") or "").strip()
        last_name = (request.data.get("last_name") or "").strip()
        raw_username = (request.data.get("username") or "").strip()
        phone = (request.data.get("phone") or request.data.get("phone_number") or "").strip()
        password = request.data.get("password") or ""
        password_confirm = request.data.get("password_confirm") or ""
        requested_role = (request.data.get("role") or "student").strip().lower()
        if requested_role in ("learner", "client"):
            requested_role = "student"
        elif requested_role in ("instructor", "support_staff", "manager"):
            requested_role = "staff"
        elif requested_role in ("administrator", "super_admin"):
            requested_role = "admin"

        if requested_role not in ("admin", "staff", "student"):
            return Response({"role": ["Unsupported role."]}, status=status.HTTP_400_BAD_REQUEST)
        if requested_role != "student" and actor_role != "admin":
            return Response(
                {"role": ["Only an administrator can create staff or administrator accounts."]},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not email:
            return Response({"email": ["Email address is required."]}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email__iexact=email).exists():
            return Response({"email": ["A user with this email already exists."]}, status=status.HTTP_400_BAD_REQUEST)

        if password:
            if password_confirm and password != password_confirm:
                return Response({"password": ["Passwords do not match."]}, status=status.HTTP_400_BAD_REQUEST)
            try:
                validate_password(password)
            except DjangoValidationError as exc:
                return Response({"password": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
        else:
            password = _generate_temp_password()

        base_username = re.sub(r"[^a-zA-Z0-9_.-]", "", raw_username or email.split("@")[0]) or "user"
        username = base_username
        suffix = 1
        while User.objects.filter(username__iexact=username).exists():
            username = f"{base_username}{suffix}"
            suffix += 1

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            phone_number=phone,
            role=requested_role,
            is_staff=requested_role in ("admin", "staff"),
            is_superuser=requested_role == "admin",
            created_by=request.user,
        )
        return Response(
            {
                "message": "User created successfully",
                "user": serialize_user_payload(user),
                "email_sent": False,
                "email_error": None,
            },
            status=status.HTTP_201_CREATED,
        )
