from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("admin_operations", "0002_staff_student_workflows")]

    operations = [
        migrations.AddField(
            model_name="referral",
            name="reward_points",
            field=models.PositiveIntegerField(default=0),
        ),
    ]
