from django.db import models


class Conversation(models.Model):
    id = models.BigAutoField(primary_key=True)
    conversation_type = models.CharField(max_length=30, default='direct')
    messages = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'conversations'
        verbose_name = 'Conversation'
        verbose_name_plural = 'Conversations'

    def __str__(self):
        return f"Conversation {self.id} ({self.conversation_type})"
