from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import UserProfile
from .emails import generate_temporary_password
from apps.roles_permissions.models import Role, UserRole
from apps.students.models import StudentProfile
from apps.instructors.models import InstructorProfile
from apps.staff.models import StaffProfile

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
        if obj.is_superuser:
            return 'admin'
        first_role = obj.user_roles.select_related('role').first()
        if first_role:
            code = first_role.role.code.lower()
            if 'admin' in code:
                return 'admin'
            if 'staff' in code or 'support' in code:
                return 'staff'
            if 'instructor' in code or 'manager' in code:
                return 'instructor'
        if obj.is_staff:
            return 'staff'
        return 'student'

    def get_roles(self, obj):
        return list(obj.user_roles.values_list('role__code', flat=True))

    student_code = serializers.SerializerMethodField()

    def get_student_code(self, obj):
        if hasattr(obj, 'student_profile') and obj.student_profile and obj.student_profile.student_code:
            return obj.student_profile.student_code
        return f"STU-{obj.id:04d}"

    def update(self, instance, validated_data):
        request = self.context.get('request')
        role_type = None
        if request and 'role' in request.data:
            role_type = str(request.data.get('role')).lower()
        elif 'role' in validated_data:
            role_type = str(validated_data.pop('role')).lower()

        if role_type:
            if role_type == 'admin':
                role_code = 'ADMIN'
                instance.is_superuser = True
                instance.is_staff = True
            elif role_type == 'staff':
                role_code = 'SUPPORT_STAFF'
                instance.is_superuser = False
                instance.is_staff = True
            elif role_type == 'instructor':
                role_code = 'INSTRUCTOR'
                instance.is_superuser = False
                instance.is_staff = True
            else:
                role_code = 'STUDENT'
                instance.is_superuser = False
                instance.is_staff = False

            try:
                role_obj = Role.objects.filter(code=role_code).first()
                if role_obj:
                    UserRole.objects.filter(user=instance).delete()
                    UserRole.objects.create(user=instance, role=role_obj)
            except Exception:
                pass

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
            'id', 'is_superuser', 'last_login', 'created_at', 'updated_at'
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
        password = attrs.get('password') or ''
        password_confirm = attrs.get('password_confirm') or ''

        if password:
            if len(password) < 8:
                raise serializers.ValidationError({"password": "Ensure this field has at least 8 characters."})
            if password_confirm and password != password_confirm:
                raise serializers.ValidationError({"password": "Passwords do not match."})
        else:
            generated = generate_temporary_password()
            attrs['password'] = generated
            attrs['password_confirm'] = generated

        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm', None)
        role_type = validated_data.pop('role', 'student').lower()
        password = validated_data.pop('password')
        is_staff = role_type in ('instructor', 'staff', 'admin')
        user = User.objects.create_user(password=password, is_staff=is_staff, **validated_data)
        user._plain_password = password
        user._assigned_role = role_type
        
        # Create corresponding empty profile
        UserProfile.objects.create(user=user)

        # Assign Role & Specific Profile
        if role_type == 'admin':
            role_code = 'ADMIN'
            user.is_superuser = True
            user.save(update_fields=['is_superuser'])
        elif role_type == 'staff':
            role_code = 'SUPPORT_STAFF'
        elif role_type == 'instructor':
            role_code = 'INSTRUCTOR'
        else:
            role_code = 'STUDENT'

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
        elif role_type == 'staff':
            try:
                StaffProfile.objects.create(
                    user=user,
                    employee_code=f"STF-{user.id:04d}",
                    department='Academic Operations',
                    designation='Course Coordinator',
                    status='active'
                )
            except Exception:
                pass
        elif role_type != 'admin':
            try:
                StudentProfile.objects.create(
                    user=user,
                    student_code=f"STU-{user.id:04d}",
                    status='active'
                )
            except Exception:
                pass

        return user
