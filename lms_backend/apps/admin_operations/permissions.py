from rest_framework.permissions import BasePermission

from apps.roles_permissions.roles_permissions__permissions import (
    get_user_permission_codes,
    is_admin_user,
)


class AdminOperationsPermission(BasePermission):
    """Allow Admin-role users and enforce granular grants for non-admin users."""

    message = "You do not have the required Admin Operations permission."

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if not (user and user.is_authenticated and user.is_active):
            return False

        # Keep Admin role semantics consistent with the shared RBAC helpers.
        # Superusers are included by is_admin_user; ordinary Admin-role users
        # must not be blocked merely because their granular grants were not
        # individually seeded/assigned.
        if is_admin_user(user):
            return True

        permission_map = getattr(view, "permission_map", {}) or {}
        action = getattr(view, "action", None)
        code = permission_map.get(action) or permission_map.get(request.method)
        if not code:
            code = getattr(view, "required_permission", None)
        if not code:
            return False

        granted = get_user_permission_codes(user)
        return code.lower() in granted or "all_access" in granted or "*" in granted
