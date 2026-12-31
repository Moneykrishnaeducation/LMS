from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


def create_default_reward_rules(apps, schema_editor):
    RewardRule = apps.get_model("lms_admin", "RewardRule")
    defaults = [
        ("lesson_completed", "Complete a lesson", "Awarded once when a lesson is completed.", 5),
        ("quiz_passed", "Pass a quiz", "Awarded once for passing a quiz.", 10),
        ("quiz_excellent", "Excellent quiz score", "Bonus for scoring 90% or higher.", 20),
        ("assignment_submitted", "Submit an assignment", "Awarded once when an assignment is submitted.", 5),
        ("course_completed", "Complete a course", "Awarded once when all published lessons are completed.", 100),
    ]
    for code, name, description, points in defaults:
        RewardRule.objects.get_or_create(
            code=code,
            defaults={"name": name, "description": description, "points": points, "is_active": True},
        )


class Migration(migrations.Migration):
    dependencies = [
        ("lms_admin", "0002_emaillog_body_text"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="RewardRule",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("code", models.SlugField(max_length=60, unique=True)),
                ("name", models.CharField(max_length=120)),
                ("description", models.CharField(blank=True, max_length=255)),
                ("points", models.PositiveIntegerField(default=0)),
                ("is_active", models.BooleanField(db_index=True, default=True)),
            ],
            options={"db_table": "reward_rules", "ordering": ("name",)},
        ),
        migrations.RunPython(create_default_reward_rules, migrations.RunPython.noop),
    ]
