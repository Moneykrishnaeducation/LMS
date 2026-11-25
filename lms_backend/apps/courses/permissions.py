from rest_framework import permissions


def is_admin_user(user):
    if not user or not user.is_authenticated:
        return False
    if getattr(user, 'is_superuser', False):
        return True
    if hasattr(user, 'user_roles'):
        codes = list(user.user_roles.values_list('role__code', flat=True))
        for c in codes:
            if 'admin' in c.lower():
                return True
    return False


class IsAdminOrReadOnly(permissions.BasePermission):
    """Allow read-only access for viewing, but restrict write actions to Admin users only."""
    message = 'Only administrators are permitted to upload or modify course contents.'

    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        return is_admin_user(request.user)


class IsAdminOnly(permissions.BasePermission):
    """Restrict all access (such as course media uploads) to Admin users only."""
    message = 'Only administrators are permitted to upload course videos and contents.'

    def has_permission(self, request, view):
        return is_admin_user(request.user)
