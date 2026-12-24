from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("admin_operations", "0003_referral_star_rewards")]

    operations = [
        migrations.AddField(
            model_name="registrationrequest",
            name="referral_code",
            field=models.CharField(blank=True, default="", max_length=24),
        ),
    ]
