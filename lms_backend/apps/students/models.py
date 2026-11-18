from django.conf import settings
from django.db import models


class StudentProfile(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='student_profile')
    student_code = models.CharField(max_length=50, unique=True)
    qualification = models.CharField(max_length=150, blank=True, null=True)
    occupation = models.CharField(max_length=150, blank=True, null=True)
    learning_goal = models.TextField(blank=True, null=True)
    registration_source = models.CharField(max_length=100, blank=True, null=True)
    status = models.CharField(max_length=30, default='active')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_profiles'
        verbose_name = 'Student Profile'
        verbose_name_plural = 'Student Profiles'

    def __str__(self):
        return f"{self.student_code} - {self.user.email}"


class StudentNote(models.Model):
    VISIBILITY_CHOICES = (
        ('private', 'Private'),
        ('staff_only', 'Staff Only'),
        ('student', 'Visible to Student'),
    )

    id = models.BigAutoField(primary_key=True)
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='notes')
    staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='student_notes')
    note = models.TextField()
    visibility = models.CharField(max_length=20, choices=VISIBILITY_CHOICES, default='staff_only')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_notes'
        verbose_name = 'Student Note'
        verbose_name_plural = 'Student Notes'

    def __str__(self):
        return f"Note for {self.student.student_code} by {self.staff.email}"


class StudentVerification(models.Model):
    DOCUMENT_TYPES = (
        ('passport', 'Passport'),
        ('national_id', 'National Identity Card (Aadhaar / National ID)'),
        ('driving_license', "Driver's License"),
        ('voter_id', 'Voter Identity Card'),
        ('other', 'Other Government Issued Photo ID'),
    )

    ADDRESS_TYPES = (
        ('utility_bill', 'Utility Bill (Electricity, Water, Gas, Internet)'),
        ('bank_statement', 'Bank Account Statement'),
        ('rental_agreement', 'Rental / Lease Agreement'),
        ('resident_cert', 'Residence Certificate / Tax Receipt'),
        ('other', 'Other Official Address Proof'),
    )

    STATUS_CHOICES = (
        ('pending', 'Pending Review'),
        ('approved', 'Approved & Verified'),
        ('rejected', 'Rejected'),
    )

    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='verification_requests')

    # ID Proof
    id_proof_type = models.CharField(max_length=50, choices=DOCUMENT_TYPES, default='national_id')
    id_proof_number = models.CharField(max_length=100, blank=True, null=True)
    id_proof_file = models.FileField(upload_to='verifications/id_proofs/', blank=True, null=True)
    id_proof_url = models.TextField(blank=True, null=True)
    id_proof_name = models.CharField(max_length=255, blank=True, null=True)

    # Address Proof
    address_proof_type = models.CharField(max_length=50, choices=ADDRESS_TYPES, default='utility_bill')
    address_proof_file = models.FileField(upload_to='verifications/address_proofs/', blank=True, null=True)
    address_proof_url = models.TextField(blank=True, null=True)
    address_proof_name = models.CharField(max_length=255, blank=True, null=True)

    # Address Details
    residential_address = models.TextField(blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    country = models.CharField(max_length=100, blank=True, null=True)
    postal_code = models.CharField(max_length=20, blank=True, null=True)

    # Status & Audit
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    admin_notes = models.TextField(blank=True, null=True)
    rejection_reason = models.TextField(blank=True, null=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_verifications'
    )
    reviewed_at = models.DateTimeField(blank=True, null=True)

    submitted_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'student_verifications'
        verbose_name = 'Student Verification Request'
        verbose_name_plural = 'Student Verification Requests'
        ordering = ['-submitted_at']

    def __str__(self):
        return f"Verification for {self.user.email} [{self.status}]"
