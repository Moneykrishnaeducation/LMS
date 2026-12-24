from django.db import transaction
from django.db.models import Count
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.models import StudentVerification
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


class RegistrationRequestViewSet(viewsets.ModelViewSet):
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
    }

    def get_permissions(self):
        if self.action == "create":
            return [AllowAny()]
        return super().get_permissions()

    def perform_create(self, serializer):
        user = self.request.user
        serializer.save(applicant_user_id=user.pk if user.is_authenticated else None)

    @action(detail=True, methods=("post",))
    def approve(self, request, pk=None):
        item = self.get_object()
        if item.status not in ("pending", "under_review"):
            raise ValidationError({"status": "Only pending or under-review requests can be approved."})
        item.status = "approved"
        item.reviewed_by_id = request.user.pk
        item.reviewed_at = timezone.now()
        item.decision_reason = str(request.data.get("reason", "")).strip()
        item.save(update_fields=("status", "reviewed_by_id", "reviewed_at", "decision_reason", "updated_at"))
        return Response(self.get_serializer(item).data)

    @action(detail=True, methods=("post",))
    def reject(self, request, pk=None):
        item = self.get_object()
        if item.status not in ("pending", "under_review"):
            raise ValidationError({"status": "Only pending or under-review requests can be rejected."})
        reason = str(request.data.get("reason", "")).strip()
        if not reason:
            raise ValidationError({"reason": "A rejection reason is required."})
        item.status = "rejected"
        item.reviewed_by_id = request.user.pk
        item.reviewed_at = timezone.now()
        item.decision_reason = reason
        item.save(update_fields=("status", "reviewed_by_id", "reviewed_at", "decision_reason", "updated_at"))
        return Response(self.get_serializer(item).data)


class ReferralViewSet(viewsets.ModelViewSet):
    queryset = Referral.objects.all()
    serializer_class = ReferralSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "referrals.read", "retrieve": "referrals.read",
        "create": "referrals.create", "update": "referrals.update",
        "partial_update": "referrals.update", "destroy": "referrals.delete",
    }


class CourseBatchViewSet(viewsets.ModelViewSet):
    queryset = CourseBatch.objects.all()
    serializer_class = CourseBatchSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "batches.read", "retrieve": "batches.read",
        "create": "batches.create", "update": "batches.update",
        "partial_update": "batches.update", "destroy": "batches.delete",
    }

    def perform_create(self, serializer):
        serializer.save(created_by_id=self.request.user.pk)


class BatchScheduleViewSet(viewsets.ModelViewSet):
    queryset = BatchSchedule.objects.all()
    serializer_class = BatchScheduleSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "batches.read", "retrieve": "batches.read",
        "create": "batches.update", "update": "batches.update",
        "partial_update": "batches.update", "destroy": "batches.update",
    }

    def perform_create(self, serializer):
        serializer.save(created_by_id=self.request.user.pk)


class BatchEnrollmentViewSet(viewsets.ModelViewSet):
    queryset = BatchEnrollment.objects.all()
    serializer_class = BatchEnrollmentSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "batches.read", "retrieve": "batches.read",
        "create": "batches.update", "update": "batches.update",
        "partial_update": "batches.update", "destroy": "batches.update",
    }


class VideoCategoryViewSet(viewsets.ModelViewSet):
    queryset = VideoCategory.objects.all()
    serializer_class = VideoCategorySerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "videos.read", "retrieve": "videos.read",
        "create": "videos.create", "update": "videos.update",
        "partial_update": "videos.update", "destroy": "videos.delete",
    }

    def perform_create(self, serializer):
        serializer.save(created_by_id=self.request.user.pk)


class VideoAssetViewSet(viewsets.ModelViewSet):
    queryset = VideoAsset.objects.all()
    serializer_class = VideoAssetSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "videos.read", "retrieve": "videos.read",
        "create": "videos.create", "update": "videos.update",
        "partial_update": "videos.update", "destroy": "videos.delete",
    }

    def perform_create(self, serializer):
        serializer.save(uploaded_by_id=self.request.user.pk)


class EmailProvisioningRequestViewSet(viewsets.ModelViewSet):
    queryset = EmailProvisioningRequest.objects.all()
    serializer_class = EmailProvisioningRequestSerializer
    permission_classes = (AdminOperationsPermission,)
    permission_map = {
        "list": "email_provisioning.read", "retrieve": "email_provisioning.read",
        "create": "email_provisioning.create", "update": "email_provisioning.update",
        "partial_update": "email_provisioning.update", "destroy": "email_provisioning.delete",
        "approve": "email_provisioning.approve", "mark_provisioned": "email_provisioning.provision",
    }

    def perform_create(self, serializer):
        serializer.save(requested_by_id=self.request.user.pk)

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
            "registration_requests": RegistrationRequest.objects.values("status").annotate(total=Count("id")),
            "kyc_reviews": KYCReviewEvent.objects.count(),
            "pending_kyc": StudentVerification.objects.filter(status="pending").count(),
            "referrals": Referral.objects.values("status").annotate(total=Count("id")),
            "active_batches": CourseBatch.objects.filter(status="active").count(),
            "scheduled_sessions": BatchSchedule.objects.filter(
                is_cancelled=False, starts_at__gte=timezone.now()
            ).count(),
            "video_assets": VideoAsset.objects.values("processing_status").annotate(total=Count("id")),
            "pending_email_requests": EmailProvisioningRequest.objects.filter(status="pending").count(),
        })


class ReferralSummaryView(APIView):
    permission_classes = (AdminOperationsPermission,)
    required_permission = "referrals.read"

    def get(self, request):
        grouped = Referral.objects.values("status").annotate(total=Count("id")).order_by("status")
        return Response({"total": Referral.objects.count(), "by_status": list(grouped)})
