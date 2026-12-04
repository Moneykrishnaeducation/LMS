from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.response import Response
from .models import Conversation
from .serializers import ConversationSerializer


class ConversationViewSet(viewsets.ModelViewSet):
    queryset = Conversation.objects.all().order_by('-created_at')
    serializer_class = ConversationSerializer
    permission_classes = [permissions.IsAuthenticated]


class MessageViewSet(viewsets.ViewSet):
    """
    Compatibility endpoint storing messages inside Conversation.messages JSONField.
    """
    permission_classes = [permissions.IsAuthenticated]

    def list(self, request):
        conv_id = request.query_params.get('conversation')
        if conv_id and str(conv_id).isdigit():
            conv = Conversation.objects.filter(pk=int(conv_id)).first()
            return Response(list(conv.messages or []) if conv else [])
        all_msgs = []
        for conv in Conversation.objects.all().only('id', 'messages'):
            all_msgs.extend(conv.messages or [])
        return Response(all_msgs)

    def create(self, request):
        conv_id = request.data.get('conversation')
        content = (request.data.get('content') or request.data.get('message_text') or '').strip()
        if not content:
            return Response({'detail': 'Message content is required.'}, status=status.HTTP_400_BAD_REQUEST)
        conv = Conversation.objects.filter(pk=conv_id).first() if conv_id else None
        if not conv:
            conv = Conversation.objects.create(conversation_type='direct', messages=[])
        msgs = list(conv.messages or [])
        next_id = max((int(m.get('id') or 0) for m in msgs), default=0) + 1
        entry = {
            'id': next_id,
            'conversation': conv.id,
            'sender': request.user.id,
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
