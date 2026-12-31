from django.db import migrations, models
from django.db.models import Count, Q


def validate_reward_references(apps, schema_editor):
    RewardTransaction = apps.get_model("lms_admin", "RewardTransaction")
    duplicates = (
        RewardTransaction.objects.exclude(reference="")
        .values("user_id", "reference")
        .annotate(total=Count("id"))
        .filter(total__gt=1)
    )
    if duplicates.exists():
        raise RuntimeError(
            "Duplicate non-empty reward transaction references exist. "
            "Resolve these records before applying the reward idempotency constraint."
        )


class Migration(migrations.Migration):
    dependencies = [
        ("lms_admin", "0003_rewardrule"),
    ]

    operations = [
        migrations.RunPython(validate_reward_references, migrations.RunPython.noop),
        migrations.AddConstraint(
            model_name="rewardtransaction",
            constraint=models.UniqueConstraint(
                fields=("user", "reference"),
                condition=~Q(reference=""),
                name="uq_reward_user_reference_nonempty",
            ),
        ),
    ]
