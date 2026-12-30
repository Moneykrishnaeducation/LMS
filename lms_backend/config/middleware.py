"""Middleware to record user-based API call audit logs."""

import json
import time

from django.conf import settings
from django.utils.deprecation import MiddlewareMixin

SENSITIVE_KEYS = {
    "password", "password_confirm", "new_password", "old_password",
    "token", "access", "refresh", "secret", "client_secret", "api_key",
    "private_key", "otp", "code", "authorization", "cookie", "csrf",
    "setup_token", "reset_token", "signature",
}
TRACKED_PREFIXES = ("/api/", "/auth/", "/accounts/", "/staff/", "/student/")
SKIP_PATHS = ("/api/admin/audit-logs/", "/health/", "/auth/csrf/", "/api/auth/csrf/")


def _sanitize(obj):
    if isinstance(obj, dict):
        return {k: ("***" if str(k).lower() in SENSITIVE_KEYS else _sanitize(v)) for k, v in list(obj.items())[:25]}
    if isinstance(obj, list):
        return [_sanitize(item) for item in obj[:20]]
    if isinstance(obj, str) and len(obj) > 300:
        return obj[:300] + "..."
    return obj


def _derive_module(path):
    parts = [p for p in path.strip("/").split("/") if p]
    if not parts:
        return "api"
    if parts[0] == "api" and len(parts) >= 3 and parts[1] in ("admin", "staff", "student", "v1"):
        return parts[2].replace("-", "_")
    if parts[0] == "api" and len(parts) >= 2:
        return parts[1].replace("-", "_")
    return parts[0].replace("-", "_")


def _derive_action(method, path):
    lower = path.lower()
    if "login" in lower:
        return "LOGIN"
    if "logout" in lower:
        return "LOGOUT"
    if "register" in lower:
        return "REGISTER"
    if "upload" in lower:
        return "UPLOAD"
    if "approve" in lower:
        return "APPROVE"
    if "reject" in lower:
        return "REJECT"
    return {
        "GET": "VIEW",
        "POST": "CREATE",
        "PUT": "UPDATE",
        "PATCH": "UPDATE",
        "DELETE": "DELETE",
    }.get(method.upper(), method.upper())


def _resolve_user(request):
    user = getattr(request, "user", None)
    if user and getattr(user, "is_authenticated", False):
        return user
    try:
        from config.auth_views import CookieJWTAuthentication

        res = CookieJWTAuthentication().authenticate(request)
        if res:
            return res[0]
    except Exception:
        pass
    return None


def _get_client_ip(request):
    remote_addr = request.META.get("REMOTE_ADDR")
    trusted_proxies = getattr(settings, "TRUSTED_PROXIES", []) or []
    if trusted_proxies and remote_addr in trusted_proxies:
        xff = request.META.get("HTTP_X_FORWARDED_FOR")
        if xff:
            return xff.split(",")[0].strip()
    return remote_addr


class UserApiAuditMiddleware(MiddlewareMixin):
    """Logs all API/auth requests with user identity, module, action, status, and duration."""

    def process_request(self, request):
        request._audit_start = time.monotonic()
        request._audit_body = {}
        path = request.path or ""
        if not path.startswith(TRACKED_PREFIXES) or any(path.startswith(s) for s in SKIP_PATHS):
            return None
        if request.method in ("POST", "PUT", "PATCH"):
            ctype = (request.META.get("CONTENT_TYPE") or "").lower()
            if "application/json" in ctype:
                try:
                    raw = request.body.decode("utf-8")
                    if raw:
                        request._audit_body = _sanitize(json.loads(raw))
                except Exception:
                    request._audit_body = {}
            elif "multipart/form-data" in ctype:
                request._audit_body = {"multipart": True}

    def process_exception(self, request, exception):
        request._audit_exception = {
            "type": type(exception).__name__,
        }
        return None

    def process_response(self, request, response):
        path = request.path or ""
        if not path.startswith(TRACKED_PREFIXES) or any(path.startswith(s) for s in SKIP_PATHS):
            return response
        if "text/html" in (response.get("Content-Type") or "").lower():
            return response

        try:
            from admin.models import AuditLog

            start = getattr(request, "_audit_start", None)
            duration_ms = int((time.monotonic() - start) * 1000) if start else 0
            user = _resolve_user(request)
            user_email = getattr(user, "email", "") if user else ""
            user_name = (
                ((user.get_full_name() or "").strip() or user.username or user_email)
                if user
                else "Anonymous"
            )
            user_role = (getattr(user, "role", "") or ("admin" if getattr(user, "is_superuser", False) else "")) if user else "anonymous"
            method = (request.method or "GET").upper()
            status_code = getattr(response, "status_code", 200) or 200
            exc_info = getattr(request, "_audit_exception", None)
            action = _derive_action(method, path)
            if exc_info or status_code >= 500:
                action = "ERROR"
            elif status_code >= 400:
                action = "FAILED"
            module = _derive_module(path)

            payload = dict(getattr(request, "_audit_body", {}) or {})
            if request.GET:
                payload["query"] = _sanitize(dict(request.GET))
            if exc_info:
                payload["error"] = exc_info
            elif status_code >= 400:
                err_body = getattr(response, "data", None)
                if err_body is not None:
                    payload["error"] = _sanitize(err_body)
                else:
                    try:
                        raw_err = response.content.decode("utf-8", errors="replace")[:1000]
                        if raw_err:
                            payload["error"] = raw_err
                    except Exception:
                        pass

            AuditLog.objects.create(
                user=user if (user and getattr(user, "is_authenticated", False)) else None,
                user_email=user_email,
                user_name=user_name[:180],
                user_role=user_role[:32],
                action=action,
                module=module[:64],
                method=method[:12],
                path=path[:500],
                status_code=status_code,
                duration_ms=max(0, duration_ms),
                ip_address=_get_client_ip(request),
                user_agent=(request.META.get("HTTP_USER_AGENT") or "")[:500],
                description=f"{method} {path} ({status_code})",
                payload=payload,
            )
        except Exception:
            pass

        return response
