from django.db import IntegrityError, transaction
from django.db.models import Count
from apps.admin.models import AuditLog
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.models import Notification, StudentVerification
from .models import (
    BatchEnrollment,
    BatchSchedule,
    CourseBatch,
    EmailProvisioningRequest,
    KYCReviewEvent,
    Referral,
    RegistrationRequest,
    VideoAsset,
    VideoCategory,
)
from .permissions import AdminOperationsPermission
from .workflow_models import StarTransaction
from .serializers import (
    BatchEnrollmentSerializer,
    BatchScheduleSerializer,
    CourseBatchSerializer,
    EmailProvisioningRequestSerializer,
    KYCReviewActionSerializer,
    KYCReviewEventSerializer,
    RegistrationRequestSerializer,
    ReferralSerializer,
    StudentVerificationAdminSerializer,
    VideoAssetSerializer,
    VideoCategorySerializer,
)


def _audit_event(request, action, obj, old_values=None, new_values=None):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    ip_address = forwarded.split(",")[0].strip() if forwarded else request.META.get("REMOTE_ADDR")
    AuditLog.objects.create(
        user_id=request.user.pk if request.user.is_authenticated else None,
        action=action,
        module="admin_operations",
        object_type=obj.__class__.__name__,
        object_id=str(obj.pk),
        old_values=old_values or {},
        new_values=new_values or {},
        ip_address=ip_address or None,
    )


class AuditedModelViewSet(viewsets.ModelViewSet):
    def perform_create(self, serializer):
        instance = serializer.save()
        _audit_event(self.request, "create", instance, new_values={"id": instance.pk})

    def perform_update(self, serializer):
        instance = serializer.save()
        _audit_event(
            self.request, "update", instance,
            new_values={"changed_fields": sorted(serializer.validated_data.keys())},
        )

    def perform_destroy(self, instance):
        object_id = instance.pk
        _audit_event(self.request, "delete", instance, old_values={"id": object_id})
        instance.delete()


class RegistrationRequestViewSet(AuditedModelViewSet):
    queryset = RegistrationRequest.objects.all()
    serializer_class = RegistrationRequestSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "registration_requests.read",
        "retrieve": "registration_requests.read",
        "create": "registration_requests.submit",
        "update": "registration_requests.update",
        "partial_update": "registration_requests.update",
        "destroy": "registration_requests.delete",
        "approve": "registration_requests.approve",
        "reject": "registration_requests.approve",
        "mark_under_review": "registration_requests.update",
    }

    def get_permissions(self):
        if self.action == "create":
            return [AllowAny()]
        return super().get_permissions()

    def perform_create(self, serializer):
        user = self.request.user
        instance = serializer.save(applicant_user_id=user.pk if user.is_authenticated else None)
        _audit_event(self.request, "submit", instance, new_values={"email": instance.email, "requested_role": instance.requested_role})

    @action(detail=True, methods=("post",))
    def mark_under_review(self, request, pk=None):
        item = self.get_object()
        if item.status != "pending":
            raise ValidationError({"status": "Only pending requests can move to review."})
        item.status = "under_review"
        item.save(update_fields=("status", "updated_at"))
        _audit_event(request, "mark_under_review", item, old_values={"status": "pending"}, new_values={"status": item.status})
        return Response(self.get_serializer(item).data)

    @action(detail=True, methods=("post",))
    def approve(self, request, pk=None):
        item = self.get_object()
        if item.status not in ("pending", "under_review"):
            raise ValidationError({"status": "Only pending or under-review requests can be approved."})
        previous_status = item.status
        item.status = "approved"
        item.reviewed_by_id = request.user.pk
        item.reviewed_at = timezone.now()
        item.decision_reason = str(request.data.get("reason", "")).strip()
        with transaction.atomic():
            item.save(update_fields=("status", "reviewed_by_id", "reviewed_at", "decision_reason", "updated_at"))
            if item.referral_code:
                referral = Referral.objects.select_for_update().filter(
                    referral_code__iexact=item.referral_code,
                    referred_email__iexact=item.email,
                ).first()
                if referral and referral.status == "created":
                    referral.status = "registered"
                    referral.save(update_fields=("status", "updated_at"))
                    _audit_event(
                        request, "registration_attributed", referral,
                        old_values={"status": "created"},
                        new_values={"status": "registered", "registration_request_id": item.pk},
                    )
            _audit_event(request, "approve", item, old_values={"status": previous_status}, new_values={"status": item.status})
        return Response(self.get_serializer(item).data)

    @action(detail=True, methods=("post",))
    def reject(self, request, pk=None):
        item = self.get_object()
        if item.status not in ("pending", "under_review"):
            raise ValidationError({"status": "Only pending or under-review requests can be rejected."})
        reason = str(request.data.get("reason", "")).strip()
        if not reason:
            raise ValidationError({"reason": "A rejection reason is required."})
        previous_status = item.status
        item.status = "rejected"
        item.reviewed_by_id = request.user.pk
        item.reviewed_at = timezone.now()
        item.decision_reason = reason
        with transaction.atomic():
            item.save(update_fields=("status", "reviewed_by_id", "reviewed_at", "decision_reason", "updated_at"))
            if item.referral_code:
                referral = Referral.objects.select_for_update().filter(
                    referral_code__iexact=item.referral_code,
                    referred_email__iexact=item.email,
                ).first()
                if referral and referral.status in ("created", "registered"):
                    referral.status = "rejected"
                    referral.notes = (referral.notes + "\nRegistration request rejected: " + reason).strip()
                    referral.save(update_fields=("status", "notes", "updated_at"))
                    _audit_event(
                        request, "registration_referral_rejected", referral,
                        old_values={"status": "created"},
                        new_values={"status": "rejected", "registration_request_id": item.pk},
                    )
            _audit_event(request, "reject", item, old_values={"status": previous_status}, new_values={"status": item.status})
        return Response(self.get_serializer(item).data)


class ReferralViewSet(AuditedModelViewSet):
    queryset = Referral.objects.all()
    serializer_class = ReferralSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "referrals.read", "retrieve": "referrals.read",
        "create": "referrals.create", "update": "referrals.update",
        "partial_update": "referrals.update", "destroy": "referrals.delete",
    }

    def perform_update(self, serializer):
        previous_status = serializer.instance.status
        next_status = serializer.validated_data.get("status", previous_status)
        next_reward_points = serializer.validated_data.get("reward_points", serializer.instance.reward_points)
        if previous_status == "rewarded" and next_status != "rewarded":
            raise ValidationError({"status": "A rewarded referral cannot be reopened or reversed."})
        if previous_status == "rewarded" and next_reward_points != serializer.instance.reward_points:
            raise ValidationError({"reward_points": "A credited referral reward cannot be changed."})
        with transaction.atomic():
            instance = serializer.save()
            if instance.status in ("enrolled", "rewarded") and not instance.converted_at:
                instance.converted_at = timezone.now()
                instance.save(update_fields=("converted_at", "updated_at"))
            if instance.status == "rewarded" and previous_status != "rewarded":
                if instance.reward_points <= 0:
                    raise ValidationError({"reward_points": "Set a positive star reward before marking this referral as rewarded."})
                StarTransaction.objects.create(
                    student_user_id=instance.referrer_user_id,
                    points_delta=instance.reward_points,
                    transaction_type="earned",
                    source="referral",
                    source_reference=str(instance.pk),
                    idempotency_key=f"referral-{instance.pk}-reward",
                    description=f"Verified referral reward: {instance.referral_code}",
                    created_by_id=self.request.user.pk,
                )
                Notification.objects.create(
                    user_id=instance.referrer_user_id,
                    title="Referral reward credited",
                    message=f"You earned {instance.reward_points} stars for referral {instance.referral_code}.",
                    notification_type="rewards",
                    reference_type="referral",
                    reference_id=instance.pk,
                )
            _audit_event(
                self.request, "update", instance,
                old_values={"status": previous_status},
                new_values={"status": instance.status, "reward_points": instance.reward_points},
            )


class CourseBatchViewSet(AuditedModelViewSet):
    queryset = CourseBatch.objects.all()
    serializer_class = CourseBatchSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "batches.read", "retrieve": "batches.read",
        "create": "batches.create", "update": "batches.update",
        "partial_update": "batches.update", "destroy": "batches.delete",
    }

    def perform_create(self, serializer):
        instance = serializer.save(created_by_id=self.request.user.pk)
        _audit_event(self.request, "create", instance, new_values={"id": instance.pk})


class BatchScheduleViewSet(AuditedModelViewSet):
    queryset = BatchSchedule.objects.all()
    serializer_class = BatchScheduleSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "batches.read", "retrieve": "batches.read",
        "create": "batches.update", "update": "batches.update",
        "partial_update": "batches.update", "destroy": "batches.update",
    }

    def perform_create(self, serializer):
        instance = serializer.save(created_by_id=self.request.user.pk)
        _audit_event(self.request, "create", instance, new_values={"id": instance.pk})


class BatchEnrollmentViewSet(AuditedModelViewSet):
    queryset = BatchEnrollment.objects.all()
    serializer_class = BatchEnrollmentSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "batches.read", "retrieve": "batches.read",
        "create": "batches.update", "update": "batches.update",
        "partial_update": "batches.update", "destroy": "batches.update",
    }

    def perform_create(self, serializer):
        batch_id = serializer.validated_data["batch_id"]
        try:
            with transaction.atomic():
                batch = CourseBatch.objects.select_for_update().get(pk=batch_id)
                current_count = BatchEnrollment.objects.filter(batch_id=batch_id).count()
                if batch.capacity is not None and current_count >= batch.capacity:
                    raise ValidationError({"batch_id": "This batch has reached its enrolment capacity."})
                instance = serializer.save()
                _audit_event(self.request, "create", instance, new_values={"id": instance.pk})
        except IntegrityError as exc:
            raise ValidationError({"student_user_id": "This student is already enrolled in the selected batch."}) from exc


class VideoCategoryViewSet(AuditedModelViewSet):
    queryset = VideoCategory.objects.all()
    serializer_class = VideoCategorySerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "videos.read", "retrieve": "videos.read",
        "create": "videos.create", "update": "videos.update",
        "partial_update": "videos.update", "destroy": "videos.delete",
    }

    def perform_create(self, serializer):
        instance = serializer.save(created_by_id=self.request.user.pk)
        _audit_event(self.request, "create", instance, new_values={"id": instance.pk})


class VideoAssetViewSet(AuditedModelViewSet):
    queryset = VideoAsset.objects.all()
    serializer_class = VideoAssetSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "videos.read", "retrieve": "videos.read",
        "create": "videos.create", "update": "videos.update",
        "partial_update": "videos.update", "destroy": "videos.delete",
    }

    def perform_create(self, serializer):
        instance = serializer.save(uploaded_by_id=self.request.user.pk)
        _audit_event(self.request, "create", instance, new_values={"id": instance.pk})


class EmailProvisioningRequestViewSet(AuditedModelViewSet):
    queryset = EmailProvisioningRequest.objects.all()
    serializer_class = EmailProvisioningRequestSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "email_provisioning.read", "retrieve": "email_provisioning.read",
        "create": "email_provisioning.create", "update": "email_provisioning.update",
        "partial_update": "email_provisioning.update", "destroy": "email_provisioning.delete",
        "approve": "email_provisioning.approve", "reject": "email_provisioning.approve", "mark_provisioned": "email_provisioning.provision",
    }

    def perform_create(self, serializer):
        instance = serializer.save(requested_by_id=self.request.user.pk)
        _audit_event(self.request, "create", instance, new_values={"requested_email": instance.requested_email})

    @action(detail=True, methods=("post",))
    def reject(self, request, pk=None):
        item = self.get_object()
        if item.status != "pending":
            raise ValidationError({"status": "Only pending mailbox requests can be rejected."})
        reason = str(request.data.get("reason", "")).strip()
        if not reason:
            raise ValidationError({"reason": "A rejection reason is required."})
        item.status = "rejected"
        item.reviewed_by_id = request.user.pk
        item.reviewed_at = timezone.now()
        item.decision_notes = reason
        item.save(update_fields=("status", "reviewed_by_id", "reviewed_at", "decision_notes", "updated_at"))
        _audit_event(request, "reject", item, old_values={"status": "pending"}, new_values={"status": item.status})
        return Response(self.get_serializer(item).data)

    @action(detail=True, methods=("post",))
    def approve(self, request, pk=None):
        item = self.get_object()
        if item.status != "pending":
            raise ValidationError({"status": "Only pending mailbox requests can be approved."})
        item.status = "approved"
        item.reviewed_by_id = request.user.pk
        item.reviewed_at = timezone.now()
        item.decision_notes = str(request.data.get("notes", "")).strip()
        item.save(update_fields=("status", "reviewed_by_id", "reviewed_at", "decision_notes", "updated_at"))
        _audit_event(request, "approve", item, old_values={"status": "pending"}, new_values={"status": item.status})
        return Response(self.get_serializer(item).data)

    @action(detail=True, methods=("post",))
    def mark_provisioned(self, request, pk=None):
        item = self.get_object()
        if item.status not in ("approved", "provisioning"):
            raise ValidationError({"status": "Approve the mailbox request before provisioning."})
        external_reference = str(request.data.get("external_reference", "")).strip()
        if not external_reference:
            raise ValidationError({"external_reference": "Provider mailbox/user reference is required."})
        item.status = "provisioned"
        item.external_reference = external_reference
        item.provisioned_at = timezone.now()
        item.save(update_fields=("status", "external_reference", "provisioned_at", "updated_at"))
        _audit_event(request, "provision", item, new_values={"status": item.status, "external_reference": external_reference})
        return Response(self.get_serializer(item).data)


class KYCVerificationAdminViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = StudentVerification.objects.select_related("user").all()
    serializer_class = StudentVerificationAdminSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "kyc.read", "retrieve": "kyc.read", "review": "kyc.review",
    }

    @action(detail=True, methods=("post",))
    def review(self, request, pk=None):
        verification = self.get_object()
        payload = KYCReviewActionSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        decision = payload.validated_data["decision"]
        notes = payload.validated_data.get("notes", "")
        if verification.status != "pending":
            raise ValidationError({"status": "Only pending KYC submissions can be reviewed."})

        with transaction.atomic():
            if decision == "approved":
                verification.status = "approved"
                verification.rejection_reason = ""
            elif decision == "rejected":
                if not notes.strip():
                    raise ValidationError({"notes": "A reason is required when rejecting KYC."})
                verification.status = "rejected"
                verification.rejection_reason = notes
            else:
                verification.status = "pending"
                verification.rejection_reason = ""
            verification.admin_notes = notes
            verification.reviewed_by_id = request.user.pk
            verification.reviewed_at = timezone.now()
            verification.save(update_fields=(
                "status", "rejection_reason", "admin_notes", "reviewed_by",
                "reviewed_at", "updated_at",
            ))
            KYCReviewEvent.objects.create(
                verification_id=verification.pk,
                student_user_id=verification.user_id,
                reviewer_user_id=request.user.pk,
                decision=decision,
                notes=notes,
            )
            _audit_event(request, "review", verification, new_values={"status": verification.status, "decision": decision})
        return Response(self.get_serializer(verification).data)


class KYCReviewEventViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = KYCReviewEvent.objects.all()
    serializer_class = KYCReviewEventSerializer
    permission_classes = (AdminOperationsPermission,)
    required_permission = "kyc.read"


class AdminOperationsDashboardView(APIView):
    permission_classes = (AdminOperationsPermission,)
    required_permission = "admin_operations.dashboard.read"

    def get(self, request):
        return Response({
            "registration_requests": list(RegistrationRequest.objects.values("status").annotate(total=Count("id"))),
            "kyc_reviews": KYCReviewEvent.objects.count(),
            "pending_kyc": StudentVerification.objects.filter(status="pending").count(),
            "referrals": list(Referral.objects.values("status").annotate(total=Count("id"))),
            "active_batches": CourseBatch.objects.filter(status="active").count(),
            "scheduled_sessions": BatchSchedule.objects.filter(
                is_cancelled=False, starts_at__gte=timezone.now()
            ).count(),
            "video_assets": list(VideoAsset.objects.values("processing_status").annotate(total=Count("id"))),
            "pending_email_requests": EmailProvisioningRequest.objects.filter(status="pending").count(),
        })


class ReferralSummaryView(APIView):
    permission_classes = (AdminOperationsPermission,)
    required_permission = "referrals.read"

    def get(self, request):
        grouped = Referral.objects.values("status").annotate(total=Count("id")).order_by("status")
        return Response({"total": Referral.objects.count(), "by_status": list(grouped)})
