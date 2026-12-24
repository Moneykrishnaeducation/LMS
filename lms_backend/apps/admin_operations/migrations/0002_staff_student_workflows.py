# Staff/student workflow tables. References to legacy User/Course tables remain scalar IDs
# because the consolidated legacy apps do not have a stable cross-app migration baseline.
import uuid

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("admin_operations", "0001_initial")]

    operations = [
        migrations.CreateModel(
            name="CourseAccessRequest",
            fields=[
                ("id", models.BigAutoField(primary_key=True, serialize=False)),
                ("student_user_id", models.BigIntegerField(db_index=True)),
                ("course_id", models.BigIntegerField(db_index=True)),
                ("message", models.TextField(blank=True, default="")),
                ("status", models.CharField(choices=[("pending", "Pending"), ("under_review", "Under Review"), ("approved", "Approved"), ("rejected", "Rejected"), ("needs_info", "Needs More Information"), ("cancelled", "Cancelled")], db_index=True, default="pending", max_length=20)),
                ("reviewed_by_id", models.BigIntegerField(blank=True, null=True)),
                ("reviewed_at", models.DateTimeField(blank=True, null=True)),
                ("decision_reason", models.TextField(blank=True, default="")),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={"db_table": "admin_course_access_requests", "ordering": ["-created_at"]},
        ),
        migrations.CreateModel(
            name="StarTransaction",
            fields=[
                ("id", models.BigAutoField(primary_key=True, serialize=False)),
                ("student_user_id", models.BigIntegerField(db_index=True)),
                ("points_delta", models.IntegerField()),
                ("transaction_type", models.CharField(choices=[("earned", "Earned"), ("redeemed", "Redeemed"), ("adjustment", "Admin Adjustment"), ("reversal", "Reversal")], max_length=20)),
                ("source", models.CharField(blank=True, default="", max_length=80)),
                ("source_reference", models.CharField(blank=True, default="", max_length=120)),
                ("idempotency_key", models.CharField(default=uuid.uuid4, max_length=64, unique=True)),
                ("description", models.CharField(blank=True, default="", max_length=255)),
                ("created_by_id", models.BigIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
            options={"db_table": "admin_star_transactions", "ordering": ["-created_at"]},
        ),
        migrations.AddIndex(model_name="courseaccessrequest", index=models.Index(fields=["student_user_id", "status"], name="adm_req_student_status")),
        migrations.AddIndex(model_name="courseaccessrequest", index=models.Index(fields=["course_id", "status"], name="adm_req_course_status")),
        migrations.AddIndex(model_name="startransaction", index=models.Index(fields=["student_user_id", "created_at"], name="adm_star_student_created")),
    ]
