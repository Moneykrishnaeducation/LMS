from rest_framework import viewsets, permissions
from .models import Certificate, CertificateTemplate
from .serializers import CertificateSerializer, CertificateTemplateSerializer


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
        if user.is_staff or getattr(user, 'role', '') in ['admin', 'staff', 'instructor']:
            return Certificate.objects.all().select_related('course', 'student', 'course__instructor')
        return Certificate.objects.filter(student=user).select_related('course', 'student', 'course__instructor')


__all__ = ['CertificateTemplateViewSet', 'CertificateViewSet']
