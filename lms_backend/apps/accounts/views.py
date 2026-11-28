import os
from django.db import transaction
from django.utils import timezone
from django.core.files.storage import default_storage
from django.contrib.auth import get_user_model
from rest_framework import viewsets, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework_simplejwt.tokens import RefreshToken

from .models import UserProfile
from .serializers import UserSerializer, UserProfileSerializer, UserRegistrationSerializer
from .emails import send_account_credentials_email
from apps.audit_logs.utils import log_audit_event

User = get_user_model()


def _is_staff_or_admin_user(user):
    if not user or not user.is_authenticated:
        return False
    if user.is_superuser or user.is_staff:
        return True
    try:
        return user.user_roles.filter(
            role__code__in=['ADMIN', 'STAFF', 'SUPPORT_STAFF', 'INSTRUCTOR', 'CONTENT_MANAGER']
        ).exists()
    except Exception:
        return False


class RegisterView(APIView):
    """
    Public client registration is disabled.
    Only authenticated Staff/Admin users may provision accounts through this endpoint.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if not _is_staff_or_admin_user(request.user):
            return Response(
                {'detail': 'Public registration is disabled. Only staff or administrators can create accounts.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = UserRegistrationSerializer(data=request.data)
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
            refresh = RefreshToken.for_user(user)
            return Response({
                'message': 'User created successfully',
                'user': UserSerializer(user).data,
                'email_sent': email_sent,
                'email_error': email_error,
                'tokens': {
                    'refresh': str(refresh),
                    'access': str(refresh.access_token),
                }
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


def _handle_avatar_file(user, file_obj):
    ext = os.path.splitext(file_obj.name)[1].lower() or '.jpg'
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
        serializer = UserSerializer(request.user)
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

        serializer = UserSerializer(user, data=data, partial=partial)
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
            return Response(UserSerializer(user).data)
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

        return Response(UserSerializer(user).data, status=status.HTTP_200_OK)


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all().select_related('profile').order_by('-created_at')
    serializer_class = UserSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        user = self.request.user
        if user.is_authenticated and not (user.is_superuser or user.is_staff):
            return User.objects.filter(id=user.id).select_related('profile')
        return User.objects.all().select_related('profile').order_by('-created_at')

    @action(detail=True, methods=['post'], url_path='toggle-active', permission_classes=[permissions.AllowAny])
    def toggle_active(self, request, pk=None):
        target_user = self.get_object()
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
        if not _is_staff_or_admin_user(request.user):
            return Response(
                {'detail': 'Only staff or administrators can delete user accounts.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        target_user = self.get_object()
        if str(target_user.id) == str(request.user.id):
            return Response(
                {'detail': 'You cannot delete your own currently signed-in account.'},
                status=status.HTTP_400_BAD_REQUEST,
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


class UserProfileViewSet(viewsets.ModelViewSet):
    queryset = UserProfile.objects.all().select_related('user')
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
