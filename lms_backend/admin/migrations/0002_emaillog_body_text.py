from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("lms_admin", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="emaillog",
            name="body_text",
            field=models.TextField(
                blank=True,
                help_text="Plain-text email body. Invitation URLs are retained for audit history.",
            ),
        ),
    ]
