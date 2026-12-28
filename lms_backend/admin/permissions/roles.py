from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsRole(BasePermission):
    allowed_roles = ()

    def _effective_role(self, user):
        explicit = (getattr(user, "role", None) or "").strip().lower()
        if getattr(user, "is_superuser", False) or explicit == "admin":
            return "admin"
        if explicit == "staff" or getattr(user, "is_staff", False):
            return "staff"
        return "student"

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and (
            user.is_superuser or self._effective_role(user) in self.allowed_roles
        ))


class IsAdminRole(IsRole):
    allowed_roles = ("admin",)


class IsStaffRole(IsRole):
    allowed_roles = ("staff",)


class IsStudentRole(IsRole):
    allowed_roles = ("student",)


class IsAdminOrStaff(IsRole):
    allowed_roles = ("admin", "staff")


class IsOwnerOrAdmin(BasePermission):
    owner_field = "student"

    def has_object_permission(self, request, view, obj):
        if request.user.is_superuser or getattr(request.user, "role", None) == "admin":
            return True
        owner = getattr(obj, self.owner_field, None)
        return owner == request.user
