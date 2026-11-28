import re
import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.authentication.models import PasswordResetToken

User = get_user_model()


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class ForgotPasswordOTPTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        uid = uuid.uuid4().hex[:8]
        self.email = f'reset_{uid}@local.test'
        self.user = User.objects.create_user(
            email=self.email,
            username=f'reset_{uid}',
            password='OldPassword123!',
            first_name='Reset',
            last_name='User',
        )

    def test_unregistered_email_returns_not_found(self):
        res = self.client.post(
            '/api/v1/auth/forgot-password/send-otp/',
            {'email': 'unknown_user@local.test'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(len(mail.outbox), 0)

    def test_send_verify_and_reset_password_via_email_otp(self):
        res = self.client.post(
            '/api/v1/auth/forgot-password/send-otp/',
            {'email': self.email.upper()},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertNotIn('otp', res.data)
        self.assertEqual(len(mail.outbox), 1)
        sent = mail.outbox[0]
        self.assertEqual(sent.to, [self.email])
        self.assertEqual(sent.subject, 'Password Reset OTP - LMS Portal')

        match = re.search(r'\b(\d{6})\b', sent.body)
        self.assertIsNotNone(match)
        otp = match.group(1)

        self.assertEqual(len(sent.alternatives), 1)
        html_body, mimetype = sent.alternatives[0]
        self.assertEqual(mimetype, 'text/html')
        self.assertIn('Reset User', html_body)
        self.assertIn(self.email, html_body)
        self.assertIn(otp, html_body)
        self.assertIn('Valid for 10 minutes', html_body)

        # Wrong OTP rejected
        bad_verify = self.client.post(
            '/api/v1/auth/forgot-password/verify-otp/',
            {'email': self.email, 'otp': '000000' if otp != '000000' else '111111'},
            format='json',
        )
        self.assertEqual(bad_verify.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid OTP succeeds
        ok_verify = self.client.post(
            '/api/v1/auth/forgot-password/verify-otp/',
            {'email': self.email, 'otp': otp},
            format='json',
        )
        self.assertEqual(ok_verify.status_code, status.HTTP_200_OK)
        self.assertTrue(ok_verify.data['valid'])

        # Reset password using OTP
        reset_res = self.client.post(
            '/api/v1/auth/forgot-password/reset/',
            {
                'email': self.email,
                'otp': otp,
                'new_password': 'NewSecurePassword456!',
                'confirm_password': 'NewSecurePassword456!',
            },
            format='json',
        )
        self.assertEqual(reset_res.status_code, status.HTTP_200_OK)

        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('NewSecurePassword456!'))

        # Reusing same OTP fails
        reuse_res = self.client.post(
            '/api/v1/auth/forgot-password/reset/',
            {
                'email': self.email,
                'otp': otp,
                'new_password': 'AnotherPassword789!',
                'confirm_password': 'AnotherPassword789!',
            },
            format='json',
        )
        self.assertEqual(reuse_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_expired_otp_is_rejected(self):
        self.client.post('/api/v1/auth/forgot-password/send-otp/', {'email': self.email}, format='json')
        otp = re.search(r'\b(\d{6})\b', mail.outbox[0].body).group(1)
        PasswordResetToken.objects.filter(user=self.user).update(expires_at=timezone.now() - timedelta(minutes=1))

        res = self.client.post(
            '/api/v1/auth/forgot-password/verify-otp/',
            {'email': self.email, 'otp': otp},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_reset_allows_password_similar_to_username(self):
        mail.outbox.clear()
        self.client.post('/api/v1/auth/forgot-password/send-otp/', {'email': self.email}, format='json')
        otp = re.search(r'\b(\d{6})\b', mail.outbox[0].body).group(1)

        similar_password = f'{self.user.username}@2026'
        res = self.client.post(
            '/api/v1/auth/forgot-password/reset/',
            {
                'email': self.email,
                'otp': otp,
                'new_password': similar_password,
                'confirm_password': similar_password,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(similar_password))
