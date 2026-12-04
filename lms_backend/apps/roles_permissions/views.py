from rest_framework import viewsets, permissions
from rest_framework.views import APIView
from rest_framework.response import Response

from .models import Role, Permission, RolePermission, UserRole
from .serializers import (
    RoleSerializer,
    PermissionSerializer,
    RolePermissionSerializer,
    UserRoleSerializer,
)
from .permissions import (
    IsAdmin,
    AdminOrStaffReadOnly,
    get_primary_role,
    get_user_role_codes,
    get_user_permission_codes,
)


class RoleViewSet(viewsets.ModelViewSet):
    queryset = Role.objects.all().prefetch_related('role_permissions__permission', 'user_roles').order_by('id')
    serializer_class = RoleSerializer
    permission_classes = [AdminOrStaffReadOnly]


class PermissionViewSet(viewsets.ModelViewSet):
    queryset = Permission.objects.all().order_by('module', 'code')
    serializer_class = PermissionSerializer
    permission_classes = [AdminOrStaffReadOnly]


class RolePermissionViewSet(viewsets.ModelViewSet):
    queryset = RolePermission.objects.all().select_related('role', 'permission').order_by('id')
    serializer_class = RolePermissionSerializer
    permission_classes = [IsAdmin]


class UserRoleViewSet(viewsets.ModelViewSet):
    queryset = UserRole.objects.all().select_related('user', 'role', 'assigned_by').order_by('-assigned_at')
    serializer_class = UserRoleSerializer
    permission_classes = [IsAdmin]

    def perform_create(self, serializer):
        serializer.save(assigned_by=self.request.user)


class MyPermissionsView(APIView):
    """Return the authenticated user's resolved primary role, role codes, and permission codes."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response({
            'user_id': user.id,
            'email': user.email,
            'role': get_primary_role(user),
            'roles': sorted(get_user_role_codes(user)),
            'permissions': sorted(get_user_permission_codes(user)),
            'is_staff': bool(user.is_staff),
            'is_superuser': bool(user.is_superuser),
        })


__all__ = [
    'RoleViewSet',
    'PermissionViewSet',
    'RolePermissionViewSet',
    'UserRoleViewSet',
    'MyPermissionsView',
]
