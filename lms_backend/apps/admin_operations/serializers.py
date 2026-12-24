from rest_framework import serializers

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


class RegistrationRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = RegistrationRequest
        fields = "__all__"
        read_only_fields = (
            "id", "applicant_user_id", "status", "reviewed_by_id", "reviewed_at",
            "decision_reason", "provisioned_user_id", "metadata", "created_at", "updated_at",
        )


class ReferralSerializer(serializers.ModelSerializer):
    class Meta:
        model = Referral
        fields = "__all__"
        read_only_fields = ("id", "referral_code", "converted_at", "created_at", "updated_at")


class CourseBatchSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseBatch
        fields = "__all__"
        read_only_fields = ("id", "created_by_id", "created_at", "updated_at")


class BatchScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = BatchSchedule
        fields = "__all__"
        read_only_fields = ("id", "created_by_id", "created_at", "updated_at")

    def validate(self, attrs):
        starts_at = attrs.get("starts_at", getattr(self.instance, "starts_at", None))
        ends_at = attrs.get("ends_at", getattr(self.instance, "ends_at", None))
        if starts_at and ends_at and ends_at <= starts_at:
            raise serializers.ValidationError({"ends_at": "End time must be later than start time."})
        batch_id = attrs.get("batch_id", getattr(self.instance, "batch_id", None))
        if batch_id and not CourseBatch.objects.filter(pk=batch_id).exists():
            raise serializers.ValidationError({"batch_id": "The selected batch does not exist."})
        return attrs


class BatchEnrollmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = BatchEnrollment
        fields = "__all__"
        read_only_fields = ("id", "enrolled_at", "completed_at")

    def validate(self, attrs):
        batch_id = attrs.get("batch_id", getattr(self.instance, "batch_id", None))
        if batch_id and not CourseBatch.objects.filter(pk=batch_id).exists():
            raise serializers.ValidationError({"batch_id": "The selected batch does not exist."})
        return attrs


class VideoCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = VideoCategory
        fields = "__all__"
        read_only_fields = ("id", "created_by_id", "created_at", "updated_at")


class VideoAssetSerializer(serializers.ModelSerializer):
    class Meta:
        model = VideoAsset
        fields = "__all__"
        read_only_fields = ("id", "uploaded_by_id", "created_at", "updated_at")

    def validate(self, attrs):
        source_type = attrs.get("source_type", getattr(self.instance, "source_type", "upload"))
        source_url = attrs.get("source_url", getattr(self.instance, "source_url", ""))
        storage_key = attrs.get("storage_key", getattr(self.instance, "storage_key", ""))
        if source_type == "upload" and not storage_key:
            raise serializers.ValidationError({"storage_key": "A storage key is required for uploaded media."})
        if source_type in ("youtube", "external") and not source_url:
            raise serializers.ValidationError({"source_url": "A source URL is required for this source type."})
        return attrs


class EmailProvisioningRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmailProvisioningRequest
        fields = "__all__"
        read_only_fields = (
            "id", "requested_by_id", "status", "external_reference", "reviewed_by_id",
            "reviewed_at", "provisioned_at", "decision_notes", "created_at", "updated_at",
        )


class KYCReviewEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = KYCReviewEvent
        fields = "__all__"
        read_only_fields = fields


class StudentVerificationAdminSerializer(serializers.ModelSerializer):
    student_email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = StudentVerification
        fields = (
            "id", "user", "student_email", "id_proof_type", "id_proof_name",
            "address_proof_type", "address_proof_name", "city", "state", "country",
            "status", "admin_notes", "rejection_reason", "submitted_at", "reviewed_at",
        )
        read_only_fields = fields


class KYCReviewActionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=("approved", "rejected", "needs_info"))
    notes = serializers.CharField(required=False, allow_blank=True, max_length=5000)
