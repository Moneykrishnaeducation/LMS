from rest_framework import viewsets, permissions, status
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

    def create(self, request, *args, **kwargs):
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if 'course_id' in data and 'course' not in data:
            data['course'] = data['course_id']
        if 'instructor_id' in data and 'instructor' not in data:
            data['instructor'] = data['instructor_id']
        if 'instructor' not in data and request.user.is_authenticated:
            data['instructor'] = request.user.id
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if 'course_id' in data and 'course' not in data:
            data['course'] = data['course_id']
        if 'instructor_id' in data and 'instructor' not in data:
            data['instructor'] = data['instructor_id']
        serializer = self.get_serializer(instance, data=data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(serializer.data)

    def perform_create(self, serializer):
        instructor = serializer.validated_data.get('instructor')
        if not instructor and self.request.user.is_authenticated:
            serializer.save(instructor=self.request.user)
        else:
            serializer.save()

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
            qs = LiveClassParticipant.objects.all().select_related('live_class', 'student')
        else:
            qs = LiveClassParticipant.objects.filter(student=user).select_related('live_class', 'student')
        
        live_class_id = self.request.query_params.get('live_class')
        if live_class_id:
            qs = qs.filter(live_class_id=live_class_id)
        return qs


__all__ = ['LiveClassViewSet', 'LiveClassParticipantViewSet']
