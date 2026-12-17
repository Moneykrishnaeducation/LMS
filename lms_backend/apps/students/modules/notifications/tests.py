from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.students.modules.notifications.models import Notification, NotificationPreference
from apps.students.modules.notifications.services import broadcast_notification, send_notification

User = get_user_model()


class NotificationSystemTests(TestCase):
    def setUp(self):
        self.student_a = User.objects.create_user(
            email='student_a@test.com',
            username='student_a',
            password='Password123!',
            first_name='Alice',
            last_name='Student',
        )
        self.student_b = User.objects.create_user(
            email='student_b@test.com',
            username='student_b',
            password='Password123!',
            first_name='Bob',
            last_name='Student',
        )
        self.admin = User.objects.create_superuser(
            email='admin@test.com',
            username='admin_user',
            password='Password123!',
            first_name='Super',
            last_name='Admin',
        )
        self.client = APIClient()

    def test_preferences_me_get_and_patch(self):
        self.client.force_authenticate(user=self.student_a)
        res = self.client.get('/api/v1/notifications/notification-preferences/me/')
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data['webinars_enabled'])
        self.assertFalse(res.data['marketing_enabled'])

        patch_res = self.client.patch(
            '/api/v1/notifications/notification-preferences/me/',
            {
                'webinars_enabled': False,
                'marketing_enabled': True,
                'assignments_enabled': False,
            },
            format='json',
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertFalse(patch_res.data['webinars_enabled'])
        self.assertTrue(patch_res.data['marketing_enabled'])
        self.assertFalse(patch_res.data['assignments_enabled'])

        prefs = NotificationPreference.objects.get(user=self.student_a)
        self.assertFalse(prefs.webinars_enabled)
        self.assertTrue(prefs.marketing_enabled)

    def test_send_notification_respects_user_preferences(self):
        NotificationPreference.objects.create(
            user=self.student_a,
            webinars_enabled=False,
            assignments_enabled=True,
            community_enabled=True,
            security_enabled=True,
            marketing_enabled=False,
        )

        skipped = send_notification(
            self.student_a,
            title='Live Session Reminder',
            message='Starts in 1 hour',
            notification_type='live_class',
        )
        self.assertIsNone(skipped)

        created = send_notification(
            self.student_a,
            title='Assignment Graded',
            message='Score 96/100',
            notification_type='assignment',
        )
        self.assertIsNotNone(created)
        self.assertEqual(Notification.objects.filter(user=self.student_a).count(), 1)

    def test_student_inbox_isolation_and_read_actions(self):
        n1 = Notification.objects.create(
            user=self.student_a,
            title='Hello Alice',
            message='Msg 1',
            notification_type='assignment',
        )
        n2 = Notification.objects.create(
            user=self.student_a,
            title='Security Alert',
            message='Msg 2',
            notification_type='security',
        )
        n_other = Notification.objects.create(
            user=self.student_b,
            title='Hello Bob',
            message='Other user msg',
            notification_type='system',
        )

        self.client.force_authenticate(user=self.student_a)

        list_res = self.client.get('/api/v1/notifications/notifications/')
        self.assertEqual(list_res.status_code, 200)
        items = list_res.data.get('results', list_res.data) if isinstance(list_res.data, dict) else list_res.data
        returned_ids = [item['id'] for item in items]
        self.assertIn(n1.id, returned_ids)
        self.assertIn(n2.id, returned_ids)
        self.assertNotIn(n_other.id, returned_ids)

        count_res = self.client.get('/api/v1/notifications/notifications/unread-count/')
        self.assertEqual(count_res.status_code, 200)
        self.assertEqual(count_res.data['unread_count'], 2)

        mark_res = self.client.post(f'/api/v1/notifications/notifications/{n1.id}/mark-read/')
        self.assertEqual(mark_res.status_code, 200)
        self.assertTrue(mark_res.data['is_read'])

        count_res_after = self.client.get('/api/v1/notifications/notifications/unread-count/')
        self.assertEqual(count_res_after.data['unread_count'], 1)

        mark_all_res = self.client.post('/api/v1/notifications/notifications/mark-all-read/')
        self.assertEqual(mark_all_res.status_code, 200)
        self.assertEqual(mark_all_res.data['unread_count'], 0)

        clear_res = self.client.post('/api/v1/notifications/notifications/clear-read/')
        self.assertEqual(clear_res.status_code, 200)
        self.assertEqual(clear_res.data['deleted_count'], 2)
        self.assertEqual(Notification.objects.filter(user=self.student_a).count(), 0)
        self.assertEqual(Notification.objects.filter(user=self.student_b).count(), 1)

    def test_admin_broadcast_create(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.post(
            '/api/v1/notifications/notifications/',
            {
                'title': 'Platform Update',
                'message': 'New practice labs are live.',
                'notification_type': 'info',
                'reference_type': 'Students',
            },
            format='json',
        )
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Notification.objects.filter(user=self.student_a, title='Platform Update').count(), 1)
        self.assertEqual(Notification.objects.filter(user=self.student_b, title='Platform Update').count(), 1)

        # Marketing broadcast only hits users with marketing_enabled=True
        NotificationPreference.objects.create(user=self.student_a, marketing_enabled=True)
        created = broadcast_notification(
            title='Course Discount',
            message='20% off',
            notification_type='marketing',
            target_group='Students',
        )
        self.assertEqual(len(created), 1)
        self.assertEqual(created[0].user_id, self.student_a.id)
