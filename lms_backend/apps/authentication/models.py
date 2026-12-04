from django.conf import settings
from django.db import models


class UserSession(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='sessions')
    session_token_hash = models.CharField(max_length=255)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    user_agent = models.TextField(blank=True, null=True)
    device_name = models.CharField(max_length=150, blank=True, null=True)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'user_sessions'
        verbose_name = 'User Session'
        verbose_name_plural = 'User Sessions'

    def __str__(self):
        return f"Session {self.id} for {self.user.email}"


class EmailVerification(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='email_verifications')
    token_hash = models.CharField(max_length=255)
    expires_at = models.DateTimeField()
    verified_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'email_verifications'
        verbose_name = 'Email Verification'
        verbose_name_plural = 'Email Verifications'

    def __str__(self):
        return f"Email Verification for {self.user.email}"


class PasswordResetToken(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='password_reset_tokens')
    token_hash = models.CharField(max_length=255)
    otp_code = models.CharField(max_length=10, blank=True, default='')
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'password_reset_tokens'
        verbose_name = 'Password Reset Token'
        verbose_name_plural = 'Password Reset Tokens'

    def __str__(self):
        return f"Reset token for {self.user.email}"


class TwoFactorSetting(models.Model):
    METHOD_CHOICES = (
        ('email', 'Email Verification Code'),
        ('totp', 'Authenticator App (TOTP)'),
    )

    id = models.BigAutoField(primary_key=True)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='two_factor_setting',
    )
    is_enabled = models.BooleanField(default=False)
    method = models.CharField(max_length=20, choices=METHOD_CHOICES, default='email')
    totp_secret = models.CharField(max_length=64, blank=True, default='')
    backup_codes_hash = models.JSONField(default=list, blank=True)
    last_verified_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'user_two_factor_settings'
        verbose_name = 'Two-Factor Setting'
        verbose_name_plural = 'Two-Factor Settings'

    def __str__(self):
        state = 'enabled' if self.is_enabled else 'disabled'
        return f"2FA ({self.method}, {state}) for {self.user.email}"


class TwoFactorChallenge(models.Model):
    PURPOSE_CHOICES = (
        ('login', 'Login Challenge'),
        ('setup', '2FA Setup Challenge'),
    )
    METHOD_CHOICES = (
        ('email', 'Email Verification Code'),
        ('totp', 'Authenticator App (TOTP)'),
    )

    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='two_factor_challenges',
    )
    challenge_token = models.CharField(max_length=128, unique=True, db_index=True)
    purpose = models.CharField(max_length=20, choices=PURPOSE_CHOICES, default='login')
    method = models.CharField(max_length=20, choices=METHOD_CHOICES, default='email')
    code_hash = models.CharField(max_length=255, blank=True, default='')
    otp_code = models.CharField(max_length=10, blank=True, default='')
    attempts = models.PositiveSmallIntegerField(default=0)
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'user_two_factor_challenges'
        verbose_name = 'Two-Factor Challenge'
        verbose_name_plural = 'Two-Factor Challenges'

    def __str__(self):
        return f"2FA {self.purpose} challenge for {self.user.email}"
