from apps.roles_permissions.roles_permissions__permissions import (
    IsAdmin,
    IsAdminOrReadOnly,
    is_admin_user,
    is_staff_or_admin_user,
)

IsAdminOnly = IsAdmin

__all__ = [
    'is_admin_user',
    'is_staff_or_admin_user',
    'IsAdminOrReadOnly',
    'IsAdminOnly',
    'IsAdmin',
]
