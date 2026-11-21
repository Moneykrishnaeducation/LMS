from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import viewsets, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from rest_framework_simplejwt.tokens import RefreshToken
from .models import UserSession, EmailVerification, PasswordResetToken
from .serializers import UserSessionSerializer, EmailVerificationSerializer, PasswordResetTokenSerializer
from apps.audit_logs.utils import log_audit_event, get_client_ip

User = get_user_model()


class AuditTokenObtainPairView(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        email_or_user = request.data.get('email') or request.data.get('username') or ''
        client_ip = get_client_ip(request)

        if response.status_code == 200:
            user = None
            if email_or_user:
                user = User.objects.filter(
                    Q(email__iexact=email_or_user) | Q(username__iexact=email_or_user)
                ).first()
            log_audit_event(
                action='USER_LOGIN_SUCCESS',
                module='authentication',
                user=user,
                request=request,
                object_type='User',
                object_id=str(user.id) if user else '',
                new_values={'auth_method': 'JWT_BEARER', 'identifier': email_or_user},
                ip_address=client_ip
            )
        else:
            log_audit_event(
                action='USER_LOGIN_FAILED',
                module='authentication',
                request=request,
                object_type='User',
                object_id='',
                new_values={'attempted_identifier': email_or_user, 'status_code': response.status_code},
                ip_address=client_ip
            )
        return response


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        user = request.user
        try:
            refresh_token = request.data.get('refresh')
            if refresh_token:
                token = RefreshToken(refresh_token)
                token.blacklist()
            log_audit_event(
                action='USER_LOGOUT',
                module='authentication',
                user=user,
                request=request,
                object_type='User',
                object_id=str(user.id) if user else '',
                new_values={'status': 'session_revoked'}
            )
            return Response({'message': 'Logged out successfully'}, status=status.HTTP_200_OK)
        except Exception:
            log_audit_event(
                action='USER_LOGOUT',
                module='authentication',
                user=user,
                request=request,
                object_type='User',
                object_id=str(user.id) if user else '',
                new_values={'status': 'session_ended'}
            )
            return Response({'message': 'Session ended'}, status=status.HTTP_200_OK)


class UserSessionViewSet(viewsets.ModelViewSet):
    queryset = UserSession.objects.all()
    serializer_class = UserSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if self.request.user.is_staff or self.request.user.is_superuser:
            return UserSession.objects.all()
        return UserSession.objects.filter(user=self.request.user)


class EmailVerificationViewSet(viewsets.ModelViewSet):
    queryset = EmailVerification.objects.all()
    serializer_class = EmailVerificationSerializer
    permission_classes = [permissions.IsAdminUser]


class PasswordResetTokenViewSet(viewsets.ModelViewSet):
    queryset = PasswordResetToken.objects.all()
    serializer_class = PasswordResetTokenSerializer
    permission_classes = [permissions.IsAdminUser]
