"""
Email notifications for scheduled Zoom / live class meetings.
"""

from __future__ import annotations

import logging
import threading
from zoneinfo import ZoneInfo

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import EmailMultiAlternatives, get_connection
from django.template.loader import render_to_string
from config.email_metrics import record_email_failed, record_email_sent

logger = logging.getLogger(__name__)
User = get_user_model()

NON_STUDENT_ROLE_CODES = (
    'ADMIN',
    'SUPER_ADMIN',
    'STAFF',
    'SUPPORT_STAFF',
    'INSTRUCTOR',
    'MANAGER',
    'CONTENT_MANAGER',
)

PROVIDER_LABELS = {
    'zoom': 'Zoom Meeting',
    'google_meet': 'Google Meet',
    'teams': 'Microsoft Teams',
    'builtin': 'LMS Live Room',
}


def get_live_class_student_recipients():
    """Return active student/client accounts that have a valid email address."""
    return list(
        User.objects.filter(is_active=True, is_staff=False, is_superuser=False)
        .exclude(user_roles__role__code__in=NON_STUDENT_ROLE_CODES)
        .exclude(email__isnull=True)
        .exclude(email='')
        .distinct()
        .order_by('id')
    )


def _format_scheduled_time(live_class) -> str:
    tz_name = live_class.timezone or 'Asia/Kolkata'
    dt = live_class.scheduled_start
    if dt is None:
        return 'Scheduled'
    try:
        local_dt = dt.astimezone(ZoneInfo(tz_name))
        return f"{local_dt.strftime('%b %d, %Y at %I:%M %p')} ({tz_name})"
    except Exception:
        return dt.strftime('%b %d, %Y at %H:%M UTC')


def _send_prepared_messages(messages, live_class_id: int) -> tuple[int, int, str | None]:
    sent_count = 0
    failed_count = 0
    error_message = None
    total = len(messages)

    connection = None
    try:
        connection = get_connection(fail_silently=False)
        connection.open()
        for msg in messages:
            try:
                msg.connection = connection
                sent = msg.send(fail_silently=False)
                if sent:
                    sent_count += 1
                    record_email_sent(to=msg.to, subject=msg.subject)
                else:
                    failed_count += 1
                    record_email_failed(to=msg.to, subject=msg.subject, error='SMTP send returned 0')
            except Exception as exc:
                failed_count += 1
                record_email_failed(to=msg.to, subject=msg.subject, error=str(exc))
                if error_message is None:
                    error_message = str(exc)
    except Exception as exc:
        remaining = total - sent_count - failed_count
        failed_count = total - sent_count
        error_message = str(exc)
        if remaining > 0:
            record_email_failed(
                to=[r for msg in messages for r in msg.to],
                subject=messages[0].subject if messages else f'LiveClass #{live_class_id}',
                error=str(exc),
                count=remaining,
            )
        logger.warning('Failed to send live class meeting emails for LiveClass #%s: %s', live_class_id, exc)
    finally:
        if connection is not None:
            try:
                connection.close()
            except Exception:
                pass

    return sent_count, failed_count, error_message


def send_live_class_meeting_emails(live_class, *, background: bool | None = None) -> dict:
    """
    Send the live class / Zoom join link to all active student/client users.

    Never exposes host-only `start_url` and never raises on SMTP transport errors.
    When `background` is True (or auto-detected for SMTP backends), SMTP delivery
    runs in a daemon thread so the HTTP response is never blocked by mail server latency.
    """
    join_url = (getattr(live_class, 'meeting_url', None) or '').strip()
    if not join_url:
        return {
            'sent_count': 0,
            'failed_count': 0,
            'total_recipients': 0,
            'queued': False,
            'error': 'Meeting join link is not available.',
        }

    recipients = get_live_class_student_recipients()
    total = len(recipients)
    if total == 0:
        return {
            'sent_count': 0,
            'failed_count': 0,
            'total_recipients': 0,
            'queued': False,
            'error': None,
        }

    course_title = live_class.course.title if getattr(live_class, 'course', None) else 'LMS Live Session'
    instructor = getattr(live_class, 'instructor', None)
    host_name = (
        (instructor.get_full_name() or instructor.username or instructor.email)
        if instructor
        else 'Course Instructor'
    )
    provider_label = PROVIDER_LABELS.get(
        str(getattr(live_class, 'meeting_provider', 'zoom') or 'zoom').lower(),
        'Live Session',
    )
    schedule_str = _format_scheduled_time(live_class)
    duration = live_class.duration_minutes or 60
    zoom_id = (getattr(live_class, 'zoom_meeting_id', None) or '').strip()
    passcode = (getattr(live_class, 'meeting_password', None) or '').strip()
    description = (getattr(live_class, 'description', None) or '').strip()
    portal_url = f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')}/student/live-classes"
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@lmsplatform.com')
    subject = f"{provider_label} Invitation: {live_class.title} ({course_title})"

    messages = []
    for student in recipients:
        student_name = student.get_full_name() or student.username or student.email

        zoom_id_txt = f"Meeting ID   : {zoom_id}\n" if zoom_id else ''
        passcode_txt = f"Passcode     : {passcode}\n" if passcode else ''
        desc_txt = f"\nAgenda / Notes:\n{description}\n" if description else ''

        text_body = (
            f"Hello {student_name},\n\n"
            f"A new {provider_label} has been scheduled on LMS Portal.\n\n"
            f"Session      : {live_class.title}\n"
            f"Course       : {course_title}\n"
            f"Instructor   : {host_name}\n"
            f"Date & Time  : {schedule_str}\n"
            f"Duration     : {duration} minutes\n"
            f"Join Link    : {join_url}\n"
            f"{zoom_id_txt}"
            f"{passcode_txt}"
            f"{desc_txt}\n"
            f"You can also view and join this session from your LMS Live Classes page:\n"
            f"{portal_url}\n"
        )

        html_body = render_to_string(
            'emails/live_class_invitation.html',
            {
                'student_name': student_name,
                'student_email': student.email,
                'session_title': live_class.title,
                'course_title': course_title,
                'host_name': host_name,
                'provider_label': provider_label,
                'schedule_str': schedule_str,
                'duration': duration,
                'zoom_id': zoom_id,
                'passcode': passcode,
                'description': description,
                'join_url': join_url,
                'portal_url': portal_url,
            },
        )

        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=from_email,
            to=[student.email],
        )
        msg.attach_alternative(html_body, 'text/html')
        messages.append(msg)

    if background is None:
        backend_path = str(getattr(settings, 'EMAIL_BACKEND', '')).lower()
        background = 'smtp' in backend_path

    if background:
        live_class_id = live_class.id
        thread = threading.Thread(
            target=_send_prepared_messages,
            args=(messages, live_class_id),
            name=f'live-class-mail-{live_class_id}',
            daemon=True,
        )
        thread.start()
        return {
            'sent_count': total,
            'failed_count': 0,
            'total_recipients': total,
            'queued': True,
            'error': None,
        }

    sent_count, failed_count, error_message = _send_prepared_messages(messages, live_class.id)
    return {
        'sent_count': sent_count,
        'failed_count': failed_count,
        'total_recipients': total,
        'queued': False,
        'error': error_message,
    }
