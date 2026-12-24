from rest_framework import serializers

from apps.accounts.models import User
from apps.staff.models import Course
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
    def validate(self, attrs):
        course_id = attrs.get("course_id")
        if course_id and not Course.objects.filter(pk=course_id).exists():
            raise serializers.ValidationError({"course_id": "The selected course does not exist."})
        referral_code = str(attrs.get("referral_code", getattr(self.instance, "referral_code", "")) or "").strip()
        email = str(attrs.get("email", getattr(self.instance, "email", "")) or "").strip()
        if referral_code:
            referral = Referral.objects.filter(referral_code__iexact=referral_code).first()
            if not referral or referral.status in ("rejected", "rewarded"):
                raise serializers.ValidationError({"referral_code": "This referral code is invalid or no longer active."})
            if referral.referred_email and referral.referred_email.casefold() != email.casefold():
                raise serializers.ValidationError({"referral_code": "This referral code was issued for a different email address."})
            referrer = User.objects.filter(pk=referral.referrer_user_id).only("email").first()
            if referrer and referrer.email.casefold() == email.casefold():
                raise serializers.ValidationError({"referral_code": "Self-referrals are not allowed."})
            duplicate_attribution = Referral.objects.filter(
                referred_email__iexact=email,
            ).exclude(pk=referral.pk).exclude(status="rejected").exists()
            if duplicate_attribution:
                raise serializers.ValidationError({"referral_code": "This email is already associated with another referral."})
        return attrs

    class Meta:
        model = RegistrationRequest
        fields = "__all__"
        read_only_fields = (
            "id", "applicant_user_id", "status", "reviewed_by_id", "reviewed_at",
            "decision_reason", "provisioned_user_id", "metadata", "created_at", "updated_at",
        )


class ReferralSerializer(serializers.ModelSerializer):
    def validate(self, attrs):
        referrer_id = attrs.get("referrer_user_id", getattr(self.instance, "referrer_user_id", None))
        referred_id = attrs.get("referred_user_id", getattr(self.instance, "referred_user_id", None))
        if referrer_id and not User.objects.filter(pk=referrer_id).exists():
            raise serializers.ValidationError({"referrer_user_id": "The referrer account does not exist."})
        if referrer_id and referred_id and referrer_id == referred_id:
            raise serializers.ValidationError({"referred_user_id": "Self-referrals are not allowed."})
        referred_email = attrs.get("referred_email", getattr(self.instance, "referred_email", ""))
        if referrer_id and referred_email:
            referrer = User.objects.filter(pk=referrer_id).only("email").first()
            if referrer and referrer.email.casefold() == referred_email.casefold():
                raise serializers.ValidationError({"referred_email": "Self-referrals are not allowed."})
        if referred_id and not User.objects.filter(pk=referred_id).exists():
            raise serializers.ValidationError({"referred_user_id": "The referred account does not exist."})
        return attrs

    class Meta:
        model = Referral
        fields = "__all__"
        read_only_fields = ("id", "referral_code", "converted_at", "created_at", "updated_at")


class CourseBatchSerializer(serializers.ModelSerializer):
    def validate(self, attrs):
        course_id = attrs.get("course_id", getattr(self.instance, "course_id", None))
        starts_on = attrs.get("starts_on", getattr(self.instance, "starts_on", None))
        ends_on = attrs.get("ends_on", getattr(self.instance, "ends_on", None))
        if course_id and not Course.objects.filter(pk=course_id).exists():
            raise serializers.ValidationError({"course_id": "The selected course does not exist."})
        if starts_on and ends_on and ends_on < starts_on:
            raise serializers.ValidationError({"ends_on": "End date cannot be before start date."})
        return attrs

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
        instructor_id = attrs.get("instructor_user_id", getattr(self.instance, "instructor_user_id", None))
        if instructor_id and not User.objects.filter(pk=instructor_id).exists():
            raise serializers.ValidationError({"instructor_user_id": "The selected instructor account does not exist."})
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
        student_id = attrs.get("student_user_id", getattr(self.instance, "student_user_id", None))
        if student_id and not User.objects.filter(pk=student_id).exists():
            raise serializers.ValidationError({"student_user_id": "The selected student account does not exist."})
        if batch_id and student_id:
            duplicate = BatchEnrollment.objects.filter(batch_id=batch_id, student_user_id=student_id).exclude(pk=getattr(self.instance, "pk", None)).exists()
            if duplicate:
                raise serializers.ValidationError({"student_user_id": "This student is already enrolled in the selected batch."})
            batch = CourseBatch.objects.filter(pk=batch_id).first()
            existing = BatchEnrollment.objects.filter(batch_id=batch_id).exclude(pk=getattr(self.instance, "pk", None)).count()
            if batch and batch.capacity is not None and existing >= batch.capacity:
                raise serializers.ValidationError({"batch_id": "This batch has reached its enrolment capacity."})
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
        if source_type == "hosted" and not (
            attrs.get("provider_asset_id", getattr(self.instance, "provider_asset_id", ""))
            or storage_key
        ):
            raise serializers.ValidationError({"provider_asset_id": "A hosted provider asset ID or storage key is required."})
        category_id = attrs.get("category_id", getattr(self.instance, "category_id", None))
        if category_id and not VideoCategory.objects.filter(pk=category_id).exists():
            raise serializers.ValidationError({"category_id": "The selected video category does not exist."})
        course_id = attrs.get("course_id", getattr(self.instance, "course_id", None))
        if course_id and not Course.objects.filter(pk=course_id).exists():
            raise serializers.ValidationError({"course_id": "The selected course does not exist."})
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
        read_only_fields = ("id", "verification_id", "student_user_id", "reviewer_user_id", "decision", "notes", "created_at")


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
