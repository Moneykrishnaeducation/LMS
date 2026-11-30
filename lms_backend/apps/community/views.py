from django.db.models import Q
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from .models import CommunityGroup, CommunityPost, CommunityComment
from .serializers import CommunityGroupSerializer, CommunityPostSerializer, CommunityCommentSerializer

User = get_user_model()


def _is_admin_user(user):
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser:
        return True
    try:
        return user.user_roles.filter(role__code__iexact='ADMIN').exists()
    except Exception:
        return False


def _is_staff_or_admin_user(user):
    if _is_admin_user(user):
        return True
    if not user or not user.is_authenticated:
        return False
    if user.is_staff:
        return True
    try:
        return user.user_roles.filter(
            role__code__in=['ADMIN', 'STAFF', 'SUPPORT_STAFF', 'INSTRUCTOR', 'CONTENT_MANAGER']
        ).exists()
    except Exception:
        return False


class CommunityGroupViewSet(viewsets.ModelViewSet):
    queryset = CommunityGroup.objects.all().order_by('-created_at')
    serializer_class = CommunityGroupSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class CommunityPostViewSet(viewsets.ModelViewSet):
    queryset = CommunityPost.objects.all().select_related('user', 'group').prefetch_related('comments__user').order_by('-is_pinned', '-created_at')
    serializer_class = CommunityPostSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        base_qs = CommunityPost.objects.select_related('user', 'group').prefetch_related('comments__user').order_by('-is_pinned', '-created_at')
        if not user or not user.is_authenticated:
            return base_qs.none()
        if _is_staff_or_admin_user(user):
            return base_qs
        return base_qs.filter(user=user)

    def perform_create(self, serializer):
        user = self.request.user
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

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated], url_path='reply')
    def reply(self, request, pk=None):
        user = request.user
        if not _is_staff_or_admin_user(user):
            return Response(
                {'detail': 'Only instructors and staff can post official replies.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        comment_text = request.data.get('comment', '')
        if not isinstance(comment_text, str) or not comment_text.strip():
            return Response(
                {'comment': ['This field may not be blank.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        post = self.get_object()
        serializer = CommunityCommentSerializer(
            data={'post': post.id, 'comment': comment_text.strip()},
            context=self.get_serializer_context(),
        )
        serializer.is_valid(raise_exception=True)
        reply = serializer.save(user=user)
        try:
            if post.user_id and post.user_id != user.id:
                from apps.notifications.services import send_notification
                replier_name = user.get_full_name() or user.username or user.email
                send_notification(
                    post.user,
                    title=f"New Reply on: {post.title[:80]}",
                    message=f"{replier_name} replied to your community discussion: \"{comment_text.strip()[:140]}\"",
                    notification_type='community',
                    reference_type='community_post',
                    reference_id=post.id,
                )
        except Exception:
            pass
        return Response(
            CommunityCommentSerializer(reply, context=self.get_serializer_context()).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated], url_path='upvote')
    def upvote(self, request, pk=None):
        post = self.get_object()
        post.upvotes = (post.upvotes or 0) + 1
        post.save(update_fields=['upvotes'])
        return Response({'id': post.id, 'upvotes': post.upvotes})


class CommunityCommentViewSet(viewsets.ModelViewSet):
    queryset = CommunityComment.objects.all().select_related('user', 'post').order_by('created_at')
    serializer_class = CommunityCommentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        base_qs = CommunityComment.objects.select_related('user', 'post').order_by('created_at')
        if not user or not user.is_authenticated:
            return base_qs.none()
        if _is_staff_or_admin_user(user):
            return base_qs
        return base_qs.filter(Q(user=user) | Q(post__user=user))

    def perform_create(self, serializer):
        comment = serializer.save(user=self.request.user)
        try:
            post = comment.post
            if post and post.user_id and post.user_id != self.request.user.id:
                from apps.notifications.services import send_notification
                replier_name = self.request.user.get_full_name() or self.request.user.username or self.request.user.email
                send_notification(
                    post.user,
                    title=f"New Reply on: {post.title[:80]}",
                    message=f"{replier_name} commented on your topic: \"{str(comment.comment)[:140]}\"",
                    notification_type='community',
                    reference_type='community_post',
                    reference_id=post.id,
                )
        except Exception:
            pass


__all__ = ['CommunityGroupViewSet', 'CommunityPostViewSet', 'CommunityCommentViewSet']
