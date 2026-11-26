from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import CommunityComment, CommunityPost


User = get_user_model()


class CommunityClientIsolationAndStaffTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser(
            email='admin@example.com',
            username='admin_user',
            password='test-password',
            first_name='Platform',
            last_name='Admin',
        )
        self.staff_one = User.objects.create_user(
            email='staff1@example.com',
            username='staff_one',
            password='test-password',
            first_name='Staff',
            last_name='One',
            is_staff=True,
        )
        self.student_one = User.objects.create_user(
            email='student1@example.com',
            username='student_one',
            password='test-password',
            first_name='Student',
            last_name='One',
        )
        self.student_two = User.objects.create_user(
            email='student2@example.com',
            username='student_two',
            password='test-password',
            first_name='Student',
            last_name='Two',
        )

        self.staff_one_post = CommunityPost.objects.create(
            user=self.staff_one,
            title='Staff Announcement',
            content='Announcement from staff.',
        )
        self.student_one_post = CommunityPost.objects.create(
            user=self.student_one,
            title='Student One Question',
            content='Visible only to Student One, Staff, and Admin.',
        )

    def test_unauthenticated_cannot_list_community_posts(self):
        response = self.client.get(reverse('v1:community-post-list'))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_student_sees_only_own_community_posts(self):
        self.client.force_authenticate(user=self.student_one)
        response = self.client.get(reverse('v1:community-post-list'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        post_ids = [p['id'] for p in response.data['results']]
        self.assertEqual(post_ids, [self.student_one_post.id])

    def test_other_student_does_not_see_another_users_posts(self):
        self.client.force_authenticate(user=self.student_two)
        response = self.client.get(reverse('v1:community-post-list'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['results'], [])

        detail_res = self.client.get(reverse('v1:community-post-detail', kwargs={'pk': self.student_one_post.id}))
        self.assertEqual(detail_res.status_code, status.HTTP_404_NOT_FOUND)

    def test_staff_and_admin_see_all_student_and_staff_posts(self):
        self.client.force_authenticate(user=self.staff_one)
        staff_res = self.client.get(reverse('v1:community-post-list'))
        self.assertEqual(staff_res.status_code, status.HTTP_200_OK)
        self.assertEqual({p['id'] for p in staff_res.data['results']}, {self.staff_one_post.id, self.student_one_post.id})

        self.client.force_authenticate(user=self.admin)
        admin_res = self.client.get(reverse('v1:community-post-list'))
        self.assertEqual(admin_res.status_code, status.HTTP_200_OK)
        self.assertEqual({p['id'] for p in admin_res.data['results']}, {self.staff_one_post.id, self.student_one_post.id})

    def test_staff_reply_is_visible_to_post_owner_student_only(self):
        self.client.force_authenticate(user=self.staff_one)
        reply_url = reverse('v1:community-post-reply', kwargs={'pk': self.student_one_post.id})
        res = self.client.post(reply_url, {'comment': 'Instructor explanation.'}, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(CommunityComment.objects.filter(post=self.student_one_post).count(), 1)

        self.client.force_authenticate(user=self.student_one)
        own_list = self.client.get(reverse('v1:community-post-list'))
        self.assertEqual(own_list.data['results'][0]['replies_count'], 1)
        self.assertEqual(own_list.data['results'][0]['comments'][0]['comment'], 'Instructor explanation.')

        self.client.force_authenticate(user=self.student_two)
        other_list = self.client.get(reverse('v1:community-post-list'))
        self.assertEqual(other_list.data['results'], [])

    def test_student_cannot_post_an_official_staff_reply(self):
        self.client.force_authenticate(user=self.student_one)
        url = reverse('v1:community-post-reply', kwargs={'pk': self.student_one_post.id})
        response = self.client.post(url, {'comment': 'Student attempt'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_blank_reply_is_rejected(self):
        self.client.force_authenticate(user=self.staff_one)
        url = reverse('v1:community-post-reply', kwargs={'pk': self.student_one_post.id})
        response = self.client.post(url, {'comment': '   '}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
