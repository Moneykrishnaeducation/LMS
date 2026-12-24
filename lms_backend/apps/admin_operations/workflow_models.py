import uuid

from django.db import models


class CourseAccessRequest(models.Model):
    STATUS_CHOICES = (
        ("pending", "Pending"),
        ("under_review", "Under Review"),
        ("approved", "Approved"),
        ("rejected", "Rejected"),
        ("needs_info", "Needs More Information"),
        ("cancelled", "Cancelled"),
    )

    id = models.BigAutoField(primary_key=True)
    student_user_id = models.BigIntegerField(db_index=True)
    course_id = models.BigIntegerField(db_index=True)
    message = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending", db_index=True)
    reviewed_by_id = models.BigIntegerField(null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    decision_reason = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "admin_course_access_requests"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["student_user_id", "status"], name="adm_req_student_status"),
            models.Index(fields=["course_id", "status"], name="adm_req_course_status"),
        ]

    def __str__(self):
        return f"Course request {self.id}: student {self.student_user_id} / course {self.course_id}"


class StarTransaction(models.Model):
    TYPE_CHOICES = (
        ("earned", "Earned"),
        ("redeemed", "Redeemed"),
        ("adjustment", "Admin Adjustment"),
        ("reversal", "Reversal"),
    )

    id = models.BigAutoField(primary_key=True)
    student_user_id = models.BigIntegerField(db_index=True)
    points_delta = models.IntegerField()
    transaction_type = models.CharField(max_length=20, choices=TYPE_CHOICES)
    source = models.CharField(max_length=80, blank=True, default="")
    source_reference = models.CharField(max_length=120, blank=True, default="")
    idempotency_key = models.CharField(max_length=64, unique=True, default=uuid.uuid4)
    description = models.CharField(max_length=255, blank=True, default="")
    created_by_id = models.BigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "admin_star_transactions"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["student_user_id", "created_at"], name="adm_star_student_created")]

    def __str__(self):
        return f"Student {self.student_user_id}: {self.points_delta:+d} stars"
