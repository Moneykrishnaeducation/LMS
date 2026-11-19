from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import UserProfile


User = get_user_model()


class CurrentUserProfileUpdateTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='instructor@example.com',
            username='instructor',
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
