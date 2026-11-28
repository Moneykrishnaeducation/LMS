import uuid
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from apps.courses.models import Course, CourseCategory
from apps.enrollments.models import Enrollment

User = get_user_model()


@override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
class CourseEnrollmentEmailTests(APITestCase):
    def setUp(self):
        uid = uuid.uuid4().hex[:8]
        self.instructor = User.objects.create_user(
            email=f'inst_{uid}@example.com',
            username=f'inst_{uid}',
            password='Password123!',
            first_name='Meera',
            last_name='Nair',
            is_staff=True,
        )
        self.student = User.objects.create_user(
            email=f'client_{uid}@example.com',
            username=f'client_{uid}',
            password='Password123!',
            first_name='Naveen',
            last_name='Kumar',
        )
        self.admin = User.objects.create_user(
            email=f'admin_{uid}@example.com',
            username=f'admin_{uid}',
            password='Password123!',
            first_name='Portal',
            last_name='Admin',
            is_staff=True,
            is_superuser=True,
        )
        self.category = CourseCategory.objects.create(
            name='Full-Stack Development',
            slug=f'full-stack-{uid}',
        )
        self.course = Course.objects.create(
            title='Modern React & Django Mastery',
            slug=f'react-django-{uid}',
            category=self.category,
            instructor=self.instructor,
            course_level='intermediate',
            access_type='free',
            status='published',
        )

    def test_client_enrolling_in_course_sends_confirmation_email(self):
        mail.outbox.clear()
        self.client.force_authenticate(user=self.student)
        res = self.client.post(
            '/api/v1/enrollments/enrollments/',
            {'course': self.course.id},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Enrollment.objects.filter(student=self.student, course=self.course).exists())

        self.assertEqual(len(mail.outbox), 1)
        sent = mail.outbox[0]
        self.assertEqual(sent.to, [self.student.email])
        self.assertEqual(sent.subject, f'Enrollment Confirmed: {self.course.title} - LMS Portal')
        self.assertIn('Naveen Kumar', sent.body)
        self.assertIn(self.course.title, sent.body)
        self.assertIn('Meera Nair', sent.body)
        self.assertIn(f'/student/course/{self.course.id}', sent.body)

        self.assertEqual(len(sent.alternatives), 1)
        html_body, mimetype = sent.alternatives[0]
        self.assertEqual(mimetype, 'text/html')
        self.assertIn('Enrollment Confirmed', html_body)
        self.assertIn('Naveen Kumar', html_body)
        self.assertIn('Modern React &amp; Django Mastery', html_body)
        self.assertIn('Full-Stack Development', html_body)
        self.assertIn('Meera Nair', html_body)
        self.assertIn(f'/student/course/{self.course.id}', html_body)

    def test_admin_enrolling_student_emails_target_student(self):
        mail.outbox.clear()
        self.client.force_authenticate(user=self.admin)
        res = self.client.post(
            '/api/v1/enrollments/enrollments/',
            {'course': self.course.id, 'student_id': self.student.id},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.student.email])

    def test_enrollment_succeeds_gracefully_when_smtp_fails(self):
        self.client.force_authenticate(user=self.student)
        with patch('apps.enrollments.emails.EmailMultiAlternatives.send', side_effect=ConnectionRefusedError('SMTP offline')):
            res = self.client.post(
                '/api/v1/enrollments/enrollments/',
                {'course': self.course.id},
                format='json',
            )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Enrollment.objects.filter(student=self.student, course=self.course).exists())
