from django.conf import settings
from django.db import models


class CommunityGroup(models.Model):
    id = models.BigAutoField(primary_key=True)
    course = models.ForeignKey('courses.Course', on_delete=models.SET_NULL, null=True, blank=True, related_name='community_groups')
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True, null=True)
    image = models.CharField(max_length=500, blank=True, null=True)
    privacy = models.CharField(max_length=30, default='public')
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='created_community_groups')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'community_groups'
        verbose_name = 'Community Group'
        verbose_name_plural = 'Community Groups'

    def __str__(self):
        return self.name


class CommunityPost(models.Model):
    id = models.BigAutoField(primary_key=True)
    group = models.ForeignKey(CommunityGroup, on_delete=models.SET_NULL, null=True, blank=True, related_name='posts')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='community_posts')
    title = models.CharField(max_length=255)
    content = models.TextField()
    category = models.CharField(max_length=150, default='Architecture & Security', blank=True, null=True)
    upvotes = models.IntegerField(default=0)
    is_pinned = models.BooleanField(default=False)
    attachment_url = models.CharField(max_length=1000, blank=True, null=True)
    status = models.CharField(max_length=30, default='published')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'community_posts'
        verbose_name = 'Community Post'
        verbose_name_plural = 'Community Posts'

    def __str__(self):
        return self.title


class CommunityComment(models.Model):
    id = models.BigAutoField(primary_key=True)
    post = models.ForeignKey(CommunityPost, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='community_comments')
    parent = models.ForeignKey('self', on_delete=models.CASCADE, null=True, blank=True, related_name='replies')
    comment = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'community_comments'
        verbose_name = 'Community Comment'
        verbose_name_plural = 'Community Comments'

    def __str__(self):
        return f"Comment by {self.user.email} on Post {self.post.id}"
