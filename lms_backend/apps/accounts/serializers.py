from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import UserProfile
from apps.roles_permissions.models import Role, UserRole
from apps.students.models import StudentProfile
from apps.instructors.models import InstructorProfile

User = get_user_model()


class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = [
            'id', 'bio', 'address', 'city', 'state', 'country',
            'postal_code', 'website', 'linkedin_url', 'timezone',
            'language', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']


class UserSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(read_only=True)
    full_name = serializers.CharField(source='get_full_name', read_only=True)
    role = serializers.SerializerMethodField()
    roles = serializers.SerializerMethodField()

    def get_role(self, obj):
        if obj.is_superuser:
            return 'admin'
        first_role = obj.user_roles.select_related('role').first()
        if first_role:
            code = first_role.role.code.lower()
            if 'admin' in code:
                return 'admin'
            if 'instructor' in code or 'manager' in code or 'staff' in code:
                return 'instructor'
        if obj.is_staff:
            return 'instructor'
        return 'student'

    def get_roles(self, obj):
        return list(obj.user_roles.values_list('role__code', flat=True))

    class Meta:
        model = User
        fields = [
            'id', 'email', 'username', 'first_name', 'last_name',
            'full_name', 'phone', 'profile_image', 'date_of_birth',
            'gender', 'is_active', 'is_verified', 'is_staff',
            'is_superuser', 'role', 'roles', 'last_login', 'created_at', 'updated_at',
            'profile'
        ]
        read_only_fields = [
            'id', 'is_superuser', 'last_login', 'created_at', 'updated_at'
        ]


class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True, required=False)
    role = serializers.CharField(write_only=True, required=False, default='student')

    class Meta:
        model = User
        fields = [
            'email', 'username', 'first_name', 'last_name',
            'password', 'password_confirm', 'phone', 'gender', 'role'
        ]

    def validate(self, attrs):
        if not attrs.get('password_confirm'):
            attrs['password_confirm'] = attrs.get('password')
        if attrs.get('password') != attrs.get('password_confirm'):
            raise serializers.ValidationError({"password": "Passwords do not match."})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm', None)
        role_type = validated_data.pop('role', 'student').lower()
        password = validated_data.pop('password')
        is_staff = role_type in ('instructor', 'staff', 'admin')
        user = User.objects.create_user(password=password, is_staff=is_staff, **validated_data)
        
        # Create corresponding empty profile
        UserProfile.objects.create(user=user)

        # Assign Role & Specific Profile
        role_code = 'INSTRUCTOR' if role_type == 'instructor' else 'ADMIN' if role_type == 'admin' else 'STUDENT'
        try:
            role_obj = Role.objects.filter(code=role_code).first()
            if role_obj:
                UserRole.objects.create(user=user, role=role_obj)
        except Exception:
            pass

        if role_type == 'instructor':
            try:
                InstructorProfile.objects.create(
                    user=user,
                    instructor_code=f"INST-{user.id:04d}",
                    approval_status='approved'
                )
            except Exception:
                pass
        else:
            try:
                StudentProfile.objects.create(
                    user=user,
                    student_code=f"STU-{user.id:04d}",
                    status='active'
                )
            except Exception:
                pass

        return user
