from django.db.models import Q
from django.utils import timezone
from rest_framework import permissions

ADMIN_ROLE_CODES = frozenset({'super_admin', 'admin', 'administrator'})
INSTRUCTOR_ROLE_CODES = frozenset({'instructor', 'manager'})
STAFF_ONLY_ROLE_CODES = frozenset({'staff', 'support_staff', 'content_manager'})
STAFF_ROLE_CODES = STAFF_ONLY_ROLE_CODES | INSTRUCTOR_ROLE_CODES
STUDENT_ROLE_CODES = frozenset({'student', 'client', 'learner', 'user'})

ROLE_ALIASES = {
    'admin': ADMIN_ROLE_CODES,
    'super_admin': ADMIN_ROLE_CODES,
    'staff': STAFF_ROLE_CODES,
    'support_staff': {'support_staff', 'staff'},
    'instructor': INSTRUCTOR_ROLE_CODES,
    'student': STUDENT_ROLE_CODES,
}


def get_active_user_roles(user):
    """Return active, non-expired UserRole records for an authenticated user."""
    if not user or not getattr(user, 'is_authenticated', False) or not getattr(user, 'is_active', False):
        return []
    if not hasattr(user, 'user_roles'):
        return []
    now = timezone.now()
    try:
        return list(
            user.user_roles.select_related('role').filter(
                role__is_active=True
            ).filter(
                Q(expires_at__isnull=True) | Q(expires_at__gt=now)
            )
        )
    except Exception:
        return []


def get_user_role_codes(user) -> set[str]:
    """
    Resolve all effective lowercase role codes for a user from:
    1. Active, non-expired UserRole assignments
    2. Django `is_superuser` / `is_staff` flags (without letting `is_staff` imply `admin`)
    """
    if not user or not getattr(user, 'is_authenticated', False) or not getattr(user, 'is_active', False):
        return set()

    codes = {
        ur.role.code.strip().lower()
        for ur in get_active_user_roles(user)
        if ur.role and ur.role.code
    }

    if getattr(user, 'is_superuser', False):
        codes.update({'super_admin', 'admin'})

    # Respect explicit `role` attribute if present on custom/mocked user instances
    explicit_role = str(getattr(user, 'role', '') or '').strip().lower()
    if explicit_role:
        codes.add(explicit_role)

    if getattr(user, 'is_staff', False) and not (codes & (ADMIN_ROLE_CODES | STAFF_ROLE_CODES)):
        codes.add('staff')

    if not codes:
        codes.add('student')

    return codes


def get_primary_role(user) -> str:
    """Return the normalized primary role key: admin, instructor, staff, or student."""
    codes = get_user_role_codes(user)
    if codes & ADMIN_ROLE_CODES:
        return 'admin'
    if codes & INSTRUCTOR_ROLE_CODES:
        return 'instructor'
    if codes & STAFF_ONLY_ROLE_CODES:
        return 'staff'
    return 'student'


def _expand_allowed_roles(allowed_roles) -> set[str]:
    expanded = set()
    for role in allowed_roles or []:
        key = str(role or '').strip().lower()
        if not key:
            continue
        expanded.add(key)
        expanded.update(ROLE_ALIASES.get(key, ()))
    return expanded


def user_has_role(user, allowed_roles) -> bool:
    """Check if the user holds at least one of the allowed roles."""
    user_codes = get_user_role_codes(user)
    if not user_codes:
        return False
    target_codes = _expand_allowed_roles(allowed_roles)
    return bool(user_codes & target_codes)


def get_user_permission_codes(user) -> set[str]:
    """Return all granular permission codes granted to the user through active roles."""
    if not user or not getattr(user, 'is_authenticated', False) or not getattr(user, 'is_active', False):
        return set()

    role_ids = [ur.role_id for ur in get_active_user_roles(user)]
    if not role_ids:
        return set()

    from .models import RolePermission

    return {
        code.strip().lower()
        for code in RolePermission.objects.filter(
            role_id__in=role_ids,
            role__is_active=True,
        ).values_list('permission__code', flat=True)
        if code
    }


def user_has_permission(user, permission_code: str) -> bool:
    """Check whether the user has a specific granular permission code (or admin access)."""
    if not permission_code:
        return True
    if not user or not getattr(user, 'is_authenticated', False) or not getattr(user, 'is_active', False):
        return False
    if is_admin_user(user):
        return True
    perm_codes = get_user_permission_codes(user)
    return permission_code.strip().lower() in perm_codes or 'all_access' in perm_codes or '*' in perm_codes


def is_admin_user(user) -> bool:
    """True only for superusers or users assigned an Admin / Super Admin role."""
    return user_has_role(user, ADMIN_ROLE_CODES)


def is_staff_or_admin_user(user) -> bool:
    """True for Admin, Super Admin, Staff, Support Staff, Instructor, Manager, or Content Manager."""
    return user_has_role(user, ADMIN_ROLE_CODES | STAFF_ROLE_CODES)


def is_account_manager_user(user) -> bool:
    """True for administrators and non-instructor staff who manage user accounts."""
    return user_has_role(user, ADMIN_ROLE_CODES | STAFF_ONLY_ROLE_CODES)


def is_instructor_or_admin_user(user) -> bool:
    """True for Admin, Super Admin, Instructor, or Manager."""
    return user_has_role(user, ADMIN_ROLE_CODES | INSTRUCTOR_ROLE_CODES)


class RoleBasedPermission(permissions.BasePermission):
    """
    Base class for role-based DRF permissions (modeled after monitoring system RBAC).
    Subclasses declare `allowed_roles` and optionally `read_only_roles`,
    `allow_anonymous_read`, `allow_admin_override`, or `required_permission`.
    """
    allowed_roles = []
    read_only_roles = []
    allow_anonymous_read = False
    allow_admin_override = True
    required_permission = None
    message = 'You do not have the required role or permission to perform this action.'

    def has_permission(self, request, view):
        if self.allow_anonymous_read and request.method in permissions.SAFE_METHODS:
            return True

        user = getattr(request, 'user', None)
        if not (user and user.is_authenticated and user.is_active):
            return False

        if self.allow_admin_override and is_admin_user(user):
            return True

        permitted = False
        if self.allowed_roles and user_has_role(user, self.allowed_roles):
            permitted = True
        elif (
            request.method in permissions.SAFE_METHODS
            and self.read_only_roles
            and user_has_role(user, self.read_only_roles)
        ):
            permitted = True

        if not permitted:
            return False

        req_perm = getattr(view, 'required_permission', None) or self.required_permission
        if not req_perm and hasattr(view, 'permission_map'):
            perm_map = getattr(view, 'permission_map', {}) or {}
            action = getattr(view, 'action', None)
            req_perm = perm_map.get(action) or perm_map.get(request.method)

        if req_perm:
            return user_has_permission(user, req_perm)

        return True


class IsAdmin(RoleBasedPermission):
    """Restrict access strictly to Administrators / Super Admins."""
    allowed_roles = list(ADMIN_ROLE_CODES)
    message = 'Only administrators are permitted to perform this action.'


class IsStaff(RoleBasedPermission):
    """Allow Staff, Support Staff, Instructors, Managers, Content Managers (and Admins)."""
    allowed_roles = list(STAFF_ROLE_CODES)
    message = 'Only staff members or instructors are permitted to perform this action.'


class IsStaffPanelUser(RoleBasedPermission):
    """Allow staff and instructors to use staff-panel APIs, but deny administrators."""
    allowed_roles = list(STAFF_ROLE_CODES)
    allow_admin_override = False
    message = 'Only staff members or instructors are permitted to access the staff panel.'

    def has_permission(self, request, view):
        if is_admin_user(getattr(request, 'user', None)):
            return False
        return super().has_permission(request, view)


class IsAccountManager(RoleBasedPermission):
    """Restrict account provisioning and administration to admins and support staff."""
    allowed_roles = list(ADMIN_ROLE_CODES | STAFF_ONLY_ROLE_CODES)
    message = 'Only administrators or authorized support staff can manage user accounts.'


class IsInstructor(RoleBasedPermission):
    """Allow Instructors and Managers (and Admins)."""
    allowed_roles = list(INSTRUCTOR_ROLE_CODES)
    message = 'Only instructors are permitted to perform this action.'


class IsStudent(RoleBasedPermission):
    """Allow Students (and Admins via override)."""
    allowed_roles = list(STUDENT_ROLE_CODES)
    message = 'Only students are permitted to perform this action.'


class IsStaffOrAdmin(RoleBasedPermission):
    """Allow Admin, Super Admin, Staff, Support Staff, Instructor, Manager, and Content Manager."""
    allowed_roles = list(ADMIN_ROLE_CODES | STAFF_ROLE_CODES)
    message = 'Only staff or administrators are permitted to perform this action.'


class IsInstructorOrAdmin(RoleBasedPermission):
    """Allow Admin, Super Admin, Instructor, and Manager."""
    allowed_roles = list(ADMIN_ROLE_CODES | INSTRUCTOR_ROLE_CODES)
    message = 'Only instructors or administrators are permitted to perform this action.'


class IsAdminOrReadOnly(RoleBasedPermission):
    """Allow public/authenticated read-only access, but restrict writes to Admin users."""
    allowed_roles = list(ADMIN_ROLE_CODES)
    allow_anonymous_read = True
    message = 'Only administrators are permitted to upload or modify this resource.'


class IsAdminOrAuthenticatedReadOnly(RoleBasedPermission):
    """Allow authenticated read-only access, and restrict write actions to Admin users."""
    allowed_roles = list(ADMIN_ROLE_CODES)
    read_only_roles = list(STAFF_ROLE_CODES | STUDENT_ROLE_CODES)
    message = 'Only administrators are permitted to modify this resource.'


class AdminOrStaffReadOnly(RoleBasedPermission):
    """Admin has full access; Staff/Instructors have read-only access; Students are denied."""
    allowed_roles = list(ADMIN_ROLE_CODES)
    read_only_roles = list(STAFF_ROLE_CODES)
    message = 'Admin access is required to modify this resource; staff have read-only access.'


class IsStaffOrAdminOrReadOnly(RoleBasedPermission):
    """Allow read-only access for anyone, and write access for Staff or Admin users."""
    allowed_roles = list(ADMIN_ROLE_CODES | STAFF_ROLE_CODES)
    allow_anonymous_read = True
    message = 'Only staff or administrators are permitted to modify this resource.'


class IsStaffOrAdminOrAuthenticatedReadOnly(RoleBasedPermission):
    """Allow authenticated users read-only access, and Staff or Admin users full access."""
    allowed_roles = list(ADMIN_ROLE_CODES | STAFF_ROLE_CODES)
    read_only_roles = list(STUDENT_ROLE_CODES)
    message = 'Only staff or administrators are permitted to modify this resource.'


class HasPermissionCode(permissions.BasePermission):
    """
    Checks a granular DB permission code defined on the view via
    `required_permission = 'module.action'` or `permission_map = {'create': 'module.create', ...}`.
    """
    message = 'You do not have the required granular permission to perform this action.'

    def has_permission(self, request, view):
        user = getattr(request, 'user', None)
        if not (user and user.is_authenticated and user.is_active):
            return False
        if is_admin_user(user):
            return True

        code = getattr(view, 'required_permission', None)
        if not code and hasattr(view, 'permission_map'):
            perm_map = getattr(view, 'permission_map', {}) or {}
            action = getattr(view, 'action', None)
            code = perm_map.get(action) or perm_map.get(request.method)

        if not code:
            return True
        return user_has_permission(user, code)


class IsOwnerOrStaffOrAdmin(permissions.BasePermission):
    """Object-level permission allowing Staff/Admin or the owning user."""
    message = 'You do not have permission to access or modify another user\'s record.'

    def has_permission(self, request, view):
        user = getattr(request, 'user', None)
        return bool(user and user.is_authenticated and user.is_active)

    def has_object_permission(self, request, view, obj):
        if is_account_manager_user(request.user):
            return True
        owner_field = getattr(view, 'owner_field', 'user')
        owner_id = getattr(obj, f'{owner_field}_id', None)
        if owner_id is not None:
            return owner_id == request.user.id
        return getattr(obj, owner_field, None) == request.user
