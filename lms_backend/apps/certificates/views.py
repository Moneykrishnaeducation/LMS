from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import Certificate, CertificateTemplate
from .serializers import CertificateSerializer, CertificateTemplateSerializer
from .services import auto_issue_eligible_certificates, claim_certificate_for_course


class CertificateTemplateViewSet(viewsets.ModelViewSet):
    queryset = CertificateTemplate.objects.all()
    serializer_class = CertificateTemplateSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]


class CertificateViewSet(viewsets.ModelViewSet):
    queryset = Certificate.objects.all()
    serializer_class = CertificateSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return Certificate.objects.none()

        # Automatically issue certificates for any completed course enrollments
        auto_issue_eligible_certificates(
            student=user if not (user.is_staff or getattr(user, 'role', '') in ['admin', 'staff']) else None
        )

        if user.is_staff or getattr(user, 'role', '') in ['admin', 'staff', 'instructor']:
            return Certificate.objects.all().select_related('course', 'student', 'course__instructor').order_by('-issued_at')
        return Certificate.objects.filter(student=user).select_related('course', 'student', 'course__instructor').order_by('-issued_at')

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
        return Response(CertificateSerializer(cert).data)


__all__ = ['CertificateTemplateViewSet', 'CertificateViewSet']
