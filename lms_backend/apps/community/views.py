from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from .models import CommunityGroup, CommunityPost, CommunityComment
from .serializers import CommunityGroupSerializer, CommunityPostSerializer, CommunityCommentSerializer

User = get_user_model()


class CommunityGroupViewSet(viewsets.ModelViewSet):
    queryset = CommunityGroup.objects.all().order_by('-created_at')
    serializer_class = CommunityGroupSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else (User.objects.filter(is_staff=True).first() or User.objects.first())
        serializer.save(created_by=user)


class CommunityPostViewSet(viewsets.ModelViewSet):
    queryset = CommunityPost.objects.all().select_related('user', 'group').prefetch_related('comments__user').order_by('-is_pinned', '-created_at')
    serializer_class = CommunityPostSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else (User.objects.filter(is_staff=True).first() or User.objects.first())
        group = serializer.validated_data.get('group')
        if not group:
            group = CommunityGroup.objects.first()
            if not group:
                group = CommunityGroup.objects.create(
                    name='Global Community & Discussions Hub',
                    description='Official peer discussions, technical architecture Q&A, and project feedback.',
                    created_by=user
                )
        serializer.save(user=user, group=group)

    @action(detail=True, methods=['post'], permission_classes=[permissions.AllowAny], url_path='upvote')
    def upvote(self, request, pk=None):
        post = self.get_object()
        post.upvotes = (post.upvotes or 0) + 1
        post.save(update_fields=['upvotes'])
        return Response({'id': post.id, 'upvotes': post.upvotes})


class CommunityCommentViewSet(viewsets.ModelViewSet):
    queryset = CommunityComment.objects.all().select_related('user', 'post').order_by('created_at')
    serializer_class = CommunityCommentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def perform_create(self, serializer):
        user = self.request.user if self.request.user.is_authenticated else (User.objects.filter(is_staff=True).first() or User.objects.first())
        serializer.save(user=user)


__all__ = ['CommunityGroupViewSet', 'CommunityPostViewSet', 'CommunityCommentViewSet']
