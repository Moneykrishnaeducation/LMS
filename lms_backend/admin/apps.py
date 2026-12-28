from django.apps import AppConfig


class LMSAdminConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "admin"
    label = "lms_admin"
    verbose_name = "LMS Administration"
