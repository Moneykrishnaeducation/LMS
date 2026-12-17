from rest_framework import serializers
from ..models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    user_email = serializers.SerializerMethodField()
    user_name = serializers.SerializerMethodField()
    user_role = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = [
            'id',
            'user',
            'user_email',
            'user_name',
            'user_role',
            'action',
            'module',
            'object_type',
            'object_id',
            'old_values',
            'new_values',
            'ip_address',
            'created_at',
        ]
        read_only_fields = fields

    def get_user_email(self, obj):
        if obj.user:
            return getattr(obj.user, 'email', '') or 'System / Automated'
        return 'System / Automated'

    def get_user_name(self, obj):
        if obj.user:
            first = getattr(obj.user, 'first_name', '')
            last = getattr(obj.user, 'last_name', '')
            full = f"{first} {last}".strip()
            return full or getattr(obj.user, 'username', '') or getattr(obj.user, 'email', '')
        return 'System'

    def get_user_role(self, obj):
        if obj.user:
            if hasattr(obj.user, 'role') and obj.user.role:
                return getattr(obj.user.role, 'code', None) or getattr(obj.user.role, 'name', None) or str(obj.user.role)
            try:
                first_ur = obj.user.user_roles.select_related('role').first()
                if first_ur and first_ur.role:
                    return first_ur.role.code or first_ur.role.name
            except Exception:
                pass
            if getattr(obj.user, 'is_superuser', False):
                return 'SUPER_ADMIN'
            if getattr(obj.user, 'is_staff', False):
                return 'STAFF'
            return 'USER'
        return 'SYSTEM'
