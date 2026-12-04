from rest_framework import viewsets
from .models import Order, OrderItem, Transaction
from .serializers import OrderSerializer, OrderItemSerializer, TransactionSerializer
from apps.roles_permissions.mixins import RoleQuerySetMixin
from apps.roles_permissions.permissions import IsStaffOrAdminOrAuthenticatedReadOnly


class OrderViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = Order.objects.all().select_related('user').order_by('-created_at')
    serializer_class = OrderSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]
    user_field = 'user'


class OrderItemViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = OrderItem.objects.all().select_related('order', 'course', 'membership_plan')
    serializer_class = OrderItemSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]
    user_field = 'order__user'


class TransactionViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = Transaction.objects.all().select_related('order', 'user').order_by('-created_at')
    serializer_class = TransactionSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]
    user_field = 'user'


__all__ = ['OrderViewSet', 'OrderItemViewSet', 'TransactionViewSet']
