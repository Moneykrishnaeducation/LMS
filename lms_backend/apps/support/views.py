from rest_framework import permissions, viewsets
from .models import SupportTicket
from .serializers import SupportTicketSerializer
from apps.roles_permissions.mixins import RoleQuerySetMixin


class SupportTicketViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = SupportTicket.objects.all().select_related('user', 'assigned_staff').order_by('-created_at')
    serializer_class = SupportTicketSerializer
    permission_classes = [permissions.IsAuthenticated]
    user_field = 'user'

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


__all__ = ['SupportTicketViewSet']
