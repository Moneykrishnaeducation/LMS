from django.db import migrations, models
import django.db.models.deletion
import django.utils.timezone


class Migration(migrations.Migration):

    dependencies = [
        ("admin", "0004_reward_transaction_idempotency"),
    ]

    operations = [
        migrations.CreateModel(
            name="ZoomLiveParticipant",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("participant_key", models.CharField(max_length=160)),
                ("display_name", models.CharField(blank=True, max_length=255)),
                ("email", models.EmailField(blank=True, max_length=254)),
                ("is_host", models.BooleanField(default=False)),
                ("is_present", models.BooleanField(db_index=True, default=True)),
                ("joined_at", models.DateTimeField(default=django.utils.timezone.now)),
                ("left_at", models.DateTimeField(blank=True, null=True)),
                ("duration_seconds", models.PositiveIntegerField(default=0)),
                ("session", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="zoom_participants", to="admin.livesession")),
            ],
            options={"db_table": "zoom_live_participants"},
        ),
        migrations.AddConstraint(
            model_name="zoomliveparticipant",
            constraint=models.UniqueConstraint(fields=("session", "participant_key"), name="uq_zoom_session_participant"),
        ),
        migrations.AddIndex(
            model_name="zoomliveparticipant",
            index=models.Index(fields=["session", "is_present"], name="zoom_live_sess_91b74a_idx"),
        ),
    ]
