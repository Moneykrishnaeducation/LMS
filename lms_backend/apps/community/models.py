from django.conf import settings
from django.db import models


class CommunityPost(models.Model):
    id = models.BigAutoField(primary_key=True)
    group_name = models.CharField(max_length=200, blank=True, default='Global Community & Discussions Hub')
    group_description = models.TextField(blank=True, null=True)
    group_privacy = models.CharField(max_length=30, default='public')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='community_posts')
    title = models.CharField(max_length=255)
    content = models.TextField()
    category = models.CharField(max_length=150, default='Architecture & Security', blank=True, null=True)
    upvotes = models.IntegerField(default=0)
    is_pinned = models.BooleanField(default=False)
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    comments = models.JSONField(default=list, blank=True)
    status = models.CharField(max_length=30, default='published')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'community_posts'
        verbose_name = 'Community Post'
        verbose_name_plural = 'Community Posts'

    def __str__(self):
        return self.title
