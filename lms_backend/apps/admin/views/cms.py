from rest_framework import viewsets
from apps.roles_permissions.roles_permissions__permissions import IsAdminOrReadOnly
from ..models import WebsitePage, BlogPost, WebsiteMenu
from ..serializers.cms import WebsitePageSerializer, BlogPostSerializer, WebsiteMenuSerializer


class WebsitePageViewSet(viewsets.ModelViewSet):
    queryset = WebsitePage.objects.all()
    serializer_class = WebsitePageSerializer
    permission_classes = [IsAdminOrReadOnly]


class BlogPostViewSet(viewsets.ModelViewSet):
    queryset = BlogPost.objects.all()
    serializer_class = BlogPostSerializer
    permission_classes = [IsAdminOrReadOnly]


class WebsiteMenuViewSet(viewsets.ModelViewSet):
    queryset = WebsiteMenu.objects.all()
    serializer_class = WebsiteMenuSerializer
    permission_classes = [IsAdminOrReadOnly]


__all__ = ['WebsitePageViewSet', 'BlogPostViewSet', 'WebsiteMenuViewSet']
