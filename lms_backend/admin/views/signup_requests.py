"""Public signup request intake. Account creation remains an admin/staff action."""

from django.conf import settings
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from admin.models import SignupRequest, User


class PublicSignupRequestSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(max_length=180, trim_whitespace=True)
    email = serializers.EmailField()
    phone_number = serializers.CharField(max_length=25, required=False, allow_blank=True)
    requested_role = serializers.ChoiceField(choices=("student", "staff"))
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
    """Anonymous users may submit a pending request only; never provisions a user."""

    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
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
            .filter(role__in=(User.Role.ADMIN, User.Role.STAFF))
            .exclude(email="")
            .values_list("email", flat=True)
            .distinct()
        )
        if not recipients:
            recipients = list(
                User.objects.filter(is_active=True, is_superuser=True)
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
            "Open the LMS Admin > Users > Signup Requests workspace to review it."
        )

        email_sent = False
        email_error = None
        if recipients:
            try:
                email_sent = bool(
                    send_mail(
                        subject,
                        body,
                        settings.DEFAULT_FROM_EMAIL,
                        recipients,
                        fail_silently=False,
                    )
                )
            except Exception as exc:
                # The request is already safely stored; do not make the user resubmit.
                email_error = str(exc)[:300]
        else:
            email_error = "No active admin/staff email recipients are configured."

        return Response(
            {
                "message": "Your signup request has been submitted. Our team will review it.",
                "request_id": signup_request.id,
                "status": signup_request.status,
                "notification_sent": email_sent,
                "notification_error": email_error,
            },
            status=status.HTTP_201_CREATED,
        )
