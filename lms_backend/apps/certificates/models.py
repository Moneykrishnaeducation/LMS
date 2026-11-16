from django.conf import settings
from django.db import models


class CertificateTemplate(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=150)
    template_file = models.CharField(max_length=500, blank=True, null=True)
    design_config = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'certificate_templates'
        verbose_name = 'Certificate Template'
        verbose_name_plural = 'Certificate Templates'

    def __str__(self):
        return self.name


class Certificate(models.Model):
    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='certificates')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='certificates')
    template = models.ForeignKey(CertificateTemplate, on_delete=models.SET_NULL, null=True, blank=True, related_name='issued_certificates')
    certificate_number = models.CharField(max_length=100, unique=True)
    certificate_url = models.CharField(max_length=1000, blank=True, null=True)
    issued_at = models.DateTimeField(auto_now_add=True)
    verification_code = models.CharField(max_length=100, unique=True)
    status = models.CharField(max_length=30, default='pending')  # 'pending', 'approved', 'rejected'

    class Meta:
        db_table = 'certificates'
        verbose_name = 'Certificate'
        verbose_name_plural = 'Certificates'

    def __str__(self):
        return f"Certificate {self.certificate_number} for {self.student.email}"
