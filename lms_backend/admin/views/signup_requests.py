"""Public signup intake and controlled review/provisioning endpoints."""

import logging
import re

from django.conf import settings
from django.core.mail import EmailMessage, send_mail
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import mixins, permissions, serializers, status, viewsets
from rest_framework.throttling import AnonRateThrottle
from rest_framework.authentication import SessionAuthentication
from rest_framework.response import Response
from rest_framework.views import APIView

from admin.models import SignupRequest, User
from admin.permissions.roles import IsAdminOrStaff, IsAdminRole

logger = logging.getLogger(__name__)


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
                login_url = f"{settings.FRONTEND_URL.rstrip('/')}/login"
                send_mail(
                    "Your Moneykrishna Education account request was approved",
                    (
                        f"Hello {instance.full_name},\n\n"
                        "Your LMS access request has been approved and your account is ready. "
                        "Visit the login page and use 'Forgot password?' to securely set your password.\n\n"
                        f"{login_url}\n\nMoneykrishna Education"
                    ),
                    settings.DEFAULT_FROM_EMAIL,
                    [instance.email],
                    fail_silently=False,
                )
            except Exception:
                logger.exception("Could not send signup approval email for request %s", instance.pk)

        return Response(self.get_serializer(instance).data, status=status.HTTP_200_OK)


class AdminSignupRequestViewSet(BaseSignupRequestReviewViewSet):
    permission_classes = (permissions.IsAuthenticated, IsAdminRole)


class StaffSignupRequestViewSet(BaseSignupRequestReviewViewSet):
    permission_classes = (permissions.IsAuthenticated, IsAdminOrStaff)
