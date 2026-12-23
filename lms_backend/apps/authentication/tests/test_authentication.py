import re
import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.authentication.models import PasswordResetToken, TwoFactorChallenge

User = get_user_model()


@override_settings(
    EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
    SECURE_SSL_REDIRECT=False,
)
class ForgotPasswordOTPTests(TestCase):
    def setUp(self):
        cache.clear()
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

    def test_unregistered_email_returns_generic_success(self):
        res = self.client.post(
            '/api/v1/auth/forgot-password/send-otp/',
            {'email': 'unknown_user@local.test'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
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

        token_row = PasswordResetToken.objects.filter(user=self.user).order_by('-created_at').first()
        self.assertIsNotNone(token_row)
        self.assertEqual(token_row.otp_code, '')
        self.assertNotEqual(token_row.token_hash, otp)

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

    def test_reset_requires_strong_password(self):
        mail.outbox.clear()
        self.client.post('/api/v1/auth/forgot-password/send-otp/', {'email': self.email}, format='json')
        otp = re.search(r'\b(\d{6})\b', mail.outbox[0].body).group(1)

        weak_passwords = [
            'onlyletters',
            'letters123',
            '123456!@',
            'Pass 123!',
        ]
        for weak in weak_passwords:
            res = self.client.post(
                '/api/v1/auth/forgot-password/reset/',
                {
                    'email': self.email,
                    'otp': otp,
                    'new_password': weak,
                    'confirm_password': weak,
                },
                format='json',
            )
            self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST, msg=f'Weak password accepted: {weak}')

        strong_res = self.client.post(
            '/api/v1/auth/forgot-password/reset/',
            {
                'email': self.email,
                'otp': otp,
                'new_password': 'StrongPass#2026',
                'confirm_password': 'StrongPass#2026',
            },
            format='json',
        )
        self.assertEqual(strong_res.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('StrongPass#2026'))


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class ChangePasswordAndTwoFactorTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        uid = uuid.uuid4().hex[:8]
        self.email = f'sec_{uid}@local.test'
        self.password = 'CurrentPass123!'
        self.user = User.objects.create_user(
            email=self.email,
            username=f'sec_{uid}',
            password=self.password,
            first_name='Security',
            last_name='Student',
        )

    def test_change_password_validation_and_success(self):
        self.client.force_authenticate(user=self.user)

        wrong_res = self.client.post(
            '/api/v1/auth/change-password/',
            {
                'current_password': 'WrongPassword!',
                'new_password': 'BrandNewPassword123!',
                'confirm_password': 'BrandNewPassword123!',
            },
            format='json',
        )
        self.assertEqual(wrong_res.status_code, status.HTTP_400_BAD_REQUEST)

        ok_res = self.client.post(
            '/api/v1/auth/change-password/',
            {
                'current_password': self.password,
                'new_password': 'BrandNewPassword123!',
                'confirm_password': 'BrandNewPassword123!',
            },
            format='json',
        )
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('BrandNewPassword123!'))

    def test_email_two_factor_setup_login_and_disable(self):
        self.client.force_authenticate(user=self.user)

        setup_res = self.client.post('/api/v1/auth/2fa/setup/', {'method': 'email'}, format='json')
        self.assertEqual(setup_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        setup_code = re.search(r'\b(\d{6})\b', mail.outbox[0].body).group(1)
        setup_challenge = TwoFactorChallenge.objects.filter(user=self.user, purpose='setup').order_by('-created_at').first()
        self.assertIsNotNone(setup_challenge)
        self.assertEqual(setup_challenge.otp_code, '')
        self.assertNotEqual(setup_challenge.code_hash, setup_code)

        enable_res = self.client.post(
            '/api/v1/auth/2fa/enable/',
            {'method': 'email', 'code': setup_code},
            format='json',
        )
        self.assertEqual(enable_res.status_code, status.HTTP_200_OK)
        self.assertTrue(enable_res.data['is_enabled'])
        backup_codes = enable_res.data['backup_codes']
        self.assertEqual(len(backup_codes), 6)

        # Log out client and attempt password login -> must challenge for 2FA
        self.client.force_authenticate(user=None)
        mail.outbox.clear()
        login_res = self.client.post(
            '/api/v1/auth/login/',
            {'email': self.email, 'password': self.password},
            format='json',
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertTrue(login_res.data.get('requires_2fa'))
        self.assertNotIn('access', login_res.data)
        self.assertEqual(len(mail.outbox), 1)

        login_code = re.search(r'\b(\d{6})\b', mail.outbox[0].body).group(1)
        login_challenge = TwoFactorChallenge.objects.filter(
            challenge_token=login_res.data['challenge_token']
        ).first()
        self.assertIsNotNone(login_challenge)
        self.assertEqual(login_challenge.otp_code, '')
        self.assertNotEqual(login_challenge.code_hash, login_code)

        # Resending login OTP updates only the stored OTP hash
        mail.outbox.clear()
        resend_res = self.client.post(
            '/api/v1/auth/2fa/resend-login-otp/',
            {'challenge_token': login_res.data['challenge_token']},
            format='json',
        )
        self.assertEqual(resend_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        login_code = re.search(r'\b(\d{6})\b', mail.outbox[0].body).group(1)
        login_challenge.refresh_from_db()
        self.assertEqual(login_challenge.otp_code, '')
        self.assertNotEqual(login_challenge.code_hash, login_code)

        verify_res = self.client.post(
            '/api/v1/auth/2fa/verify-login/',
            {'challenge_token': login_res.data['challenge_token'], 'code': login_code},
            format='json',
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertNotIn('access', verify_res.data)
        self.assertNotIn('refresh', verify_res.data)
        self.assertIn('lms_access', self.client.cookies)
        self.assertIn('lms_refresh', self.client.cookies)
        self.assertTrue(self.client.cookies['lms_access']['httponly'])
        self.assertTrue(self.client.cookies['lms_refresh']['httponly'])

        # Verify single-use backup code works too, then disable with password
        login_res_2 = self.client.post(
            '/api/v1/auth/login/',
            {'email': self.email, 'password': self.password},
            format='json',
        )
        backup_verify = self.client.post(
            '/api/v1/auth/2fa/verify-login/',
            {'challenge_token': login_res_2.data['challenge_token'], 'code': backup_codes[0]},
            format='json',
        )
        self.assertEqual(backup_verify.status_code, status.HTTP_200_OK)
        self.assertTrue(backup_verify.data['used_backup_code'])
        self.assertNotIn('access', backup_verify.data)
        self.assertIn('lms_access', self.client.cookies)
        disable_res = self.client.post(
            '/api/v1/auth/2fa/disable/',
            {'password': self.password},
            format='json',
        )
        self.assertEqual(disable_res.status_code, status.HTTP_200_OK)
        self.assertFalse(disable_res.data['is_enabled'])

    def test_totp_authenticator_two_factor_flow(self):
        from apps.authentication.authentication__totp import get_totp_code

        self.client.force_authenticate(user=self.user)
        setup_res = self.client.post('/api/v1/auth/2fa/setup/', {'method': 'totp'}, format='json')
        self.assertEqual(setup_res.status_code, status.HTTP_200_OK)
        secret = setup_res.data['secret']
        self.assertIn('otpauth://totp/', setup_res.data['otpauth_uri'])

        totp_code = get_totp_code(secret)
        enable_res = self.client.post(
            '/api/v1/auth/2fa/enable/',
            {'method': 'totp', 'code': totp_code},
            format='json',
        )
        self.assertEqual(enable_res.status_code, status.HTTP_200_OK)
        self.assertEqual(enable_res.data['method'], 'totp')

        self.client.force_authenticate(user=None)
        login_res = self.client.post(
            '/api/v1/auth/login/',
            {'email': self.email, 'password': self.password},
            format='json',
        )
        self.assertTrue(login_res.data.get('requires_2fa'))
        self.assertEqual(login_res.data.get('method'), 'totp')

        verify_res = self.client.post(
            '/api/v1/auth/2fa/verify-login/',
            {'challenge_token': login_res.data['challenge_token'], 'code': get_totp_code(secret)},
            format='json',
        )
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertIn(settings.AUTH_COOKIE_ACCESS_NAME, verify_res.cookies)
        self.assertIn(settings.AUTH_COOKIE_REFRESH_NAME, verify_res.cookies)
