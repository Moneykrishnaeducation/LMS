from rest_framework import viewsets
from apps.roles_permissions.roles_permissions__permissions import IsAdminOrReadOnly, IsStaffOrAdmin
from ..models import Organization, OrganizationUser
from ..serializers.organizations import OrganizationSerializer, OrganizationUserSerializer


class OrganizationViewSet(viewsets.ModelViewSet):
    queryset = Organization.objects.all()
    serializer_class = OrganizationSerializer
    permission_classes = [IsAdminOrReadOnly]


class OrganizationUserViewSet(viewsets.ModelViewSet):
    queryset = OrganizationUser.objects.all().select_related('organization', 'user')
    serializer_class = OrganizationUserSerializer
    permission_classes = [IsStaffOrAdmin]


__all__ = ['OrganizationViewSet', 'OrganizationUserViewSet']
