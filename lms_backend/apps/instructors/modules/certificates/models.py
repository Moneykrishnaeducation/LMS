from django.conf import settings
from django.db import models


class Certificate(models.Model):
    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='certificates')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='certificates')
    template_name = models.CharField(max_length=150, blank=True, default='Standard Enterprise Certificate Template')
    template_file = models.CharField(max_length=500, blank=True, null=True)
    design_config = models.JSONField(default=dict, blank=True)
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
