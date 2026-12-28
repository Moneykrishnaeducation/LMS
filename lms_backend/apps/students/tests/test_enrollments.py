import uuid
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from apps.staff.models import Course, CourseCategory
from apps.students.models import Enrollment
from apps.roles_permissions.models import Role, UserRole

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
        student_role, _ = Role.objects.get_or_create(code='STUDENT', defaults={'name': 'Student', 'is_active': True})
        UserRole.objects.get_or_create(user=self.student, role=student_role, defaults={'assigned_by': self.admin})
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
            approval_status='approved',
        )

    def test_client_enrolling_in_course_sends_confirmation_email(self):
        mail.outbox.clear()
        self.client.force_authenticate(user=self.student)
        res = self.client.post(
            '/student/enrollments/enrollments/',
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
            '/student/enrollments/enrollments/',
            {'course': self.course.id, 'student_id': self.student.id},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [self.student.email])

    def test_student_cannot_self_complete_enrollment(self):
        self.client.force_authenticate(user=self.student)
        response = self.client.post(
            '/student/enrollments/enrollments/',
            {
                'course': self.course.id,
                'status': 'completed',
                'progress_percentage': 100,
                'completed_at': '2026-12-01T10:00:00Z',
                'order_id': 12345,
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        enrollment = Enrollment.objects.get(student=self.student, course=self.course)
        self.assertEqual(enrollment.status, 'active')
        self.assertEqual(float(enrollment.progress_percentage), 0.0)
        self.assertIsNone(enrollment.completed_at)
        self.assertIsNone(enrollment.order_id)

    def test_student_cannot_enroll_in_paid_course_without_verified_payment(self):
        paid_course = Course.objects.create(
            title='Paid Course',
            slug=f'paid-course-{uuid.uuid4().hex[:8]}',
            instructor=self.instructor,
            access_type='paid',
            price=99,
            status='published',
            approval_status='approved',
        )
        self.client.force_authenticate(user=self.student)
        response = self.client.post(
            '/student/enrollments/enrollments/',
            {'course': paid_course.id, 'order_id': 12345},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Enrollment.objects.filter(student=self.student, course=paid_course).exists())

    def test_enrollment_succeeds_gracefully_when_smtp_fails(self):
        self.client.force_authenticate(user=self.student)
        with patch('apps.students.enrollments__emails.EmailMultiAlternatives.send', side_effect=ConnectionRefusedError('SMTP offline')):
            res = self.client.post(
                '/student/enrollments/enrollments/',
                {'course': self.course.id},
                format='json',
            )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Enrollment.objects.filter(student=self.student, course=self.course).exists())


class EnrollmentPaginationTests(APITestCase):
    def setUp(self):
        uid = uuid.uuid4().hex[:8]
        self.instructor = User.objects.create_user(
            email=f'inst_pg_{uid}@example.com',
            username=f'inst_pg_{uid}',
            password='Password123!',
            first_name='Inst',
            last_name='PG',
            is_staff=True,
        )
        self.admin = User.objects.create_superuser(
            email=f'admin_pg_{uid}@example.com',
            username=f'admin_pg_{uid}',
            password='Password123!',
            first_name='Admin',
            last_name='PG',
        )
        self.course_a = Course.objects.create(
            title='Course Alpha',
            slug=f'course-alpha-{uid}',
            instructor=self.instructor,
            status='published',
            approval_status='approved',
        )
        self.course_b = Course.objects.create(
            title='Course Beta',
            slug=f'course-beta-{uid}',
            instructor=self.instructor,
            status='published',
            approval_status='approved',
        )
        for i in range(1, 8):
            st = User.objects.create_user(
                email=f'learner_{uid}_{i}@example.com',
                username=f'learner_{uid}_{i}',
                password='Password123!',
                first_name=f'Learner{i}',
                last_name='Test',
            )
            Enrollment.objects.create(
                student=st,
                course=self.course_a if i <= 5 else self.course_b,
                progress_percentage=100 if i <= 2 else (40 if i <= 5 else 10),
                status='completed' if i <= 2 else ('cancelled' if i == 7 else 'active'),
            )

    def test_enrollments_backend_pagination_filters_sorting_and_stats(self):
        self.client.force_authenticate(user=self.admin)

        page1 = self.client.get('/student/enrollments/enrollments/?page=1&page_size=5&include_stats=1')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data['count'], 7)
        self.assertEqual(len(page1.data['results']), 5)
        self.assertIsNotNone(page1.data['next'])
        self.assertEqual(page1.data['stats']['total_count'], 7)
        self.assertEqual(page1.data['stats']['active_count'], 4)
        self.assertEqual(page1.data['stats']['completed_count'], 2)
        self.assertEqual(page1.data['stats']['cancelled_count'], 1)

        page2 = self.client.get('/student/enrollments/enrollments/?page=2&page_size=5&include_stats=1')
        self.assertEqual(page2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page2.data['results']), 2)
        self.assertIsNone(page2.data['next'])

        filtered = self.client.get(
            f'/student/enrollments/enrollments/?course_id={self.course_a.id}&status=active&sort_by=progress-low&page_size=5'
        )
        self.assertEqual(filtered.status_code, status.HTTP_200_OK)
        self.assertEqual(filtered.data['count'], 3)
