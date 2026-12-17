from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from apps.instructors.modules.courses.models import Course
from apps.students.modules.enrollments.models import Enrollment
from apps.students.models import StudentProfile

User = get_user_model()


class StudentProvisioningAndRegisterTests(APITestCase):
    def setUp(self):
        self.staff_user = User.objects.create_user(
            email='staff@example.com',
            username='staff_member',
            first_name='Staff',
            last_name='Member',
            password='Password123!',
            is_staff=True,
        )
        self.student_user = User.objects.create_user(
            email='existing.student@example.com',
            username='existing_student',
            first_name='Existing',
            last_name='Student',
            password='Password123!',
            is_staff=False,
        )
        self.course = Course.objects.create(
            instructor=self.staff_user,
            title='Sample LMS Course',
            slug='sample-lms-course',
            status='published',
            approval_status='approved',
        )

    def test_public_client_registration_is_blocked(self):
        payload = {
            'email': 'client.self@example.com',
            'username': 'client_self',
            'first_name': 'Client',
            'last_name': 'User',
            'password': 'Password123!',
            'role': 'student',
        }
        res = self.client.post('/api/v1/accounts/auth/register/', payload, format='json')
        self.assertIn(res.status_code, (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN))
        self.assertFalse(User.objects.filter(email='client.self@example.com').exists())

    def test_student_user_cannot_register_accounts(self):
        self.client.force_authenticate(user=self.student_user)
        payload = {
            'email': 'another.client@example.com',
            'username': 'another_client',
            'first_name': 'Another',
            'last_name': 'Client',
            'password': 'Password123!',
            'role': 'student',
        }
        res = self.client.post('/api/v1/accounts/auth/register/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    def test_staff_can_create_student_and_enroll_in_course(self):
        mail.outbox.clear()
        self.client.force_authenticate(user=self.staff_user)
        payload = {
            'first_name': 'Priya',
            'last_name': 'Sharma',
            'email': 'priya.sharma@example.com',
            'phone': '+91 9876543210',
            'password': 'Password123!',
            'course_id': self.course.id,
            'status': 'active',
        }
        res = self.client.post('/api/v1/students/student-profiles/create-student/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data['email_sent'])
        self.assertIsNone(res.data['email_error'])

        created_user = User.objects.get(email='priya.sharma@example.com')
        self.assertFalse(created_user.is_staff)
        self.assertFalse(created_user.is_superuser)
        self.assertTrue(StudentProfile.objects.filter(user=created_user).exists())
        self.assertTrue(Enrollment.objects.filter(student=created_user, course=self.course).exists())

        self.assertEqual(len(mail.outbox), 1)
        sent = mail.outbox[0]
        self.assertEqual(sent.to, ['priya.sharma@example.com'])
        self.assertIn(created_user.username, sent.body)
        self.assertIn('Password123!', sent.body)
        self.assertIn(self.course.title, sent.body)

    def test_staff_create_student_handles_duplicate_username_gracefully(self):
        self.client.force_authenticate(user=self.staff_user)
        res = self.client.post(
            '/api/v1/students/student-profiles/create-student/',
            {
                'first_name': 'Duplicate',
                'last_name': 'Name',
                'email': 'unique.email@example.com',
                'username': 'staff_member',
                'password': 'Password123!',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        created_user = User.objects.get(email='unique.email@example.com')
        self.assertEqual(created_user.username, 'staff_member1')

    def test_student_cannot_access_staff_create_student_endpoint(self):
        self.client.force_authenticate(user=self.student_user)
        res = self.client.post(
            '/api/v1/students/student-profiles/create-student/',
            {
                'first_name': 'Test',
                'last_name': 'User',
                'email': 'blocked@example.com',
                'password': 'Password123!',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
