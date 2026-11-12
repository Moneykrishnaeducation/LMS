from rest_framework import serializers
from .models import CommunityGroup, CommunityPost, CommunityComment


class CommunityCommentSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_avatar = serializers.SerializerMethodField()

    class Meta:
        model = CommunityComment
        fields = '__all__'

    def get_author_name(self, obj):
        if obj.user:
            name = f"{obj.user.first_name} {obj.user.last_name}".strip()
            return name or obj.user.username or obj.user.email
        return 'Community Member'

    def get_author_avatar(self, obj):
        if obj.user and getattr(obj.user, 'avatar', None):
            return obj.user.avatar
        return 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'


class CommunityPostSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_avatar = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()
    category = serializers.SerializerMethodField()
    tags = serializers.SerializerMethodField()
    upvotes = serializers.SerializerMethodField()
    replies_count = serializers.SerializerMethodField()
    is_pinned = serializers.SerializerMethodField()
    comments = CommunityCommentSerializer(many=True, read_only=True)

    class Meta:
        model = CommunityPost
        fields = '__all__'

    def get_author_name(self, obj):
        if obj.user:
            name = f"{obj.user.first_name} {obj.user.last_name}".strip()
            return name or obj.user.username or obj.user.email
        return 'Lead Instructor'

    def get_author_avatar(self, obj):
        if obj.user and getattr(obj.user, 'avatar', None):
            return obj.user.avatar
        return 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150'

    def get_author_role(self, obj):
        if obj.user:
            if obj.user.is_staff or obj.user.is_superuser:
                return 'Instructor & Moderator'
            return 'Enrolled Student'
        return 'Instructor'

    def get_category(self, obj):
        return 'Architecture & Security'

    def get_tags(self, obj):
        return ['Django', 'React', 'Architecture']

    def get_upvotes(self, obj):
        return 24

    def get_replies_count(self, obj):
        if hasattr(obj, 'comments'):
            return obj.comments.count()
        return 4

    def get_is_pinned(self, obj):
        return True


class CommunityGroupSerializer(serializers.ModelSerializer):
    class Meta:
        model = CommunityGroup
        fields = '__all__'


__all__ = [
    'CommunityGroupSerializer',
    'CommunityPostSerializer',
    'CommunityCommentSerializer',
]
