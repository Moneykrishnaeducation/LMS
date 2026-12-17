from rest_framework import serializers
from ..models import CommunityPost
from apps.roles_permissions.roles_permissions__permissions import is_staff_or_admin_user


class CommunityPostSerializer(serializers.ModelSerializer):
    user = serializers.PrimaryKeyRelatedField(read_only=True)
    author_name = serializers.SerializerMethodField()
    author_avatar = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()
    tags = serializers.SerializerMethodField()
    replies_count = serializers.SerializerMethodField()

    class Meta:
        model = CommunityPost
        fields = '__all__'
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        if not is_staff_or_admin_user(user):
            for field_name in ('is_pinned', 'upvotes', 'comments', 'status', 'group_name', 'group_description', 'group_privacy'):
                if field_name in fields:
                    fields[field_name].read_only = True
        return fields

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
        return len(obj.comments or [])


__all__ = ['CommunityPostSerializer']
