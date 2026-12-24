from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("admin_operations", "0004_registration_referral_attribution")]

    operations = [
        migrations.CreateModel(
            name="RewardTier",
            fields=[
                ("id", models.BigAutoField(primary_key=True, serialize=False)),
                ("code", models.SlugField(max_length=40, unique=True)),
                ("name", models.CharField(max_length=100)),
                ("minimum_stars", models.PositiveIntegerField()),
                ("benefits", models.JSONField(blank=True, default=list)),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("sort_order", models.PositiveSmallIntegerField(default=0)),
                ("created_by_id", models.BigIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "db_table": "admin_reward_tiers",
                "ordering": ["minimum_stars", "sort_order"],
            },
        ),
        migrations.AddConstraint(
            model_name="rewardtier",
            constraint=models.UniqueConstraint(fields=("minimum_stars",), name="adm_reward_min_stars_uniq"),
        ),
    ]
