from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import Notification, NotificationPreference
from .serializers import NotificationSerializer, NotificationPreferenceSerializer
from .services import broadcast_notification, get_or_create_preferences


def _is_admin_or_staff(user) -> bool:
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser or user.is_staff:
        return True
    try:
        return user.user_roles.filter(
            role__code__in=['ADMIN', 'STAFF', 'SUPPORT_STAFF', 'INSTRUCTOR']
        ).exists()
    except Exception:
        return False


class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        scope = (self.request.query_params.get('scope') or '').strip().lower()
        if scope == 'all' and _is_admin_or_staff(user):
            qs = Notification.objects.all().select_related('user').order_by('-created_at')
        else:
            qs = Notification.objects.filter(user=user).order_by('-created_at')

        is_read_param = self.request.query_params.get('is_read')
        if is_read_param is not None:
            val = str(is_read_param).strip().lower()
            if val in ('true', '1'):
                qs = qs.filter(is_read=True)
            elif val in ('false', '0'):
                qs = qs.filter(is_read=False)

        notif_type = self.request.query_params.get('notification_type')
        if notif_type:
            qs = qs.filter(notification_type=notif_type)

        return qs

    def create(self, request, *args, **kwargs):
        user = request.user
        target_user_id = request.data.get('user')
        if target_user_id:
            if not _is_admin_or_staff(user) and str(target_user_id) != str(user.id):
                return Response(
                    {'detail': 'You do not have permission to send notifications to other users.'},
                    status=status.HTTP_403_FORBIDDEN,
                )
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            instance = serializer.save()
            return Response(self.get_serializer(instance).data, status=status.HTTP_201_CREATED)

        if not _is_admin_or_staff(user):
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            instance = serializer.save(user=user)
            return Response(self.get_serializer(instance).data, status=status.HTTP_201_CREATED)

        title = (request.data.get('title') or '').strip()
        message = (request.data.get('message') or '').strip()
        if not title or not message:
            return Response(
                {'detail': 'Both title and message are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        notification_type = request.data.get('notification_type') or 'info'
        target_group = request.data.get('reference_type') or request.data.get('target_group') or 'All Users'
        created = broadcast_notification(
            title=title,
            message=message,
            notification_type=notification_type,
            target_group=target_group,
        )
        if created:
            payload = self.get_serializer(created[0]).data
            payload['dispatched_count'] = len(created)
            return Response(payload, status=status.HTTP_201_CREATED)
        return Response(
            {
                'title': title,
                'message': message,
                'notification_type': notification_type,
                'reference_type': target_group,
                'dispatched_count': 0,
            },
            status=status.HTTP_201_CREATED,
        )

    def perform_update(self, serializer):
        instance = serializer.instance
        if instance.user_id != self.request.user.id and not _is_admin_or_staff(self.request.user):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Cannot modify another user notification.')
        is_read = serializer.validated_data.get('is_read')
        if is_read and not instance.read_at:
            serializer.save(read_at=timezone.now())
        elif is_read is False:
            serializer.save(read_at=None)
        else:
            serializer.save()

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.user_id != request.user.id and not _is_admin_or_staff(request.user):
            return Response(
                {'detail': 'Cannot delete another user notification.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        self.perform_destroy(instance)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['get'], url_path='unread-count')
    def unread_count(self, request):
        count = Notification.objects.filter(user=request.user, is_read=False).count()
        return Response({'unread_count': count})

    @action(detail=True, methods=['post', 'patch'], url_path='mark-read')
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        if notification.user_id != request.user.id and not _is_admin_or_staff(request.user):
            return Response(
                {'detail': 'Cannot mark another user notification as read.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not notification.is_read:
            notification.is_read = True
            notification.read_at = timezone.now()
            notification.save(update_fields=['is_read', 'read_at'])
        return Response(self.get_serializer(notification).data)

    @action(detail=False, methods=['post'], url_path='mark-all-read')
    def mark_all_read(self, request):
        now = timezone.now()
        updated = Notification.objects.filter(user=request.user, is_read=False).update(
            is_read=True,
            read_at=now,
        )
        return Response({'updated_count': updated, 'unread_count': 0})

    @action(detail=False, methods=['post', 'delete'], url_path='clear-read')
    def clear_read(self, request):
        deleted_count, _ = Notification.objects.filter(user=request.user, is_read=True).delete()
        return Response({'deleted_count': deleted_count})


class NotificationPreferenceViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationPreferenceSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if _is_admin_or_staff(user):
            return NotificationPreference.objects.all()
        return NotificationPreference.objects.filter(user=user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=False, methods=['get', 'put', 'patch'], url_path='me')
    def me(self, request):
        prefs = get_or_create_preferences(request.user)
        if request.method == 'GET':
            return Response(self.get_serializer(prefs).data)

        serializer = self.get_serializer(prefs, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


__all__ = ['NotificationViewSet', 'NotificationPreferenceViewSet']
