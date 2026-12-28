from rest_framework import serializers

from ..models import WebsitePage, BlogPost, WebsiteMenu


class WebsitePageSerializer(serializers.ModelSerializer):
    # Preserve the frontend's CMS contract while keeping storage names explicit.
    content = serializers.JSONField(source="page_content", required=False)
    is_published = serializers.SerializerMethodField()
    last_updated = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = WebsitePage
        fields = (
            "id", "title", "slug", "content", "is_published", "last_updated",
            "meta_title", "meta_description", "featured_image", "status",
            "published_at", "created_by", "created_at", "updated_at",
        )
        read_only_fields = ("created_by", "created_at", "updated_at", "published_at")

    def get_is_published(self, obj):
        return obj.status == "published"

    def validate(self, attrs):
        if "is_published" in self.initial_data:
            attrs["status"] = "published" if self.initial_data["is_published"] else "draft"
        return attrs


class BlogPostSerializer(serializers.ModelSerializer):
    class Meta:
        model = BlogPost
        fields = "__all__"
        read_only_fields = ("author", "created_at", "updated_at", "published_at")


class WebsiteMenuSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebsiteMenu
        fields = "__all__"
        read_only_fields = ("created_at",)
