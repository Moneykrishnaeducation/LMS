import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.staff.models import Course
from apps.students.models import Enrollment, Notification
from apps.roles_permissions.models import Role, UserRole

User = get_user_model()


class AdminDashboardAnalyticsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        uid = uuid.uuid4().hex[:8]
        self.instructor = User.objects.create_user(
            email=f'inst_{uid}@local.test',
            username=f'inst_{uid}',
            password='Password123!',
            first_name='Inst',
            last_name='One',
            is_staff=True,
        )
        self.student = User.objects.create_user(
            email=f'stu_{uid}@local.test',
            username=f'stu_{uid}',
            password='Password123!',
            first_name='Stu',
            last_name='One',
        )
        self.admin = User.objects.create_superuser(
            email=f'admin_{uid}@local.test',
            username=f'admin_{uid}',
            password='Password123!',
            first_name='Admin',
            last_name='User',
        )
        self.student_role = Role.objects.create(name='Student', code='student')
        self.staff_role = Role.objects.create(name='Staff', code='staff')
        self.admin_role = Role.objects.create(name='Admin', code='admin')
        UserRole.objects.create(user=self.student, role=self.student_role, assigned_by=self.admin)
        UserRole.objects.create(user=self.instructor, role=self.staff_role, assigned_by=self.admin)
        self.role_admin = User.objects.create_user(
            email=f'role_admin_{uid}@local.test',
            username=f'role_admin_{uid}',
            password='Password123!',
        )
        UserRole.objects.create(user=self.role_admin, role=self.admin_role, assigned_by=self.admin)
        self.course = Course.objects.create(
            instructor=self.instructor,
            title=f'Course {uid}',
            slug=f'course-{uid}',
            thumbnail='/media/uploads/images/sample_thumb.jpg',
            status='published',
            approval_status='approved',
        )

    def test_client_and_enrollment_overview_uses_real_db_counts(self):
        dashboard_url = '/admin/dashboard/'
        self.assertEqual(self.client.get(dashboard_url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(user=self.student)
        self.assertEqual(self.client.get(dashboard_url).status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.instructor)
        self.assertEqual(self.client.get(dashboard_url).status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        Enrollment.objects.create(student=self.student, course=self.course, status='active')

        res = self.client.get(f'{dashboard_url}?time_range=Last+7+Days')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        top_course = res.data['top_courses'][0]
        self.assertEqual(top_course['thumbnail'], '/media/uploads/images/sample_thumb.jpg')
        self.assertEqual(top_course['rating'], '0.0')
        self.assertEqual(top_course['revenue'], '$0')
        self.assertNotIn('logo_type', top_course)
        self.assertEqual(res.data['recent_users'][0]['avatar'], '')

        chart = res.data['revenue_chart']
        # 1 client (self.student; self.instructor is staff and excluded) + 1 enrollment = 2
        self.assertEqual(chart['Week']['total'], 2)
        self.assertEqual(chart['Month']['total'], 2)
        self.assertEqual(chart['Year']['total'], 2)

        today_week_pt = chart['Week']['points'][-1]
        self.assertEqual(today_week_pt['clients'], 1)
        self.assertEqual(today_week_pt['enrollments'], 1)
        self.assertEqual(today_week_pt['amount'], 2)

        # Older client & enrollment outside 7-day window appear in Month/Year, not Week
        old_user = User.objects.create_user(
            email=f'old_{uuid.uuid4().hex[:6]}@local.test',
            username=f'old_{uuid.uuid4().hex[:6]}',
            password='Password123!',
            first_name='Old',
            last_name='User',
        )
        User.objects.filter(id=old_user.id).update(created_at=timezone.now() - timedelta(days=15))
        old_enr = Enrollment.objects.create(student=old_user, course=self.course, status='active')
        Enrollment.objects.filter(id=old_enr.id).update(enrolled_at=timezone.now() - timedelta(days=15))

        res2 = self.client.get('/admin/dashboard/')
        chart2 = res2.data['revenue_chart']
        self.assertEqual(chart2['Week']['total'], 2)
        self.assertEqual(chart2['Month']['total'], 4)
        self.assertEqual(chart2['Year']['total'], 4)

    def test_cms_and_organizations_do_not_leak_sensitive_models(self):
        self.assertEqual(self.client.get('/admin/cms/audit-logs/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get('/admin/cms/user-activity-logs/').status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(
            self.client.get('/organizations/organization-users/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.client.force_authenticate(user=self.student)
        post_log = self.client.post('/admin/activity-logs/', {'action': 'fake'}, format='json')
        self.assertEqual(post_log.status_code, status.HTTP_403_FORBIDDEN)


    def test_admin_notification_broadcast_is_admin_only(self):
        url = "/admin/notifications/"
        self.assertEqual(self.client.get(url).status_code, status.HTTP_401_UNAUTHORIZED)
        self.client.force_authenticate(user=self.student)
        self.assertEqual(self.client.get(url).status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            self.client.post(url, {"title": "Notice", "message": "Message"}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(user=self.admin)
        created = self.client.post(
            url,
            {"title": "Maintenance", "message": "Scheduled maintenance", "notification_type": "system", "reference_type": "Superuser"},
            format="json",
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        notification_id = created.data["id"]
        self.assertEqual(created.data["recipient_count"], User.objects.filter(is_active=True, is_superuser=True).count())
        self.assertEqual(
            Notification.objects.filter(
                reference_type=created.data["reference_type"],
                reference_id=notification_id,
            ).count(),
            User.objects.filter(is_active=True, is_superuser=True).count(),
        )
        listed = self.client.get(url)
        self.assertEqual(listed.status_code, status.HTTP_200_OK)
        self.assertEqual(len(listed.data), 1)
        self.assertEqual(listed.data[0]["recipient_count"], User.objects.filter(is_active=True, is_superuser=True).count())
        self.assertEqual(
            self.client.delete(f"{url}{notification_id}/").status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertFalse(Notification.objects.filter(reference_id=notification_id).exists())

    def test_admin_sensitive_endpoints_are_not_available_to_staff_or_students(self):
        sensitive_urls = (
            '/admin/reports/',
            '/admin/audit-logs/audit-logs/',
            '/admin/activity-logs/',
        )
        for user in (self.student, self.instructor):
            self.client.force_authenticate(user=user)
            for url in sensitive_urls:
                with self.subTest(user=user.email, url=url):
                    self.assertEqual(self.client.get(url).status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        for url in sensitive_urls:
            with self.subTest(user='admin', url=url):
                self.assertEqual(self.client.get(url).status_code, status.HTTP_200_OK)

    def test_cms_page_serializer_accepts_frontend_field_names(self):
        from apps.admin.serializers.cms import WebsitePageSerializer

        payload = {
            "title": "Admin CMS test",
            "slug": f"admin-cms-{uuid.uuid4().hex[:8]}",
            "content": {"blocks": [{"type": "text", "value": "CMS content"}]},
            "is_published": False,
            "meta_title": "CMS meta title",
        }
        serializer = WebsitePageSerializer(data=payload)
        self.assertTrue(serializer.is_valid(), serializer.errors)
        page = serializer.save(created_by=self.admin)
        self.assertEqual(page.page_content, payload["content"])
        self.assertEqual(page.status, "draft")
        self.assertFalse(WebsitePageSerializer(page).data["is_published"])

    def test_unimplemented_commerce_routes_do_not_expose_generic_admin_models(self):
        self.client.force_authenticate(user=self.admin)
        unsafe_legacy_routes = (
            '/admin/coupons/user-activity-logs/',
            '/admin/coupons/audit-logs/',
            '/admin/memberships/user-activity-logs/',
            '/admin/memberships/audit-logs/',
            '/admin/payments/user-activity-logs/',
            '/admin/subscriptions/user-activity-logs/',
        )
        for url in unsafe_legacy_routes:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, status.HTTP_404_NOT_FOUND)
