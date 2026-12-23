from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from ..models import UserProfile


User = get_user_model()


class CurrentUserProfileUpdateTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='instructor@example.com',
            username='staff',
            password='test-password',
            first_name='Course',
            last_name='Instructor',
            is_staff=True,
        )
        self.client.force_authenticate(user=self.user)
        self.url = reverse('v1:user-me')

    def test_patch_updates_account_and_public_profile_fields(self):
        response = self.client.patch(
            self.url,
            {
                'first_name': 'Updated',
                'last_name': 'Educator',
                'profile': {
                    'headline': 'Senior educator',
                    'bio': 'A profile biography.',
                    'website': 'https://example.com',
                    'github_url': 'https://github.com/instructor',
                },
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        profile = UserProfile.objects.get(user=self.user)
        self.assertEqual(self.user.first_name, 'Updated')
        self.assertEqual(self.user.last_name, 'Educator')
        self.assertEqual(profile.headline, 'Senior educator')
        self.assertEqual(profile.bio, 'A profile biography.')
        self.assertEqual(profile.website, 'https://example.com')
        self.assertEqual(profile.github_url, 'https://github.com/instructor')
        self.assertEqual(response.data['profile']['github_url'], 'https://github.com/instructor')


    def test_student_cannot_escalate_role_or_staff_flags_through_profile(self):
        student = User.objects.create_user(
            email='self-escalation@example.com',
            username='self_escalation',
            password='test-password',
            first_name='Self',
            last_name='Escalation',
            is_staff=False,
        )
        self.client.force_authenticate(user=student)
        response = self.client.patch(
            self.url,
            {'role': 'admin', 'is_staff': True, 'is_superuser': True},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        student.refresh_from_db()
        self.assertFalse(student.is_staff)
        self.assertFalse(student.is_superuser)


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class AccountCreationEmailTests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            email='admin_provisioner@example.com',
            username='admin_provisioner',
            password='AdminPass123!',
            first_name='Admin',
            last_name='Provisioner',
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.admin_user)

    def test_register_sends_username_and_password_email(self):
        mail.outbox.clear()
        payload = {
            'email': 'new.instructor@example.com',
            'username': 'new_instructor_01',
            'first_name': 'Asha',
            'last_name': 'Verma',
            'password': 'InstructorPass#2026',
            'password_confirm': 'InstructorPass#2026',
            'role': 'staff',
        }
        res = self.client.post('/api/v1/accounts/auth/register/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data['email_sent'])
        self.assertIsNone(res.data['email_error'])
        self.assertEqual(len(mail.outbox), 1)

        sent = mail.outbox[0]
        self.assertEqual(sent.to, ['new.instructor@example.com'])
        self.assertIn('new_instructor_01', sent.body)
        self.assertIn('InstructorPass#2026', sent.body)
        self.assertIn('Instructor', sent.body)

        self.assertEqual(len(sent.alternatives), 1)
        html_body, mimetype = sent.alternatives[0]
        self.assertEqual(mimetype, 'text/html')
        self.assertIn('Account Provisioned', html_body)
        self.assertIn('Asha Verma', html_body)
        self.assertIn('new_instructor_01', html_body)
        self.assertIn('InstructorPass#2026', html_body)

    def test_register_without_password_auto_generates_and_emails_credentials(self):
        mail.outbox.clear()
        payload = {
            'email': 'auto.pass@example.com',
            'username': 'auto_pass_user',
            'first_name': 'Ravi',
            'last_name': 'Kumar',
            'role': 'student',
        }
        res = self.client.post('/api/v1/accounts/auth/register/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data['email_sent'])
        self.assertEqual(len(mail.outbox), 1)

        body = mail.outbox[0].body
        self.assertIn('auto_pass_user', body)
        password_line = next((line for line in body.splitlines() if line.startswith('Password')), '')
        generated_password = password_line.split(':', 1)[1].strip()
        self.assertGreaterEqual(len(generated_password), 10)

        created_user = User.objects.get(email='auto.pass@example.com')
        self.assertTrue(created_user.check_password(generated_password))

    def test_register_succeeds_gracefully_when_smtp_fails(self):
        with patch('apps.accounts.emails.EmailMultiAlternatives.send', side_effect=ConnectionRefusedError('SMTP offline')):
            res = self.client.post(
                '/api/v1/accounts/auth/register/',
                {
                    'email': 'offline.mail@example.com',
                    'username': 'offline_mail_user',
                    'first_name': 'Offline',
                    'last_name': 'Mail',
                    'password': 'OfflinePass#123',
                    'role': 'student',
                },
                format='json',
            )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(res.data['email_sent'])
        self.assertIn('SMTP offline', res.data['email_error'])
        self.assertTrue(User.objects.filter(email='offline.mail@example.com').exists())


class UserDeleteTests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            email='admin_deleter@example.com',
            username='admin_deleter',
            password='AdminPass123!',
            first_name='Admin',
            last_name='Deleter',
            is_staff=True,
            is_superuser=True,
        )
        self.target_user = User.objects.create_user(
            email='remove_me@example.com',
            username='remove_me_user',
            password='UserPass123!',
            first_name='Remove',
            last_name='Me',
        )
        UserProfile.objects.create(user=self.target_user)

    def test_admin_can_delete_user_from_database(self):
        self.client.force_authenticate(user=self.admin_user)
        res = self.client.delete(f'/api/v1/accounts/users/{self.target_user.id}/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertFalse(User.objects.filter(id=self.target_user.id).exists())

    def test_admin_cannot_delete_self(self):
        self.client.force_authenticate(user=self.admin_user)
        res = self.client.delete(f'/api/v1/accounts/users/{self.admin_user.id}/')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(User.objects.filter(id=self.admin_user.id).exists())

    def test_student_cannot_delete_user(self):
        self.client.force_authenticate(user=self.target_user)
        res = self.client.delete(f'/api/v1/accounts/users/{self.admin_user.id}/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(User.objects.filter(id=self.admin_user.id).exists())


class UserPaginationAndFilterTests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            email='admin_pager@example.com',
            username='admin_pager',
            password='AdminPass123!',
            first_name='Admin',
            last_name='Pager',
        )
        for i in range(1, 8):
            User.objects.create_user(
                email=f'learner{i}@example.com',
                username=f'learner_{i}',
                password='UserPass123!',
                first_name=f'Learner{i}',
                last_name='Test',
                is_active=(i % 2 == 1),
                is_verified=(i <= 3),
            )
        self.staff_user = User.objects.create_user(
            email='staff_pager@example.com',
            username='staff_pager',
            password='StaffPass123!',
            first_name='Staff',
            last_name='Member',
            is_staff=True,
            is_active=True,
        )

    def test_users_backend_pagination_filters_and_stats(self):
        self.client.force_authenticate(user=self.admin_user)

        page1 = self.client.get('/api/v1/accounts/users/?page=1&page_size=6&include_stats=1')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data['count'], 9)
        self.assertEqual(len(page1.data['results']), 6)
        self.assertIsNotNone(page1.data['next'])
        self.assertEqual(page1.data['stats']['total_count'], 9)
        self.assertEqual(page1.data['stats']['active_count'], 6)
        self.assertEqual(page1.data['stats']['verified_count'], 4)

        page2 = self.client.get('/api/v1/accounts/users/?page=2&page_size=6&include_stats=1')
        self.assertEqual(page2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page2.data['results']), 3)
        self.assertIsNone(page2.data['next'])

        inactive_students = self.client.get('/api/v1/accounts/users/?role=student&status=inactive&page_size=6')
        self.assertEqual(inactive_students.status_code, status.HTTP_200_OK)
        self.assertEqual(inactive_students.data['count'], 3)

        staff_only = self.client.get('/api/v1/accounts/users/?role=staff&search=staff_pager')
        self.assertEqual(staff_only.status_code, status.HTTP_200_OK)
        self.assertEqual(staff_only.data['count'], 1)
        self.assertEqual(staff_only.data['results'][0]['email'], 'staff_pager@example.com')


class RoleSpecificProfileProvisioningTests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            email='profile_admin@example.com',
            username='profile_admin',
            password='AdminPass123!',
            first_name='Profile',
            last_name='Admin',
            is_staff=True,
            is_superuser=True,
        )
        self.client.force_authenticate(user=self.admin_user)

    def _register(self, role, email, username):
        return self.client.post(
            '/api/v1/accounts/auth/register/',
            {
                'email': email,
                'username': username,
                'first_name': 'Test',
                'last_name': role.title(),
                'password': 'RolePass#2026',
                'password_confirm': 'RolePass#2026',
                'role': role,
            },
            format='json',
        )

    def test_staff_registration_creates_staff_profile(self):
        from apps.staff.models import StaffProfile

        response = self._register('staff', 'profile.staff@example.com', 'profile_staff')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email='profile.staff@example.com')
        profile = StaffProfile.objects.get(user=user)
        self.assertEqual(profile.employee_code, f'STF-{user.pk:04d}')

    def test_legacy_instructor_registration_creates_staff_role_and_profile(self):
        from apps.roles_permissions.models import UserRole
        from apps.staff.models import StaffProfile

        response = self._register('instructor', 'legacy.instructor@example.com', 'legacy_instructor')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        user = User.objects.get(email='legacy.instructor@example.com')
        assignment = UserRole.objects.get(user=user)
        self.assertEqual(assignment.role.code, 'STAFF')
        self.assertTrue(StaffProfile.objects.filter(user=user).exists())
        self.assertEqual(response.data['user']['role'], 'staff')
        self.assertNotIn('INSTRUCTOR', response.data['user']['roles'])

    def test_admin_registration_creates_admin_profile(self):
        from ..models import AdminProfile

        response = self._register('admin', 'profile.admin@example.com', 'profile_admin_new')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email='profile.admin@example.com')
        profile = AdminProfile.objects.get(user=user)
        self.assertEqual(profile.admin_code, f'ADM-{user.pk:04d}')


class SecurityHardeningRegressionTests(APITestCase):
    def setUp(self):
        self.admin_user = User.objects.create_superuser(
            email='sec_admin@example.com',
            username='sec_admin',
            password='AdminPass123!',
            first_name='Sec',
            last_name='Admin',
        )
        self.staff_user = User.objects.create_user(
            email='sec_staff@example.com',
            username='sec_staff',
            password='StaffPass123!',
            first_name='Sec',
            last_name='Staff',
            is_staff=True,
        )

    def test_staff_cannot_deactivate_or_delete_admin(self):
        self.client.force_authenticate(user=self.staff_user)
        toggle_res = self.client.post(f'/api/v1/accounts/users/{self.admin_user.id}/toggle-active/')
        self.assertEqual(toggle_res.status_code, status.HTTP_403_FORBIDDEN)
        self.admin_user.refresh_from_db()
        self.assertTrue(self.admin_user.is_active)

        del_res = self.client.delete(f'/api/v1/accounts/users/{self.admin_user.id}/')
        self.assertEqual(del_res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(User.objects.filter(id=self.admin_user.id).exists())

    def test_svg_avatar_upload_is_rejected(self):
        from django.core.files.uploadedfile import SimpleUploadedFile

        self.client.force_authenticate(user=self.staff_user)
        svg = SimpleUploadedFile('evil.svg', b'<svg onload="alert(1)"></svg>', content_type='image/svg+xml')
        res = self.client.post('/api/v1/accounts/users/me/avatar/', {'avatar': svg}, format='multipart')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
