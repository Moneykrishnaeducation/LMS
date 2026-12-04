from rest_framework import viewsets
from .models import Subscription, SubscriptionInvoice
from .serializers import SubscriptionSerializer, SubscriptionInvoiceSerializer
from apps.roles_permissions.mixins import RoleQuerySetMixin
from apps.roles_permissions.permissions import IsStaffOrAdminOrAuthenticatedReadOnly


class SubscriptionViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = Subscription.objects.all().select_related('user', 'membership_plan').order_by('-created_at')
    serializer_class = SubscriptionSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]
    user_field = 'user'


class SubscriptionInvoiceViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = SubscriptionInvoice.objects.all().select_related('subscription', 'subscription__user').order_by('-created_at')
    serializer_class = SubscriptionInvoiceSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]
    user_field = 'subscription__user'


__all__ = ['SubscriptionViewSet', 'SubscriptionInvoiceViewSet']
