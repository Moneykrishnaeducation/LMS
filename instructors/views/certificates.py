from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from ..models import Certificate
from ..serializers.certificates import CertificateSerializer, PublicCertificateVerificationSerializer
from ..certificates__services import auto_issue_eligible_certificates, claim_certificate_for_course
from apps.roles_permissions.roles_permissions__permissions import IsAdmin, IsAccountManager, is_account_manager_user, is_instructor_or_admin_user


class CertificateViewSet(viewsets.ModelViewSet):
    queryset = Certificate.objects.all()
    serializer_class = CertificateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_permissions(self):
        if self.action == 'verify':
            return [permissions.AllowAny()]
        if self.action == 'claim':
            return [permissions.IsAuthenticated()]
        if self.action in ['approve', 'reject', 'create', 'update', 'partial_update']:
            return [IsAccountManager()]
        if self.action == 'destroy':
            return [IsAdmin()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return Certificate.objects.none()

        is_privileged = is_account_manager_user(user)
        # Automatically issue certificates for any completed course enrollments
        auto_issue_eligible_certificates(
            student=user if not is_privileged else None
        )

        status_filter = self.request.query_params.get('status')

        if is_privileged:
            qs = Certificate.objects.all().select_related('course', 'student', 'course__instructor').order_by('-issued_at')
        elif is_instructor_or_admin_user(user):
            qs = Certificate.objects.filter(course__instructor=user).select_related('course', 'student', 'course__instructor').order_by('-issued_at')
        else:
            qs = Certificate.objects.filter(student=user).select_related('course', 'student', 'course__instructor').order_by('-issued_at')

        if status_filter and status_filter != 'all':
            qs = qs.filter(status=status_filter)

        return qs

    @action(detail=True, methods=['post', 'patch'], permission_classes=[IsAccountManager])
    def approve(self, request, pk=None):
        """
        Admin action to approve a pending certificate.
        POST /api/v1/certificates/certificates/<id>/approve/
        """
        user = request.user
        if not is_account_manager_user(user):
            return Response({'error': 'Only administrators or staff can approve certificates.'}, status=status.HTTP_403_FORBIDDEN)

        cert = self.get_object()
        cert.status = 'approved'
        cert.issued_at = timezone.now()
        cert.save()
        return Response(CertificateSerializer(cert).data)

    @action(detail=True, methods=['post', 'patch'], permission_classes=[IsAccountManager])
    def reject(self, request, pk=None):
        """
        Admin action to reject a certificate.
        POST /api/v1/certificates/certificates/<id>/reject/
        """
        user = request.user
        if not is_account_manager_user(user):
            return Response({'error': 'Only administrators or staff can reject certificates.'}, status=status.HTTP_403_FORBIDDEN)

        cert = self.get_object()
        cert.status = 'rejected'
        cert.save()
        return Response(CertificateSerializer(cert).data)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def claim(self, request):
        """
        Endpoint to explicitly claim or issue certificate for a completed course.
        POST /api/v1/certificates/certificates/claim/ { "course_id": 123 }
        """
        course_id = request.data.get('course_id')
        if not course_id:
            return Response({'error': 'course_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        cert, error_msg = claim_certificate_for_course(request.user, course_id)
        if not cert:
            return Response({'error': error_msg or 'Course requirements not yet fulfilled'}, status=status.HTTP_400_BAD_REQUEST)

        return Response(CertificateSerializer(cert).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['get'], url_path='verify/(?P<code>[^/.]+)', permission_classes=[permissions.AllowAny])
    def verify(self, request, code=None):
        """
        Public endpoint to verify a certificate by verification code or certificate number.
        GET /api/v1/certificates/certificates/verify/<code_or_serial>/
        """
        cert = Certificate.objects.filter(verification_code=code).select_related('course', 'student', 'course__instructor').first()
        if not cert:
            cert = Certificate.objects.filter(certificate_number=code).select_related('course', 'student', 'course__instructor').first()
        if not cert:
            return Response({'error': 'Certificate not found or invalid verification code'}, status=status.HTTP_404_NOT_FOUND)
        if cert.status not in ['approved', 'issued']:
            return Response({'error': f'Certificate is currently {cert.status} and not yet officially verified.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response(PublicCertificateVerificationSerializer(cert).data)


__all__ = ['CertificateViewSet']
