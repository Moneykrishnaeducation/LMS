"""
Email utilities for authentication workflows (password reset OTPs, verification, etc.).
"""

from __future__ import annotations

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from config.email_metrics import record_email_failed, record_email_sent


def send_password_reset_otp_email(*, user, otp: str, expiry_minutes: int = 10) -> None:
    """
    Send a 6-digit password reset OTP email with both plain-text and styled HTML parts.
    Raises on SMTP/backend failure so callers can invalidate the token and report delivery failure.
    """
    display_name = user.get_full_name() or user.username or user.email
    frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')
    login_url = f'{frontend_url}/login'
    subject = 'Password Reset OTP - LMS Portal'

    text_body = (
        f"Hello {display_name},\n\n"
        f"Your one-time password (OTP) to reset your LMS account password is: {otp}\n\n"
        f"This OTP is valid for {expiry_minutes} minutes. "
        f"If you did not request a password reset, please ignore this email.\n"
    )

    html_body = render_to_string(
        'emails/password_reset_otp.html',
        {
            'display_name': display_name,
            'user_email': user.email,
            'otp': otp,
            'expiry_minutes': expiry_minutes,
            'login_url': login_url,
        },
    )

    message = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    message.attach_alternative(html_body, 'text/html')
    try:
        message.send(fail_silently=False)
    except Exception as exc:
        record_email_failed(to=user.email, subject=subject, error=str(exc))
        raise
    record_email_sent(to=user.email, subject=subject)


def send_two_factor_otp_email(*, user, otp: str, expiry_minutes: int = 10, purpose: str = 'login') -> None:
    """
    Send a 6-digit Two-Factor Authentication verification email.
    """
    display_name = user.get_full_name() or user.username or user.email
    subject = 'Two-Factor Verification Code - LMS Portal'

    action_text = (
        'finish enabling Two-Factor Authentication on your LMS account'
        if purpose == 'setup'
        else 'complete signing in to your LMS account'
    )
    text_body = (
        f"Hello {display_name},\n\n"
        f"Use this 6-digit verification code to {action_text}: {otp}\n\n"
        f"This code is valid for {expiry_minutes} minutes.\n"
    )

    html_body = render_to_string(
        'emails/two_factor_otp.html',
        {
            'display_name': display_name,
            'user_email': user.email,
            'otp': otp,
            'expiry_minutes': expiry_minutes,
            'purpose': purpose,
        },
    )

    message = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    message.attach_alternative(html_body, 'text/html')
    try:
        message.send(fail_silently=False)
    except Exception as exc:
        record_email_failed(to=user.email, subject=subject, error=str(exc))
        raise
    record_email_sent(to=user.email, subject=subject)
