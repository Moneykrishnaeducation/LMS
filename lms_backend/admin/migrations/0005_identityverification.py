import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("lms_admin", "0004_reward_transaction_idempotency"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="IdentityVerification",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("document_type", models.CharField(choices=[("aadhaar", "Aadhaar"), ("pan", "PAN"), ("passport", "Passport"), ("driving_licence", "Driving licence"), ("voter_id", "Voter ID"), ("other", "Other government ID")], max_length=24)),
                ("document", models.FileField(upload_to="private/identity_proofs/%Y/%m/")),
                ("original_filename", models.CharField(blank=True, max_length=255)),
                ("status", models.CharField(choices=[("pending", "Pending"), ("approved", "Approved"), ("rejected", "Rejected")], db_index=True, default="pending", max_length=16)),
                ("reviewed_at", models.DateTimeField(blank=True, null=True)),
                ("rejection_reason", models.TextField(blank=True)),
                ("reviewed_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="identity_proofs_reviewed", to=settings.AUTH_USER_MODEL)),
                ("student", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="identity_verifications", to=settings.AUTH_USER_MODEL)),
                ("uploaded_by", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="identity_proofs_uploaded", to=settings.AUTH_USER_MODEL)),
            ],
            options={"db_table": "identity_verifications", "ordering": ("-created_at",)},
        ),
        migrations.AddIndex(
            model_name="identityverification",
            index=models.Index(fields=["student", "status"], name="identity_student_status_idx"),
        ),
        migrations.AddIndex(
            model_name="identityverification",
            index=models.Index(fields=["status", "created_at"], name="identity_status_created_idx"),
        ),
    ]
