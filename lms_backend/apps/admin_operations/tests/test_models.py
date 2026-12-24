from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.admin_operations.serializers import VideoAssetSerializer
from apps.admin_operations.models import (
    BatchEnrollment,
    CourseBatch,
    Referral,
    RegistrationRequest,
    VideoAsset,
)


class AdminOperationsModelTests(TestCase):
    def test_registration_request_defaults_to_pending(self):
        item = RegistrationRequest.objects.create(
            first_name="Asha",
            email="asha@example.test",
        )
        self.assertEqual(item.status, "pending")

    def test_referral_code_is_generated(self):
        item = Referral.objects.create(referrer_user_id=1001)
        self.assertTrue(item.referral_code)
        self.assertEqual(len(item.referral_code), 12)

    def test_referrer_can_create_multiple_unassigned_referrals(self):
        Referral.objects.create(referrer_user_id=1001)
        Referral.objects.create(referrer_user_id=1001)
        self.assertEqual(Referral.objects.filter(referrer_user_id=1001).count(), 2)

    def test_batch_enrollment_is_unique_per_student_and_batch(self):
        batch = CourseBatch.objects.create(course_id=55, name="January", code="JAN-55")
        BatchEnrollment.objects.create(batch_id=batch.pk, student_user_id=9001)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                BatchEnrollment.objects.create(batch_id=batch.pk, student_user_id=9001)

    def test_uploaded_video_requires_storage_key_at_api_layer(self):
        serializer = VideoAssetSerializer(data={"title": "Lesson video", "source_type": "upload"})
        self.assertFalse(serializer.is_valid())
        self.assertIn("storage_key", serializer.errors)
