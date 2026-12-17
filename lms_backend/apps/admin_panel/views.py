from rest_framework import viewsets

from apps.accounts.models import AdminProfile
from apps.roles_permissions.permissions import RoleBasedPermission
from .serializers import AdminProfileSerializer


class AdminPanelPermission(RoleBasedPermission):
    allowed_roles = ('admin',)


class AdminProfileViewSet(viewsets.ReadOnlyModelViewSet):
    """Read-only administrator directory; profile creation stays in role provisioning."""
    queryset = AdminProfile.objects.select_related('user').all().order_by('id')
    serializer_class = AdminProfileSerializer
    permission_classes = (AdminPanelPermission,)
