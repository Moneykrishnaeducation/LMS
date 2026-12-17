from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from ..models import CommunityPost
from ..serializers.community import CommunityPostSerializer
from apps.roles_permissions.roles_permissions__permissions import is_admin_user, is_staff_or_admin_user

_is_admin_user = is_admin_user
_is_staff_or_admin_user = is_staff_or_admin_user


class CommunityPostViewSet(viewsets.ModelViewSet):
    queryset = CommunityPost.objects.all().select_related('user').order_by('-is_pinned', '-created_at')
    serializer_class = CommunityPostSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        base_qs = CommunityPost.objects.select_related('user').order_by('-is_pinned', '-created_at')
        if not user or not user.is_authenticated:
            return base_qs.none()
        if _is_staff_or_admin_user(user):
            return base_qs
        return base_qs.filter(user=user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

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
        comments = list(post.comments or [])
        next_id = max((int(c.get('id') or 0) for c in comments), default=0) + 1
        now_iso = timezone.now().isoformat()
        author_name = f"{user.first_name or ''} {user.last_name or ''}".strip() or user.username or user.email
        author_avatar = getattr(user, 'avatar', None) or getattr(user, 'profile_image', None) or ''
        author_role = (
            'Instructor & Moderator'
            if (user.is_staff or user.is_superuser or getattr(user, 'role', '') in ['admin', 'staff', 'instructor'])
            else 'Community Member'
        )
        reply_entry = {
            'id': next_id,
            'post': post.id,
            'user': user.id,
            'author_name': author_name,
            'author_avatar': author_avatar,
            'author_role': author_role,
            'parent': None,
            'comment': comment_text.strip(),
            'created_at': now_iso,
            'updated_at': now_iso,
        }
        comments.append(reply_entry)
        post.comments = comments
        post.save(update_fields=['comments', 'updated_at'])

        try:
            if post.user_id and post.user_id != user.id:
                from apps.students.notifications__services import send_notification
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
        return Response(reply_entry, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated], url_path='upvote')
    def upvote(self, request, pk=None):
        post = self.get_object()
        post.upvotes = (post.upvotes or 0) + 1
        post.save(update_fields=['upvotes'])
        return Response({'id': post.id, 'upvotes': post.upvotes})


__all__ = ['CommunityPostViewSet']
