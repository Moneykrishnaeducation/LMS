"""
Email utilities for account provisioning and user credential notifications.
"""

from __future__ import annotations

import logging
import secrets
import string
from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from config.email_metrics import record_email_failed, record_email_sent

logger = logging.getLogger(__name__)

ROLE_LABELS = {
    'student': 'Student',
    'instructor': 'Instructor',
    'staff': 'Staff Member',
    'admin': 'Administrator',
}


def generate_temporary_password(length: int = 12) -> str:
    """Generate a random password meeting Django password validation rules."""
    length = max(length, 10)
    upper = string.ascii_uppercase
    lower = string.ascii_lowercase
    digits = string.digits
    symbols = '!@#$%^&*'
    all_chars = upper + lower + digits + symbols

    chars = [
        secrets.choice(upper),
        secrets.choice(lower),
        secrets.choice(digits),
        secrets.choice(symbols),
    ]
    chars.extend(secrets.choice(all_chars) for _ in range(length - len(chars)))
    secrets.SystemRandom().shuffle(chars)
    return ''.join(chars)


def send_account_credentials_email(
    *,
    user,
    password: str,
    role: str = 'student',
    course_title: str | None = None,
) -> tuple[bool, str | None]:
    """
    Send an account creation email containing the user's username, email, and password.

    Returns (email_sent, error_message). Never raises on SMTP transport failures so
    user provisioning in the database is not rolled back if the mail server is offline.
    """
    if not user or not getattr(user, 'email', None):
        return False, 'Recipient user does not have an email address.'

    display_name = user.get_full_name() or user.username or user.email
    role_label = ROLE_LABELS.get(str(role or 'student').lower(), str(role or 'Student').title())
    login_url = f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')}/login"
    subject = 'Welcome to LMS Portal - Your Account Credentials'

    course_line_txt = f"Enrolled Course : {course_title}\n" if course_title else ''
    text_body = (
        f"Hello {display_name},\n\n"
        f"Your LMS Portal account has been created.\n\n"
        f"Account Details:\n"
        f"Email           : {user.email}\n"
        f"Username        : {user.username}\n"
        f"Password        : {password}\n"
        f"{course_line_txt}"
        f"You can sign in using your email address and password above.\n"
        f"For your security, please change your password after logging in.\n"
    )

    html_body = render_to_string(
        'emails/account_credentials.html',
        {
            'display_name': display_name,
            'role_label': role_label,
            'user_email': user.email,
            'username': user.username,
            'password': password,
            'course_title': course_title,
            'login_url': login_url,
        },
    )

    try:
        message = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[user.email],
        )
        message.attach_alternative(html_body, 'text/html')
        message.send(fail_silently=False)
        record_email_sent(to=user.email, subject=subject)
        return True, None
    except Exception as exc:
        record_email_failed(to=user.email, subject=subject, error=str(exc))
        logger.warning('Failed to send account credentials email to %s: %s', user.email, exc)
        return False, str(exc)
