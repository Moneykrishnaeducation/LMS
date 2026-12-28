from django.db import transaction
from rest_framework import serializers
from .models import Role, Permission, RolePermission, UserRole


class PermissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Permission
        fields = '__all__'


class RoleSerializer(serializers.ModelSerializer):
    users_count = serializers.SerializerMethodField()
    permissions = serializers.ListField(
        child=serializers.CharField(),
        required=False,
    )

    class Meta:
        model = Role
        fields = [
            'id',
            'name',
            'code',
            'description',
            'is_active',
            'created_at',
            'users_count',
            'permissions',
        ]
        read_only_fields = ['id', 'created_at', 'users_count']

    def get_users_count(self, obj):
        return obj.user_roles.count()

    def validate(self, attrs):
        role_code = str(attrs.get("code", getattr(self.instance, "code", "")) or "").strip().lower()
        request = self.context.get("request")
        actor = getattr(request, "user", None)
        if role_code in {"admin", "super_admin", "administrator"} and not getattr(actor, "is_superuser", False):
            raise serializers.ValidationError({"code": "Only a Django superuser can create or modify privileged Admin roles."})
        return attrs


    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['permissions'] = list(
            instance.role_permissions.select_related('permission').values_list('permission__code', flat=True)
        )
        return data

    def _sync_permissions(self, role, perm_codes):
        if perm_codes is None:
            return
        normalized = [str(c).strip().lower() for c in perm_codes if str(c).strip()]
        request = self.context.get("request")
        actor = getattr(request, "user", None)
        if any(code in {"all_access", "*"} for code in normalized) and not getattr(actor, "is_superuser", False):
            raise serializers.ValidationError({
                "permissions": "Root-level access can only be granted by a Django superuser."
            })
        with transaction.atomic():
            RolePermission.objects.filter(role=role).delete()
            for code in normalized:
                module = code.split('.', 1)[0] if '.' in code else 'general'
                perm, _ = Permission.objects.get_or_create(
                    code=code,
                    defaults={
                        'name': code.replace('_', ' ').replace('.', ' ').title(),
                        'module': module,
                    },
                )
                RolePermission.objects.get_or_create(role=role, permission=perm)

    def create(self, validated_data):
        perm_codes = validated_data.pop('permissions', None)
        with transaction.atomic():
            role = super().create(validated_data)
            self._sync_permissions(role, perm_codes)
        return role

    def update(self, instance, validated_data):
        perm_codes = validated_data.pop('permissions', None)
        with transaction.atomic():
            role = super().update(instance, validated_data)
            self._sync_permissions(role, perm_codes)
        return role


class RolePermissionSerializer(serializers.ModelSerializer):
    role_code = serializers.CharField(source='role.code', read_only=True)
    permission_code = serializers.CharField(source='permission.code', read_only=True)

    def validate(self, attrs):
        permission = attrs.get("permission", getattr(self.instance, "permission", None))
        request = self.context.get("request")
        actor = getattr(request, "user", None)
        if permission and permission.code.strip().lower() in {"all_access", "*"} and not getattr(actor, "is_superuser", False):
            raise serializers.ValidationError({"permission": "Root-level access can only be granted by a Django superuser."})
        return attrs

    class Meta:
        model = RolePermission
        fields = ['id', 'role', 'role_code', 'permission', 'permission_code', 'created_at']
        read_only_fields = ['id', 'created_at']


class UserRoleSerializer(serializers.ModelSerializer):
    role_code = serializers.CharField(source='role.code', read_only=True)
    role_name = serializers.CharField(source='role.name', read_only=True)
    user_email = serializers.EmailField(source='user.email', read_only=True)

    def validate(self, attrs):
        role = attrs.get("role", getattr(self.instance, "role", None))
        request = self.context.get("request")
        actor = getattr(request, "user", None)
        privileged = {"admin", "super_admin", "administrator"}
        if role and role.code.strip().lower() in privileged and not getattr(actor, "is_superuser", False):
            raise serializers.ValidationError({"role": "Only a Django superuser can assign an Admin or Super Admin role."})
        return attrs

    class Meta:
        model = UserRole
        fields = [
            'id',
            'user',
            'user_email',
            'role',
            'role_code',
            'role_name',
            'assigned_by',
            'assigned_at',
            'expires_at',
        ]
        read_only_fields = ['id', 'assigned_at']


__all__ = [
    'PermissionSerializer',
    'RoleSerializer',
    'RolePermissionSerializer',
    'UserRoleSerializer',
]
