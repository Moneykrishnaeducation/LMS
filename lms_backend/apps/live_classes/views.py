from rest_framework import viewsets, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import LiveClass, LiveClassParticipant
from .serializers import LiveClassSerializer, LiveClassParticipantSerializer


class LiveClassViewSet(viewsets.ModelViewSet):
    queryset = LiveClass.objects.all().select_related('course', 'instructor').prefetch_related('participants')
    serializer_class = LiveClassSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def register(self, request, pk=None):
        live_class = self.get_object()
        participant = LiveClassParticipant.objects.filter(
            live_class=live_class,
            student=request.user
        ).first()

        if participant:
            if participant.status == 'registered':
                participant.status = 'cancelled'
            else:
                participant.status = 'registered'
            participant.save()
        else:
            participant = LiveClassParticipant.objects.create(
                live_class=live_class,
                student=request.user,
                status='registered'
            )

        serializer = self.get_serializer(live_class)
        return Response(serializer.data)


class LiveClassParticipantViewSet(viewsets.ModelViewSet):
    queryset = LiveClassParticipant.objects.all().select_related('live_class', 'student')
    serializer_class = LiveClassParticipantSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return LiveClassParticipant.objects.none()
        if user.is_staff or getattr(user, 'role', '') in ['admin', 'staff', 'instructor']:
            return LiveClassParticipant.objects.all().select_related('live_class', 'student')
        return LiveClassParticipant.objects.filter(student=user).select_related('live_class', 'student')


__all__ = ['LiveClassViewSet', 'LiveClassParticipantViewSet']
