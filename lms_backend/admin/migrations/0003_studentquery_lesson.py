from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("lms_admin", "0002_emaillog_body_text"),
    ]

    operations = [
        migrations.AddField(
            model_name="studentquery",
            name="lesson",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="student_queries",
                to="lms_admin.lesson",
            ),
        ),
    ]
