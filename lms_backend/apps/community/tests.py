from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import CommunityComment, CommunityPost


User = get_user_model()


class StaffCommunityReplyTests(APITestCase):
    def setUp(self):
        self.staff = User.objects.create_user(
            email='instructor@example.com',
            username='instructor',
            password='test-password',
            first_name='Course',
            last_name='Instructor',
            is_staff=True,
        )
        self.student = User.objects.create_user(
            email='student@example.com',
            username='student',
            password='test-password',
            first_name='Course',
            last_name='Student',
        )
        self.post = CommunityPost.objects.create(
            user=self.student,
            title='A community question',
            content='Please explain this concept.',
        )
        self.reply_url = reverse('v1:community-post-reply', kwargs={'pk': self.post.id})

    def test_staff_reply_is_saved_and_returned(self):
        self.client.force_authenticate(user=self.staff)

        response = self.client.post(
            self.reply_url,
            {'comment': 'Here is the instructor explanation.'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['post'], self.post.id)
        self.assertEqual(response.data['user'], self.staff.id)
        self.assertEqual(response.data['comment'], 'Here is the instructor explanation.')
        self.assertEqual(CommunityComment.objects.filter(post=self.post).count(), 1)

    def test_student_cannot_post_an_official_staff_reply(self):
        self.client.force_authenticate(user=self.student)

        response = self.client.post(
            self.reply_url,
            {'comment': 'A reply'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(CommunityComment.objects.filter(post=self.post).exists())

    def test_staff_reply_is_included_in_student_community_post_data(self):
        self.client.force_authenticate(user=self.staff)
        self.client.post(
            self.reply_url,
            {'comment': 'This reply should be visible to learners.'},
            format='json',
        )

        response = self.client.get(reverse('v1:community-post-list'))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        post_data = next(post for post in response.data['results'] if post['id'] == self.post.id)
        self.assertEqual(post_data['replies_count'], 1)
        self.assertEqual(post_data['comments'][0]['comment'], 'This reply should be visible to learners.')
        self.assertEqual(post_data['comments'][0]['author_role'], 'Instructor & Moderator')

    def test_blank_reply_is_rejected(self):
        self.client.force_authenticate(user=self.staff)

        response = self.client.post(self.reply_url, {'comment': '  '}, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(CommunityComment.objects.filter(post=self.post).exists())
