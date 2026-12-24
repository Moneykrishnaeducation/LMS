from rest_framework import serializers
from django.db import transaction
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from ..models import UserProfile
from ..accounts__emails import generate_temporary_password
from apps.roles_permissions.models import Role, UserRole
from ..accounts__role_profiles import ensure_role_profile
from apps.roles_permissions.roles_permissions__permissions import get_primary_role, is_admin_user, is_staff_or_admin_user

User = get_user_model()


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = [
            'id', 'headline', 'bio', 'address', 'city', 'state', 'country',
            'postal_code', 'website', 'github_url', 'linkedin_url', 'timezone',
            'language', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class UserSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)
    full_name = serializers.CharField(source='get_full_name', read_only=True)
    role = serializers.SerializerMethodField()
    roles = serializers.SerializerMethodField()

    def get_role(self, obj):
        # API exposes only the consolidated top-level roles.
        return get_primary_role(obj)

    def get_roles(self, obj):
        # Normalize legacy database assignments so clients never see a separate Instructor role.
        normalized_codes = [
            'STAFF' if str(code).strip().upper() == 'INSTRUCTOR' else code
            for code in obj.user_roles.values_list('role__code', flat=True)
        ]
        return list(dict.fromkeys(normalized_codes))

    student_code = serializers.SerializerMethodField()

    def get_student_code(self, obj):
        if hasattr(obj, 'student_profile') and obj.student_profile and obj.student_profile.student_code:
            return obj.student_profile.student_code
        return f"STU-{obj.id:04d}"

    def validate_email(self, value):
        request = self.context.get('request')
        actor = getattr(request, 'user', None) if request else None
        if (
            self.instance
            and actor
            and actor.is_authenticated
            and actor.pk == self.instance.pk
            and get_primary_role(actor) == 'student'
            and value.casefold() != self.instance.email.casefold()
        ):
            raise serializers.ValidationError(
                'Student login email is protected. Contact an administrator to request a change.'
            )
        return value

    def update(self, instance, validated_data):
        request = self.context.get('request')
        role_value = request.data.get('role') if request and hasattr(request, 'data') else None
        if role_value is None:
            role_value = validated_data.pop('role', None)

        if role_value is not None:
            if not self.context.get('allow_role_update', False):
                raise serializers.ValidationError({'role': 'Role changes must use the authorized account-management endpoint.'})
            actor = getattr(request, 'user', None)
            if not is_staff_or_admin_user(actor):
                raise serializers.ValidationError({'role': 'Only authorized staff can change account roles.'})

            role_type = str(role_value).strip().lower()
            role_codes = {
                'admin': 'ADMIN',
                'administrator': 'ADMIN',
                'super_admin': 'ADMIN',
                'staff': 'STAFF',
                'support_staff': 'SUPPORT_STAFF',
                # Accept the old input as an alias, but persist only the Staff role.
                'instructor': 'STAFF',
                'manager': 'MANAGER',
                'student': 'STUDENT',
                'learner': 'STUDENT',
                'client': 'STUDENT',
            }
            role_code = role_codes.get(role_type)
            if not role_code:
                raise serializers.ValidationError({'role': 'Unsupported role.'})
            if role_code != 'STUDENT' and not is_admin_user(actor):
                raise serializers.ValidationError({'role': 'Only an administrator can assign staff or administrator roles.'})
            if instance.is_superuser and not is_admin_user(actor):
                raise serializers.ValidationError({'role': 'Only an administrator can change an administrator account.'})

            role_obj, _ = Role.objects.get_or_create(code=role_code, defaults={'name': role_code.replace('_', ' ').title(), 'is_active': True})
            if not role_obj.is_active:
                raise serializers.ValidationError({'role': f'The configured role {role_code} is inactive.'})

            with transaction.atomic():
                instance.is_superuser = role_code == 'ADMIN'
                instance.is_staff = role_code in {'ADMIN', 'STAFF', 'SUPPORT_STAFF', 'MANAGER', 'CONTENT_MANAGER'}
                instance.save(update_fields=['is_superuser', 'is_staff', 'updated_at'])
                UserRole.objects.filter(user=instance).delete()
                UserRole.objects.create(user=instance, role=role_obj, assigned_by=actor)
                ensure_role_profile(instance, role_code)

        return super().update(instance, validated_data)

    class Meta:
        model = User
        fields = [
            'id', 'email', 'username', 'first_name', 'last_name',
            'full_name', 'phone', 'profile_image', 'date_of_birth',
            'gender', 'is_active', 'is_verified', 'is_staff',
            'is_superuser', 'role', 'roles', 'student_code', 'last_login', 'created_at', 'updated_at',
            'profile'
        ]
        read_only_fields = [
            'id', 'is_active', 'is_verified', 'is_staff', 'is_superuser',
            'last_login', 'created_at', 'updated_at'
        ]


class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, allow_blank=True, default='')
    password_confirm = serializers.CharField(write_only=True, required=False, allow_blank=True, default='')
    role = serializers.CharField(write_only=True, required=False, default='student')

    class Meta:
        model = User
        fields = [
            'email', 'username', 'first_name', 'last_name',
            'password', 'password_confirm', 'phone', 'gender', 'role'
        ]

    def validate(self, attrs):
        role_type = str(attrs.get('role') or 'student').strip().lower()
        allowed_roles = {'student', 'learner', 'client', 'staff', 'support_staff', 'instructor', 'manager', 'admin', 'administrator', 'super_admin'}
        if role_type not in allowed_roles:
            raise serializers.ValidationError({'role': 'Unsupported role.'})
        request = self.context.get('request')
        if role_type in {'admin', 'administrator', 'super_admin', 'staff', 'support_staff', 'instructor', 'manager'} and not is_admin_user(getattr(request, 'user', None)):
            raise serializers.ValidationError({'role': 'Only an administrator can create staff or administrator accounts.'})
        attrs['role'] = role_type

        password = attrs.get('password') or ''
        password_confirm = attrs.get('password_confirm') or ''

        if password:
            if password_confirm and password != password_confirm:
                raise serializers.ValidationError({"password": "Passwords do not match."})
            try:
                validate_password(password)
            except DjangoValidationError as exc:
                raise serializers.ValidationError({"password": list(exc.messages)})
        else:
            generated = generate_temporary_password()
            attrs['password'] = generated
            attrs['password_confirm'] = generated

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        validated_data.pop('password_confirm', None)
        role_type = validated_data.pop('role', 'student').lower()
        password = validated_data.pop('password')
        is_staff = role_type in ('instructor', 'manager', 'staff', 'support_staff', 'admin', 'administrator', 'super_admin')
        user = User.objects.create_user(password=password, is_staff=is_staff, **validated_data)
        user._plain_password = password
        user._assigned_role = 'staff' if role_type == 'instructor' else role_type
        
        # Create corresponding empty profile
        UserProfile.objects.create(user=user)

        # Assign Role & Specific Profile
        if role_type in ('admin', 'administrator', 'super_admin'):
            role_code = 'ADMIN'
            user.is_superuser = True
            user.save(update_fields=['is_superuser'])
        elif role_type == 'support_staff':
            role_code = 'SUPPORT_STAFF'
        elif role_type == 'manager':
            role_code = 'MANAGER'
        elif role_type in ('staff', 'instructor'):
            # Instructor is accepted only as a legacy alias for Staff.
            role_code = 'STAFF'
        else:
            role_code = 'STUDENT'

        role_obj, _ = Role.objects.get_or_create(code=role_code, defaults={'name': role_code.replace('_', ' ').title(), 'is_active': True})
        if not role_obj.is_active:
            raise serializers.ValidationError({'role': f'The configured role {role_code} is inactive.'})
        UserRole.objects.create(user=user, role=role_obj, assigned_by=getattr(self.context.get('request'), 'user', None))

        ensure_role_profile(user, role_code)

        return user
