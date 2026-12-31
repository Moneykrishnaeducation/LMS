"""Zoom Server-to-Server OAuth, meeting lifecycle, and webhook integration."""

import base64
import hashlib
import hmac
import json
import logging
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings
from django.db import OperationalError, ProgrammingError
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from admin.models import LiveSession, LiveSessionAttendance, LiveSessionRegistration, User, ZoomLiveParticipant

logger = logging.getLogger(__name__)


def is_zoom_configured():
    return bool(
        getattr(settings, "ZOOM_ACCOUNT_ID", "")
        and getattr(settings, "ZOOM_CLIENT_ID", "")
        and getattr(settings, "ZOOM_CLIENT_SECRET", "")
    )


def get_zoom_access_token():
    if not is_zoom_configured():
        raise ValueError("Zoom Server-to-Server OAuth credentials are not configured.")

    creds = f"{settings.ZOOM_CLIENT_ID}:{settings.ZOOM_CLIENT_SECRET}".encode("utf-8")
    auth_header = base64.b64encode(creds).decode("ascii")
    query = urllib.parse.urlencode(
        {"grant_type": "account_credentials", "account_id": settings.ZOOM_ACCOUNT_ID}
    )
    url = f"{settings.ZOOM_OAUTH_TOKEN_URL}?{query}"
    req = urllib.request.Request(
        url,
        data=b"",
        method="POST",
        headers={"Authorization": f"Basic {auth_header}"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        token = data.get("access_token")
        if not token:
            raise ValueError("Zoom OAuth response did not include an access_token.")
        return token


def _zoom_api_request(method, path, payload=None):
    token = get_zoom_access_token()
    base = settings.ZOOM_API_BASE_URL.rstrip("/")
    url = f"{base}/{path.lstrip('/')}"
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }
    req = urllib.request.Request(url, data=body, method=method, headers=headers)
    with urllib.request.urlopen(req, timeout=15) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw else {}


def create_zoom_meeting_for_session(session):
    host_user = getattr(settings, "ZOOM_HOST_USER_ID", "me") or "me"
    duration_minutes = 60
    if session.starts_at and session.ends_at:
        diff = int((session.ends_at - session.starts_at).total_seconds() // 60)
        if diff > 0:
            duration_minutes = diff

    payload = {
        "topic": session.title,
        "type": 2,
        "start_time": session.starts_at.strftime("%Y-%m-%dT%H:%M:%SZ") if session.starts_at else None,
        "duration": duration_minutes,
        "timezone": session.timezone_name or getattr(settings, "ZOOM_DEFAULT_TIMEZONE", "Asia/Kolkata"),
        "agenda": (session.description or "")[:2000],
        "settings": {
            "host_video": True,
            "participant_video": True,
            "join_before_host": True,
            "waiting_room": False,
        },
    }
    result = _zoom_api_request("POST", f"/users/{urllib.parse.quote(host_user)}/meetings", payload)
    session.zoom_meeting_id = str(result.get("id") or "")
    session.join_url = result.get("join_url") or session.join_url
    session.start_url = result.get("start_url") or session.start_url
    session.save(update_fields=["zoom_meeting_id", "join_url", "start_url", "updated_at"])
    return result


def end_zoom_meeting(zoom_meeting_id):
    if not zoom_meeting_id or not is_zoom_configured():
        return False
    try:
        _zoom_api_request("PUT", f"/meetings/{zoom_meeting_id}/status", {"action": "end"})
        return True
    except Exception:
        return False


class ZoomLiveSessionActionMixin:
    """Adds Zoom status, start, end, and join actions to LiveSession viewsets."""

    @action(detail=False, methods=["get"], url_path="zoom-status")
    def zoom_status(self, request):
        return Response(
            {
                "configured": is_zoom_configured(),
                "webhook_configured": bool(getattr(settings, "ZOOM_WEBHOOK_SECRET_TOKEN", "")),
                "host_user_id": getattr(settings, "ZOOM_HOST_USER_ID", "me") or "me",
                "default_timezone": getattr(settings, "ZOOM_DEFAULT_TIMEZONE", "Asia/Kolkata"),
                "join_window_minutes_before": getattr(settings, "ZOOM_JOIN_WINDOW_MINUTES_BEFORE", 15),
            }
        )

    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        session = self.get_object()
        mark_live = bool(request.data.get("mark_live", True))
        if not session.zoom_meeting_id and is_zoom_configured():
            try:
                create_zoom_meeting_for_session(session)
            except Exception:
                pass
        if mark_live and session.status == LiveSession.Status.SCHEDULED:
            session.status = LiveSession.Status.LIVE
            session.save(update_fields=["status", "updated_at"])
        return Response(
            {
                "id": session.id,
                "zoom_meeting_id": session.zoom_meeting_id or None,
                "start_url": session.start_url or session.join_url or "",
                "join_url": session.join_url or "",
                "status": session.status,
            }
        )

    @action(detail=True, methods=["post"], url_path="end")
    def end(self, request, pk=None):
        session = self.get_object()
        zoom_ended = end_zoom_meeting(session.zoom_meeting_id)
        session.status = LiveSession.Status.COMPLETED
        session.save(update_fields=["status", "updated_at"])
        return Response(
            {
                "id": session.id,
                "status": session.status,
                "zoom_ended": zoom_ended,
                "zoom_message": "Zoom meeting ended." if zoom_ended else "Session marked completed.",
            }
        )

    @action(detail=True, methods=["post"], url_path="join")
    def join(self, request, pk=None):
        session = self.get_object()
        return Response(
            {
                "id": session.id,
                "zoom_meeting_id": session.zoom_meeting_id or None,
                "join_url": session.join_url or "",
                "status": session.status,
                "can_join": session.status in (LiveSession.Status.SCHEDULED, LiveSession.Status.LIVE),
            }
        )


class ZoomWebhookView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        event = request.data.get("event")
        payload = request.data.get("payload") or {}
        secret_str = getattr(settings, "ZOOM_WEBHOOK_SECRET_TOKEN", "") or ""

        if event == "endpoint.url_validation":
            plain_token = payload.get("plainToken", "")
            secret = secret_str.encode("utf-8")
            encrypted = hmac.new(secret, plain_token.encode("utf-8"), hashlib.sha256).hexdigest()
            return Response({"plainToken": plain_token, "encryptedToken": encrypted})

        if secret_str:
            ts = request.headers.get("x-zm-request-timestamp", "")
            sig = request.headers.get("x-zm-signature", "")
            raw_body = request.body.decode("utf-8", errors="replace")
            msg = f"v0:{ts}:{raw_body}".encode("utf-8")
            expected = "v0=" + hmac.new(secret_str.encode("utf-8"), msg, hashlib.sha256).hexdigest()
            if not sig or not hmac.compare_digest(sig, expected):
                return Response({"detail": "Invalid Zoom webhook signature."}, status=status.HTTP_401_UNAUTHORIZED)

        obj = payload.get("object") or {}
        meeting_id = str(obj.get("id") or "").strip()
        if not event:
            logger.warning("Zoom webhook received without an event name.")
            return Response({"received": False, "detail": "Missing event."}, status=status.HTTP_400_BAD_REQUEST)

        if meeting_id:
            session = LiveSession.objects.filter(zoom_meeting_id=meeting_id).first()
            if event == "meeting.started":
                LiveSession.objects.filter(pk=session.pk).update(
                    status=LiveSession.Status.LIVE, updated_at=timezone.now()
                ) if session else None
            elif event == "meeting.ended":
                if session:
                    now = timezone.now()
                    LiveSession.objects.filter(pk=session.pk).update(
                        status=LiveSession.Status.COMPLETED, updated_at=now
                    )
                    # Close any attendee sessions that did not send participant_left.
                    LiveSessionAttendance.objects.filter(
                        registration__session=session, left_at__isnull=True, joined_at__isnull=False
                    ).update(left_at=now, attendance_status="attended")
                    try:
                        ZoomLiveParticipant.objects.filter(session=session, is_present=True).update(
                            is_present=False, left_at=now
                        )
                    except (ProgrammingError, OperationalError):
                        pass

            elif session and event in ("meeting.participant_joined", "meeting.participant_left"):
                participant = obj.get("participant") or {}
                email = (participant.get("email") or participant.get("user_email") or "").strip().lower()
                # Prefer Zoom's per-attendance UUID so reconnects and guests are distinct.
                participant_id = (
                    participant.get("participant_uuid")
                    or participant.get("id")
                    or participant.get("user_id")
                    or email
                    or participant.get("name")
                    or participant.get("user_name")
                    or "unknown"
                )
                participant_key = str(participant_id)[:160]
                now = timezone.now()
                logger.info(
                    "Zoom participant event=%s meeting_id=%s participant_key=%s email_present=%s",
                    event, meeting_id, participant_key, bool(email),
                )
                try:
                    attendee, created = ZoomLiveParticipant.objects.get_or_create(
                        session=session,
                        participant_key=participant_key,
                        defaults={
                            "display_name": (participant.get("name") or participant.get("user_name") or "")[:255],
                            "email": email,
                            "is_host": bool(participant.get("role") == 1 or participant.get("is_host")),
                            "is_present": event == "meeting.participant_joined",
                            "joined_at": now,
                            "left_at": now if event == "meeting.participant_left" else None,
                        },
                    )
                    if not created:
                        attendee.display_name = (participant.get("name") or participant.get("user_name") or attendee.display_name)[:255]
                        attendee.email = email or attendee.email
                        if event == "meeting.participant_joined":
                            if not attendee.is_present:
                                attendee.joined_at = now
                            attendee.is_present = True
                            attendee.left_at = None
                        elif attendee.is_present:
                            attendee.is_present = False
                            attendee.left_at = now
                            attendee.duration_seconds += max(0, int((now - attendee.joined_at).total_seconds()))
                        attendee.save(update_fields=[
                            "display_name", "email", "is_present", "joined_at",
                            "left_at", "duration_seconds", "updated_at",
                        ])
                except (ProgrammingError, OperationalError):
                    pass

                # Keep the LMS student attendance ledger in sync when Zoom exposes
                # a matching account email; guests/hosts are still counted above.
                if email:
                    student = User.objects.filter(email__iexact=email, role=User.Role.STUDENT).first()
                    if student:
                        registration, _ = LiveSessionRegistration.objects.get_or_create(
                            session=session, student=student
                        )
                        attendance, _ = LiveSessionAttendance.objects.get_or_create(registration=registration)
                        if event == "meeting.participant_joined":
                            if attendance.joined_at is None or attendance.left_at is not None:
                                attendance.joined_at = now
                            attendance.left_at = None
                            attendance.attendance_status = "attending"
                        elif attendance.joined_at:
                            attendance.left_at = now
                            attendance.duration_seconds += max(0, int((now - attendance.joined_at).total_seconds()))
                            attendance.attendance_status = "attended"
                        attendance.save(update_fields=[
                            "joined_at", "left_at", "duration_seconds",
                            "attendance_status", "updated_at",
                        ])

        else:
            logger.warning("Zoom webhook event=%s did not include payload.object.id.", event)

        return Response({"received": True, "event": event, "meeting_id": meeting_id or None}, status=status.HTTP_200_OK)
