from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("admin_operations", "0005_reward_tiers")]

    operations = [
        migrations.CreateModel(
            name="QuizStarRewardRule",
            fields=[
                ("id", models.BigAutoField(primary_key=True, serialize=False)),
                ("quiz_id", models.BigIntegerField(db_index=True, unique=True)),
                ("stars_awarded", models.PositiveIntegerField()),
                ("minimum_percentage", models.DecimalField(decimal_places=2, default=50.0, max_digits=5)),
                ("award_once_per_student", models.BooleanField(default=True)),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("created_by_id", models.BigIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "db_table": "admin_quiz_star_reward_rules",
                "ordering": ["quiz_id"],
            },
        ),
    ]
