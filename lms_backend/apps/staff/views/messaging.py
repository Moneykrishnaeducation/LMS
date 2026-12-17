from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from django.db.models import Q
from django.contrib.auth import get_user_model
from apps.roles_permissions.roles_permissions__permissions import is_account_manager_user
from ..models import Conversation
from ..serializers.messaging import ConversationSerializer


class ConversationViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Conversation.objects.all().order_by('-created_at')
    serializer_class = ConversationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if is_account_manager_user(user):
            return Conversation.objects.all().order_by('-created_at')
        # The legacy conversation schema stores participants inside each message.
        # Only return conversations where the user is a sender or a declared recipient.
        return Conversation.objects.filter(
            Q(messages__contains=[{'sender': user.id}]) |
            Q(messages__contains=[{'recipient_ids': [user.id]}])
        ).order_by('-created_at')


class MessageViewSet(viewsets.ViewSet):
    """
    Compatibility endpoint storing messages inside Conversation.messages JSONField.
    """
    permission_classes = [permissions.IsAuthenticated]

    def list(self, request):
        conv_id = request.query_params.get('conversation')
        conversations = Conversation.objects.all().only('id', 'messages')
        if conv_id and str(conv_id).isdigit():
            conversations = conversations.filter(pk=int(conv_id))
        if not is_account_manager_user(request.user):
            conversations = conversations.filter(
                Q(messages__contains=[{'sender': request.user.id}]) |
                Q(messages__contains=[{'recipient_ids': [request.user.id]}])
            )
        all_msgs = []
        for conv in conversations:
            all_msgs.extend(conv.messages or [])
        # Do not return messages authored by or addressed to unrelated users.
        if not is_account_manager_user(request.user):
            all_msgs = [
                message for message in all_msgs
                if str(message.get('sender')) == str(request.user.id)
                or str(request.user.id) in [str(value) for value in (message.get('recipient_ids') or [])]
            ]
        return Response(all_msgs)

    def create(self, request):
        conv_id = request.data.get('conversation')
        content = (request.data.get('content') or request.data.get('message_text') or '').strip()
        if not content:
            return Response({'detail': 'Message content is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if conv_id:
            conv = Conversation.objects.filter(pk=conv_id).first()
            if not conv:
                return Response({'detail': 'Conversation not found.'}, status=status.HTTP_404_NOT_FOUND)
            if not is_account_manager_user(request.user):
                allowed = (
                    Conversation.objects.filter(pk=conv.pk).filter(
                        Q(messages__contains=[{'sender': request.user.id}]) |
                        Q(messages__contains=[{'recipient_ids': [request.user.id]}])
                    ).exists()
                )
                if not allowed:
                    return Response({'detail': 'You are not a participant in this conversation.'}, status=status.HTTP_404_NOT_FOUND)
            recipient_ids = []
        else:
            recipient_id = request.data.get('recipient_id')
            if not recipient_id:
                return Response({'detail': 'recipient_id is required to start a conversation.'}, status=status.HTTP_400_BAD_REQUEST)
            recipient = get_user_model().objects.filter(pk=recipient_id, is_active=True).first()
            if not recipient:
                return Response({'detail': 'Recipient not found.'}, status=status.HTTP_404_NOT_FOUND)
            recipient_ids = [recipient.id]
            conv = Conversation.objects.create(conversation_type='direct', messages=[])
        msgs = list(conv.messages or [])
        next_id = max((int(m.get('id') or 0) for m in msgs), default=0) + 1
        entry = {
            'id': next_id,
            'conversation': conv.id,
            'sender': request.user.id,
            'recipient_ids': recipient_ids,
            'message_text': content,
            'attachment_url': request.data.get('attachment_url'),
            'is_edited': False,
            'created_at': timezone.now().isoformat(),
        }
        msgs.append(entry)
        conv.messages = msgs
        conv.save(update_fields=['messages'])
        return Response(entry, status=status.HTTP_201_CREATED)


__all__ = ['ConversationViewSet', 'MessageViewSet']
