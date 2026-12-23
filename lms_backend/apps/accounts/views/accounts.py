import os
from django.db import transaction
from django.db.models import CharField, Q
from django.db.models.functions import Cast
from django.utils import timezone
from django.core.files.storage import default_storage
from django.contrib.auth import get_user_model
from rest_framework import viewsets, permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser

from ..models import UserProfile
from ..serializers.accounts import UserSerializer, UserProfileSerializer, UserRegistrationSerializer
from ..accounts__emails import send_account_credentials_email
from apps.admin.audit_logs__utils import log_audit_event
from apps.roles_permissions.roles_permissions__mixins import RoleQuerySetMixin
from apps.roles_permissions.roles_permissions__permissions import IsAccountManager, STAFF_ROLE_CODES, is_account_manager_user, is_admin_user, user_has_role

User = get_user_model()




class RegisterView(APIView):
    """
    Public client registration is disabled.
    Only authenticated Staff/Admin users may provision accounts through this endpoint.
    """
    permission_classes = [IsAccountManager]

    def post(self, request):
        if not is_account_manager_user(request.user):
            return Response(
                {'detail': 'Public registration is disabled. Only staff or administrators can create accounts.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = UserRegistrationSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            user = serializer.save()
            plain_password = getattr(user, '_plain_password', '') or request.data.get('password', '')
            assigned_role = getattr(user, '_assigned_role', None) or request.data.get('role', 'student')
            email_sent, email_error = send_account_credentials_email(
                user=user,
                password=plain_password,
                role=assigned_role,
            )
            log_audit_event(
                action='USER_REGISTERED',
                module='accounts',
                user=request.user,
                request=request,
                object_type='User',
                object_id=str(user.id),
                new_values={
                    'email': user.email,
                    'first_name': user.first_name,
                    'last_name': user.last_name,
                    'email_sent': email_sent,
                }
            )
            return Response({
                'message': 'User created successfully',
                'user': UserSerializer(user).data,
                'email_sent': email_sent,
                'email_error': email_error,
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


ALLOWED_AVATAR_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}
MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024


def _handle_avatar_file(user, file_obj):
    from PIL import Image, UnidentifiedImageError
    from rest_framework.exceptions import ValidationError

    ext = os.path.splitext(file_obj.name)[1].lower()
    if ext not in ALLOWED_AVATAR_EXTENSIONS:
        raise ValidationError({'avatar': 'Unsupported image format. Allowed formats: JPG, JPEG, PNG, WEBP.'})
    if file_obj.size and file_obj.size > MAX_AVATAR_SIZE_BYTES:
        raise ValidationError({'avatar': 'Avatar image must be 5 MB or smaller.'})
    try:
        img = Image.open(file_obj)
        img.verify()
    except (UnidentifiedImageError, Exception) as exc:
        raise ValidationError({'avatar': 'Uploaded file is not a valid image.'}) from exc
    finally:
        file_obj.seek(0)

    filename = f"avatars/avatar_{user.id}_{int(timezone.now().timestamp())}{ext}"
    saved_path = default_storage.save(filename, file_obj)
    media_url = default_storage.url(saved_path)
    if not media_url.startswith('http') and not media_url.startswith('/'):
        media_url = '/' + media_url
    user.profile_image = media_url
    user.save(update_fields=['profile_image'])
    return media_url


class CurrentUserView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        serializer = UserSerializer(request.user, context={'request': request})
        return Response(serializer.data)

    def put(self, request):
        return self._update(request, partial=False)

    def patch(self, request):
        return self._update(request, partial=True)

    def _update(self, request, partial=True):
        user = request.user
        avatar_file = request.FILES.get('profile_image') or request.FILES.get('avatar')
        if avatar_file:
            _handle_avatar_file(user, avatar_file)

        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if avatar_file and 'profile_image' in data:
            data['profile_image'] = user.profile_image

        serializer = UserSerializer(user, data=data, partial=partial, context={'request': request})
        if serializer.is_valid():
            user = serializer.save()
            profile_data = request.data.get('profile') if isinstance(request.data.get('profile'), dict) else request.data
            profile, _ = UserProfile.objects.get_or_create(user=user)
            for f in ['headline', 'bio', 'address', 'city', 'state', 'country', 'postal_code', 'website', 'github_url', 'linkedin_url', 'timezone', 'language']:
                if f in profile_data:
                    setattr(profile, f, profile_data[f])
            profile.save()
            log_audit_event(
                action='PROFILE_UPDATED',
                module='accounts',
                user=user,
                request=request,
                object_type='UserProfile',
                object_id=str(user.id),
                new_values={'updated_fields': [k for k in ['headline', 'bio', 'city', 'country', 'website', 'github_url', 'linkedin_url'] if k in profile_data]}
            )
            return Response(UserSerializer(user, context={'request': request}).data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AvatarUploadView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        user = request.user
        avatar_file = request.FILES.get('profile_image') or request.FILES.get('avatar')
        if avatar_file:
            _handle_avatar_file(user, avatar_file)
        elif 'profile_image' in request.data:
            user.profile_image = request.data.get('profile_image')
            user.save(update_fields=['profile_image'])
        elif 'avatar' in request.data:
            user.profile_image = request.data.get('avatar')
            user.save(update_fields=['profile_image'])
        else:
            return Response({'error': 'No image file or URL provided'}, status=status.HTTP_400_BAD_REQUEST)

        return Response({'profile_image': user.profile_image}, status=status.HTTP_200_OK)


class UserPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        payload = {
            'count': self.page.paginator.count,
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data,
        }
        request = getattr(self, 'request', None)
        params = (getattr(request, 'query_params', None) or getattr(request, 'GET', {})) if request else {}
        if str(params.get('include_stats', '')).lower() in ('1', 'true') and is_account_manager_user(getattr(request, 'user', None)):
            all_users = User.objects.all()
            payload['stats'] = {
                'total_count': all_users.count(),
                'active_count': all_users.filter(is_active=True).count(),
                'verified_count': all_users.filter(is_verified=True).count(),
            }
        return Response(payload)


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().select_related('profile').prefetch_related('user_roles__role').order_by('-created_at', '-id')
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = UserPagination

    def get_serializer_class(self):
        if self.action == 'create':
            return UserRegistrationSerializer
        return UserSerializer

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['allow_role_update'] = self.action in ['update', 'partial_update']
        return context

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'toggle_active']:
            return [IsAccountManager()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if not is_account_manager_user(user):
            if user_has_role(user, STAFF_ROLE_CODES):
                return User.objects.filter(
                    Q(id=user.id) | Q(enrollments__course__instructor=user)
                ).distinct().select_related('profile').prefetch_related('user_roles__role')
            return User.objects.filter(id=user.id).select_related('profile').prefetch_related('user_roles__role')

        qs = User.objects.all().select_related('profile').prefetch_related('user_roles__role').order_by('-created_at', '-id')
        params = getattr(self.request, 'query_params', None) or getattr(self.request, 'GET', {})

        search = (params.get('search') or '').strip()
        if search:
            qs = qs.annotate(id_str=Cast('id', output_field=CharField())).filter(
                Q(id_str__icontains=search)
                | Q(email__icontains=search)
                | Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(username__icontains=search)
                | Q(phone__icontains=search)
            )

        status_filter = (params.get('status') or '').strip().lower()
        if status_filter == 'active':
            qs = qs.filter(is_active=True)
        elif status_filter == 'inactive':
            qs = qs.filter(is_active=False)

        role_filter = (params.get('role') or '').strip().lower()
        if role_filter and role_filter != 'all':
            admin_q = Q(is_superuser=True) | Q(user_roles__role__code__icontains='admin')
            staff_role_q = (
                Q(user_roles__role__code__iexact='STAFF')
                | Q(user_roles__role__code__iexact='SUPPORT_STAFF')
                | Q(user_roles__role__code__iexact='MANAGER')
                | Q(user_roles__role__code__iexact='CONTENT_MANAGER')
                | Q(user_roles__role__code__iexact='INSTRUCTOR')  # legacy assignments are Staff
                | Q(is_staff=True)
            )
            # Keep old client filters working while exposing only the consolidated Staff role.
            if role_filter == 'instructor':
                role_filter = 'staff'
            if role_filter == 'admin':
                qs = qs.filter(admin_q).distinct()
            elif role_filter == 'staff':
                qs = qs.exclude(admin_q).filter(staff_role_q).distinct()
            elif role_filter == 'student':
                qs = qs.exclude(admin_q).exclude(staff_role_q).distinct()

        return qs

    @action(detail=True, methods=['post'], url_path='toggle-active', permission_classes=[IsAccountManager])
    def toggle_active(self, request, pk=None):
        target_user = self.get_object()
        if str(target_user.id) == str(request.user.id):
            return Response(
                {'detail': 'You cannot deactivate your own currently signed-in account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if is_admin_user(target_user) and not is_admin_user(request.user):
            return Response(
                {'detail': 'Only an administrator can activate or deactivate an administrator account.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        target_user.is_active = not target_user.is_active
        target_user.save(update_fields=['is_active'])
        log_audit_event(
            action='USER_STATUS_TOGGLED',
            module='roles_permissions',
            user=request.user if request.user.is_authenticated else None,
            request=request,
            object_type='User',
            object_id=str(target_user.id),
            new_values={'email': target_user.email, 'is_active': target_user.is_active}
        )
        return Response(UserSerializer(target_user).data, status=status.HTTP_200_OK)

    def destroy(self, request, *args, **kwargs):
        if not is_account_manager_user(request.user):
            return Response(
                {'detail': 'Only administrators or authorized support staff can delete user accounts.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        target_user = self.get_object()
        if str(target_user.id) == str(request.user.id):
            return Response(
                {'detail': 'You cannot delete your own currently signed-in account.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if is_admin_user(target_user) and not is_admin_user(request.user):
            return Response(
                {'detail': 'Only an administrator can delete an administrator account.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        deleted_id = target_user.id
        deleted_email = target_user.email
        deleted_username = target_user.username
        with transaction.atomic():
            target_user.delete()

        log_audit_event(
            action='USER_DELETED',
            module='accounts',
            user=request.user,
            request=request,
            object_type='User',
            object_id=str(deleted_id),
            new_values={'email': deleted_email, 'username': deleted_username},
        )
        return Response(
            {'message': 'User deleted successfully.', 'deleted_id': deleted_id},
            status=status.HTTP_200_OK,
        )


class UserProfileViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = UserProfile.objects.all().select_related('user')
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    user_field = 'user'

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def perform_update(self, serializer):
        target_user = serializer.instance.user
        if target_user.id != self.request.user.id and is_admin_user(target_user) and not is_admin_user(self.request.user):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Only an administrator can modify an administrator profile.')
        serializer.save()

    def perform_destroy(self, instance):
        if instance.user_id != self.request.user.id and not is_admin_user(self.request.user):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('Only an administrator can delete another user profile.')
        instance.delete()
