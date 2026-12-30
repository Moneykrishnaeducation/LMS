"""Public signup intake and controlled review/provisioning endpoints."""

import logging
import re
from html import escape

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import EmailMessage, EmailMultiAlternatives
from admin.models import EmailLog
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import mixins, permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.throttling import AnonRateThrottle
from rest_framework.authentication import SessionAuthentication
from rest_framework.response import Response
from rest_framework.views import APIView

from admin.models import SignupRequest, User
from admin.permissions.roles import IsAdminOrStaff, IsAdminRole

logger = logging.getLogger(__name__)


def _build_account_invitation_email(*, full_name, setup_url, is_resend=False):
    """Build the branded HTML and plain-text versions of the student invitation."""
    safe_name = escape(full_name or "Student")
    safe_url = escape(setup_url, quote=True)
    resend_note = (
        "If you did not request this email, you can safely ignore it."
        if not is_resend
        else "If your previous setup link expired, use this new link instead."
    )
    body_text = (
        f"Hello {full_name or 'Student'},\n\n"
        "Your Moneykrishna Education LMS access request has been approved. "
        "Set your password using the secure link below:\n\n"
        f"{setup_url}\n\n"
        "This link is single-use and expires automatically. "
        f"{resend_note}\n\n"
        "Moneykrishna Education Support"
    )
    body_html = f"""<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f2f6fb;font-family:Arial,Helvetica,sans-serif;color:#17233c;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f2f6fb;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#0b2f63;padding:26px 32px;text-align:left;">
          <div style="font-size:20px;line-height:26px;font-weight:700;color:#ffffff;">Moneykrishna <span style="color:#69c58b;">Education</span></div>
          <div style="margin-top:6px;font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#c7d8f0;">Learning Management System</div>
        </td></tr>
        <tr><td style="padding:34px 32px 12px;">
          <div style="display:inline-block;padding:7px 12px;border-radius:20px;background:#eaf7ef;color:#167344;font-size:12px;font-weight:700;">ACCOUNT APPROVED</div>
          <h1 style="margin:20px 0 12px;font-size:26px;line-height:34px;color:#102747;">Welcome aboard, {safe_name}!</h1>
          <p style="margin:0 0 16px;font-size:15px;line-height:25px;color:#52627a;">Your request to access Moneykrishna Education has been approved. You're one step away from getting started.</p>
          <p style="margin:0 0 24px;font-size:15px;line-height:25px;color:#52627a;">Create your password securely using the button below.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;"><tr><td align="center" bgcolor="#1769d2" style="border-radius:8px;">
            <a href="{safe_url}" target="_blank" style="display:inline-block;padding:14px 25px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;border-radius:8px;">Set Your Password</a>
          </td></tr></table>
          <p style="margin:0 0 10px;font-size:13px;line-height:21px;color:#68778d;">This secure link is single-use and expires automatically. {escape(resend_note)}</p>
          <p style="margin:20px 0 8px;font-size:12px;line-height:19px;color:#8390a3;">If the button doesn't work, copy and paste this link into your browser:</p>
          <p style="margin:0 0 24px;word-break:break-all;font-size:12px;line-height:20px;"><a href="{safe_url}" style="color:#1769d2;">{safe_url}</a></p>
          <p style="margin:0 0 8px;font-size:14px;line-height:23px;color:#52627a;">We're excited to support your learning journey.</p>
          <p style="margin:0 0 24px;font-size:14px;line-height:23px;font-weight:700;color:#17233c;">Moneykrishna Education Support Team</p>
        </td></tr>
        <tr><td style="padding:18px 32px;background:#f8fafc;border-top:1px solid #e8edf4;text-align:center;">
          <p style="margin:0;font-size:11px;line-height:18px;color:#8793a5;">This is an automated account notification. Please do not reply to this email.</p>
          <p style="margin:6px 0 0;font-size:11px;color:#a0aaba;">© Moneykrishna Education</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>"""
    return body_text, body_html


def _send_and_log_email(*, recipient, subject, body, html_body=None):
    """Persist the outgoing message and record its delivery result."""
    email_log = EmailLog.objects.create(
        recipient=recipient,
        subject=subject,
        body_text=body,
        status=EmailLog.Status.QUEUED,
    )
    try:
        message = EmailMultiAlternatives(
            subject=subject,
            body=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[recipient],
        )
        if html_body:
            message.attach_alternative(html_body, "text/html")
        sent_count = message.send(fail_silently=False)
        email_log.status = EmailLog.Status.SENT if sent_count else EmailLog.Status.FAILED
        email_log.sent_at = timezone.now() if sent_count else None
        email_log.error_message = "" if sent_count else "Email backend did not confirm delivery."
        email_log.save(update_fields=["status", "sent_at", "error_message", "updated_at"])
        return bool(sent_count)
    except Exception as exc:
        email_log.status = EmailLog.Status.FAILED
        email_log.error_message = str(exc)[:1000]
        email_log.save(update_fields=["status", "error_message", "updated_at"])
        raise



class PublicSignupRequestSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(max_length=180, trim_whitespace=True)
    email = serializers.EmailField()
    phone_number = serializers.CharField(max_length=25, required=False, allow_blank=True)
    requested_role = serializers.ChoiceField(choices=("student",), default="student")
    message = serializers.CharField(required=False, allow_blank=True, max_length=2000)

    class Meta:
        model = SignupRequest
        fields = ("full_name", "email", "phone_number", "requested_role", "message")

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account already exists with this email address.")
        existing = SignupRequest.objects.filter(
            email__iexact=value,
            status__in=(SignupRequest.Status.PENDING, SignupRequest.Status.REVIEWING),
        ).exists()
        if existing:
            raise serializers.ValidationError("A request for this email is already under review.")
        return value

    def validate_phone_number(self, value):
        return value.strip()

    def validate_message(self, value):
        return value.strip()


class PublicSignupRequestView(APIView):
    """Anonymous users can submit a pending request, never create an account."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AnonRateThrottle]

    def post(self, request):
        # Require the same CSRF handshake used by the SPA for other public writes.
        SessionAuthentication().enforce_csrf(request)
        serializer = PublicSignupRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            with transaction.atomic():
                signup_request = serializer.save()
        except IntegrityError:
            return Response(
                {"detail": "A request could not be submitted. Please check whether one already exists."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        recipients = list(
            User.objects.filter(is_active=True)
            .filter(
                Q(role__in=(User.Role.ADMIN, User.Role.STAFF))
                | Q(is_staff=True)
                | Q(is_superuser=True)
            )
            .exclude(email="")
            .values_list("email", flat=True)
            .distinct()
        )

        subject = f"New LMS signup request — {signup_request.full_name}"
        body = (
            "A new signup request has been submitted.\n\n"
            f"Name: {signup_request.full_name}\n"
            f"Email: {signup_request.email}\n"
            f"Phone: {signup_request.phone_number or 'Not provided'}\n"
            f"Requested access: {signup_request.get_requested_role_display()}\n"
            f"Message: {signup_request.message or 'Not provided'}\n"
            f"Submitted: {timezone.localtime(signup_request.created_at).strftime('%d %b %Y, %I:%M %p')}\n\n"
            "Open the LMS Signup Requests workspace to review it."
        )
        notification_sent = False
        if recipients:
            try:
                notification_sent = bool(
                    EmailMessage(
                        subject=subject,
                        body=body,
                        from_email=settings.DEFAULT_FROM_EMAIL,
                        bcc=recipients,
                    ).send(fail_silently=False)
                )
            except Exception:
                logger.exception("Could not notify admin/staff about signup request %s", signup_request.pk)

        return Response(
            {
                "message": "Your signup request has been submitted. Our team will review it.",
                "request_id": signup_request.id,
                "status": signup_request.status,
                "notification_sent": notification_sent,
            },
            status=status.HTTP_201_CREATED,
        )


class SignupAccountSetPasswordView(APIView):
    """Set an approved account password with a single-use, expiring token."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AnonRateThrottle]

    def post(self, request):
        SessionAuthentication().enforce_csrf(request)
        uid = (request.data.get("uid") or "").strip()
        token = (request.data.get("token") or "").strip()
        password = request.data.get("password") or ""
        confirm_password = request.data.get("confirm_password") or ""

        if not uid or not token or not password or not confirm_password:
            return Response(
                {"detail": "Invitation token and both password fields are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if password != confirm_password:
            return Response(
                {"confirm_password": ["Passwords do not match."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            user = User.objects.get(pk=user_id, is_active=True)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            return Response(
                {"detail": "This account setup link is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not default_token_generator.check_token(user, token):
            return Response(
                {"detail": "This account setup link is invalid or has expired."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(password, user=user)
        except DjangoValidationError as exc:
            return Response({"password": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(password)
        user.save(update_fields=["password"])
        return Response(
            {"message": "Your password has been set successfully. You can now sign in."},
            status=status.HTTP_200_OK,
        )


class SignupRequestReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = SignupRequest
        fields = (
            "id", "full_name", "email", "phone_number", "requested_role",
            "message", "status", "reviewed_by", "reviewed_at", "review_note",
            "provisioned_user", "created_at", "updated_at",
        )
        read_only_fields = (
            "id", "full_name", "email", "phone_number", "requested_role",
            "message", "reviewed_by", "reviewed_at", "provisioned_user",
            "created_at", "updated_at",
        )


class BaseSignupRequestReviewViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    queryset = SignupRequest.objects.select_related("reviewed_by", "provisioned_user").all()
    serializer_class = SignupRequestReviewSerializer
    http_method_names = ("get", "patch", "head", "options")

    def get_queryset(self):
        queryset = super().get_queryset()
        requested_status = self.request.query_params.get("status")
        if requested_status in SignupRequest.Status.values:
            queryset = queryset.filter(status=requested_status)
        user = self.request.user
        if not (user.is_superuser or getattr(user, "role", "") == User.Role.ADMIN):
            queryset = queryset.filter(requested_role=User.Role.STUDENT)
        return queryset

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        next_status = serializer.validated_data.get("status", instance.status)
        if next_status not in SignupRequest.Status.values:
            return Response({"status": ["Invalid request status."]}, status=status.HTTP_400_BAD_REQUEST)

        if (
            next_status == SignupRequest.Status.APPROVED
            and instance.requested_role == User.Role.STAFF
            and not (request.user.is_superuser or getattr(request.user, "role", "") == User.Role.ADMIN)
        ):
            return Response(
                {"detail": "Only an administrator can approve staff access requests."},
                status=status.HTTP_403_FORBIDDEN,
            )

        applicant_user = None
        with transaction.atomic():
            instance = SignupRequest.objects.select_for_update().get(pk=instance.pk)

            if next_status == SignupRequest.Status.APPROVED and not instance.provisioned_user_id:
                if User.objects.filter(email__iexact=instance.email).exists():
                    return Response(
                        {"detail": "An account already exists for this email. Review the user record before approving."},
                        status=status.HTTP_409_CONFLICT,
                    )

                name_parts = (instance.full_name or "").split()
                first_name = name_parts[0] if name_parts else ""
                last_name = " ".join(name_parts[1:]) if len(name_parts) > 1 else ""
                base_username = re.sub(r"[^a-zA-Z0-9_.-]", "", instance.email.split("@")[0]) or "user"
                username = base_username
                suffix = 1
                while User.objects.filter(username__iexact=username).exists():
                    username = f"{base_username}{suffix}"
                    suffix += 1

                applicant_user = User(
                    username=username,
                    email=instance.email,
                    first_name=first_name,
                    last_name=last_name,
                    phone_number=instance.phone_number,
                    role=instance.requested_role,
                    is_staff=instance.requested_role == User.Role.STAFF,
                    is_active=True,
                    created_by=request.user,
                )
                applicant_user.set_unusable_password()
                applicant_user.save()
                instance.provisioned_user = applicant_user

            instance.status = next_status
            if "review_note" in serializer.validated_data:
                instance.review_note = serializer.validated_data["review_note"]
            instance.reviewed_by = request.user
            instance.reviewed_at = timezone.now()
            instance.save()

        if applicant_user:
            try:
                uid = urlsafe_base64_encode(force_bytes(applicant_user.pk))
                token = default_token_generator.make_token(applicant_user)
                setup_url = (
                    f"{settings.FRONTEND_URL.rstrip('/')}/set-password"
                    f"?uid={uid}&token={token}"
                )
                subject = "Your Moneykrishna Education account request was approved"
                body, html_body = _build_account_invitation_email(
                    full_name=instance.full_name,
                    setup_url=setup_url,
                )
                _send_and_log_email(
                    recipient=instance.email,
                    subject=subject,
                    body=body,
                    html_body=html_body,
                )
            except Exception:
                logger.exception("Could not send signup approval email for request %s", instance.pk)

        return Response(self.get_serializer(instance).data, status=status.HTTP_200_OK)


class AdminSignupRequestViewSet(BaseSignupRequestReviewViewSet):
    permission_classes = (permissions.IsAuthenticated, IsAdminRole)
    # Allow POST so the DRF @action resend-invitation endpoint is dispatchable.
    http_method_names = ("get", "post", "patch", "head", "options")

    def _send_setup_invitation(self, signup_request):
        user = signup_request.provisioned_user
        if not user:
            return False, "No student account is linked to this approved request."
        if user.has_usable_password():
            return False, "This account already has a password. A new setup invitation is not required."

        uid = urlsafe_base64_encode(force_bytes(user.pk))
        token = default_token_generator.make_token(user)
        setup_url = (
            f"{settings.FRONTEND_URL.rstrip('/')}/set-password"
            f"?uid={uid}&token={token}"
        )
        subject = "Your Moneykrishna Education account is approved — set your password"
        body, html_body = _build_account_invitation_email(
            full_name=signup_request.full_name,
            setup_url=setup_url,
            is_resend=True,
        )
        sent = _send_and_log_email(
            recipient=user.email,
            subject=subject,
            body=body,
            html_body=html_body,
        )
        if not sent:
            return False, "Email backend did not confirm delivery. Check email configuration and try again."
        return True, "Account setup invitation sent successfully."

    @action(detail=True, methods=("post",), url_path="resend-invitation")
    def resend_invitation(self, request, pk=None):
        signup_request = self.get_object()
        if signup_request.status != SignupRequest.Status.APPROVED:
            return Response(
                {"detail": "Only approved signup requests can receive an account invitation."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            sent, message = self._send_setup_invitation(signup_request)
        except Exception:
            logger.exception("Could not resend signup invitation for request %s", signup_request.pk)
            return Response(
                {"detail": "Email delivery failed. Check SMTP settings and server logs, then try again."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        if not sent:
            return Response({"detail": message}, status=status.HTTP_409_CONFLICT)
        return Response({"message": message}, status=status.HTTP_200_OK)


class StaffSignupRequestViewSet(BaseSignupRequestReviewViewSet):
    permission_classes = (permissions.IsAuthenticated, IsAdminOrStaff)
    http_method_names = ("get", "head", "options")
