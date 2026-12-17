from apps.admin.audit_logs__utils import log_audit_event
from .roles_permissions__permissions import ADMIN_ROLE_CODES, STAFF_ONLY_ROLE_CODES, user_has_role


class RoleQuerySetMixin:
    """
    Mixin to filter a ViewSet queryset based on the authenticated user's role.
    Users holding one of `full_access_roles` see all records; other authenticated
    users only see records linked to them via `user_field`.
    """
    user_field = 'user'
    full_access_roles = list(ADMIN_ROLE_CODES | STAFF_ONLY_ROLE_CODES)

    def get_queryset(self):
        queryset = super().get_queryset()
        user = getattr(self.request, 'user', None)

        if not (user and user.is_authenticated):
            return queryset.none()

        if user_has_role(user, self.full_access_roles):
            return queryset

        return queryset.filter(**{self.user_field: user})


class AuditLoggingMixin:
    """Mixin to consistently log create/update/delete actions to AuditLog."""
    audit_module = 'general'

    def perform_create(self, serializer):
        instance = serializer.save()
        log_audit_event(
            action=f"{instance.__class__.__name__.upper()}_CREATED",
            module=self.audit_module,
            user=self.request.user if self.request.user.is_authenticated else None,
            request=self.request,
            object_type=instance.__class__.__name__,
            object_id=str(instance.pk),
            new_values={'id': instance.pk},
        )
        return instance

    def perform_update(self, serializer):
        instance = serializer.save()
        log_audit_event(
            action=f"{instance.__class__.__name__.upper()}_UPDATED",
            module=self.audit_module,
            user=self.request.user if self.request.user.is_authenticated else None,
            request=self.request,
            object_type=instance.__class__.__name__,
            object_id=str(instance.pk),
            new_values={'id': instance.pk},
        )
        return instance
