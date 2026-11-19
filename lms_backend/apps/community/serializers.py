from rest_framework import serializers
from .models import CommunityGroup, CommunityPost, CommunityComment


class CommunityCommentSerializer(serializers.ModelSerializer):
    user = serializers.PrimaryKeyRelatedField(read_only=True)
    author_name = serializers.SerializerMethodField()
    author_avatar = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()

    class Meta:
        model = CommunityComment
        fields = '__all__'
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def get_author_name(self, obj):
        if obj.user:
            name = f"{obj.user.first_name or ''} {obj.user.last_name or ''}".strip()
            return name or obj.user.username or obj.user.email
        return 'Community Member'

    def get_author_avatar(self, obj):
        if obj.user and getattr(obj.user, 'avatar', None):
            return obj.user.avatar
        if obj.user and getattr(obj.user, 'profile_image', None):
            return obj.user.profile_image
        return ''

    def get_author_role(self, obj):
        if obj.user and (
            obj.user.is_staff
            or obj.user.is_superuser
            or getattr(obj.user, 'role', '') in ['admin', 'staff', 'instructor']
        ):
            return 'Instructor & Moderator'
        return 'Community Member'


class CommunityPostSerializer(serializers.ModelSerializer):
    user = serializers.PrimaryKeyRelatedField(read_only=True)
    group = serializers.PrimaryKeyRelatedField(
        queryset=CommunityGroup.objects.all(), 
        required=False, 
        allow_null=True
    )
    author_name = serializers.SerializerMethodField()
    author_avatar = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()
    tags = serializers.SerializerMethodField()
    replies_count = serializers.SerializerMethodField()
    comments = CommunityCommentSerializer(many=True, read_only=True)

    class Meta:
        model = CommunityPost
        fields = '__all__'
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def get_author_name(self, obj):
        if obj.user:
            name = f"{obj.user.first_name or ''} {obj.user.last_name or ''}".strip()
            return name or obj.user.username or obj.user.email
        return 'Community Member'

    def get_author_avatar(self, obj):
        if obj.user and getattr(obj.user, 'avatar', None):
            return obj.user.avatar
        if obj.user and getattr(obj.user, 'profile_image', None):
            return obj.user.profile_image
        return ''

    def get_author_role(self, obj):
        if obj.user:
            if obj.user.is_staff or obj.user.is_superuser:
                return 'Instructor & Moderator'
            return 'Enrolled Student'
        return 'Community Member'

    def get_tags(self, obj):
        cat = getattr(obj, 'category', '') or 'General'
        return [cat, 'Discussion']

    def get_replies_count(self, obj):
        if hasattr(obj, 'comments'):
            return obj.comments.count()
        return 0


class CommunityGroupSerializer(serializers.ModelSerializer):
    class Meta:
        model = CommunityGroup
        fields = '__all__'
        read_only_fields = ['id', 'created_at']


__all__ = [
    'CommunityGroupSerializer',
    'CommunityPostSerializer',
    'CommunityCommentSerializer',
]
