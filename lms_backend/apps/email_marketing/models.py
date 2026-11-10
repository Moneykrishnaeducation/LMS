from django.conf import settings
from django.db import models


class EmailCampaign(models.Model):
    id = models.BigAutoField(primary_key=True)
    campaign_name = models.CharField(max_length=255)
    subject = models.CharField(max_length=255)
    email_content = models.TextField()
    audience_type = models.CharField(max_length=50, default='all_students')
    scheduled_at = models.DateTimeField(blank=True, null=True)
    sent_at = models.DateTimeField(blank=True, null=True)
    status = models.CharField(max_length=30, default='draft')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='created_campaigns')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'email_campaigns'
        verbose_name = 'Email Campaign'
        verbose_name_plural = 'Email Campaigns'

    def __str__(self):
        return self.campaign_name


class EmailCampaignRecipient(models.Model):
    id = models.BigAutoField(primary_key=True)
    campaign = models.ForeignKey(EmailCampaign, on_delete=models.CASCADE, related_name='recipients')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='received_campaigns')
    email = models.CharField(max_length=255)
    delivery_status = models.CharField(max_length=30, default='pending')
    opened_at = models.DateTimeField(blank=True, null=True)
    clicked_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'email_campaign_recipients'
        verbose_name = 'Campaign Recipient'
        verbose_name_plural = 'Campaign Recipients'

    def __str__(self):
        return f"{self.email} ({self.delivery_status})"


class EmailTemplate(models.Model):
    id = models.BigAutoField(primary_key=True)
    template_name = models.CharField(max_length=150)
    subject = models.CharField(max_length=255)
    html_content = models.TextField()
    variables = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'email_templates'
        verbose_name = 'Email Template'
        verbose_name_plural = 'Email Templates'

    def __str__(self):
        return self.template_name
