from rest_framework import permissions, viewsets
from ..models import SupportTicket
from ..serializers.support import SupportTicketSerializer
from apps.roles_permissions.roles_permissions__mixins import RoleQuerySetMixin
from apps.roles_permissions.roles_permissions__permissions import IsAccountManager


class SupportTicketViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = SupportTicket.objects.all().select_related('user', 'assigned_staff').order_by('-created_at')
    serializer_class = SupportTicketSerializer
    permission_classes = [permissions.IsAuthenticated]
    user_field = 'user'

    def get_permissions(self):
        if self.action in ['update', 'partial_update', 'destroy']:
            return [IsAccountManager()]
        return [permissions.IsAuthenticated()]

    def perform_create(self, serializer):
        serializer.save(
            user=self.request.user,
            assigned_staff=None,
            status='open',
            replies=[],
            resolved_at=None,
        )


__all__ = ['SupportTicketViewSet']
