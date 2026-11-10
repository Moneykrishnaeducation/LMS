from django.conf import settings
from django.db import models


class SupportTicket(models.Model):
    id = models.BigAutoField(primary_key=True)
    ticket_number = models.CharField(max_length=50, unique=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='support_tickets')
    assigned_staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_support_tickets')
    subject = models.CharField(max_length=255)
    description = models.TextField()
    priority = models.CharField(max_length=20, default='medium')
    category = models.CharField(max_length=100, default='general')
    status = models.CharField(max_length=30, default='open')
    resolved_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'support_tickets'
        verbose_name = 'Support Ticket'
        verbose_name_plural = 'Support Tickets'

    def __str__(self):
        return f"Ticket {self.ticket_number} - {self.subject}"


class SupportTicketReply(models.Model):
    id = models.BigAutoField(primary_key=True)
    ticket = models.ForeignKey(SupportTicket, on_delete=models.CASCADE, related_name='replies')
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='support_replies')
    message = models.TextField()
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    is_internal_note = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'support_ticket_replies'
        verbose_name = 'Support Ticket Reply'
        verbose_name_plural = 'Support Ticket Replies'

    def __str__(self):
        return f"Reply on {self.ticket.ticket_number} by {self.sender.email}"
