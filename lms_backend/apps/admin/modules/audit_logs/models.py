from django.conf import settings
from django.db import models


class AuditLog(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='audit_logs'
    )
    action = models.CharField(max_length=100)
    module = models.CharField(max_length=100)
    object_type = models.CharField(max_length=100, blank=True, default='')
    object_id = models.CharField(max_length=100, blank=True, default='')
    old_values = models.JSONField(default=dict, blank=True)
    new_values = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'audit_logs'
        verbose_name = 'Audit Log'
        verbose_name_plural = 'Audit Logs'
        ordering = ['-created_at']

    def __str__(self):
        actor = self.user.email if self.user else 'System'
        return f"[{self.created_at:%Y-%m-%d %H:%M}] {actor} -> {self.action} on {self.module}:{self.object_type}"

    @property
    def user_email(self):
        return self.user.email if self.user else 'System / Automated'

    @property
    def user_display_name(self):
        if self.user:
            name = f"{getattr(self.user, 'first_name', '')} {getattr(self.user, 'last_name', '')}".strip()
            return name or self.user.username or self.user.email
        return 'System'
