from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.instructors.modules.courses.models import Course
from apps.students.modules.enrollments.models import Enrollment
from apps.instructors.modules.assignments.models import Assignment, AssignmentSubmission
from apps.instructors.modules.quizzes.models import Quiz

User = get_user_model()


class CourseAndUploadPermissionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_superuser(
            email='admin_perm@example.com',
            username='admin_perm',
            password='Password123!',
            first_name='Admin',
            last_name='User',
        )
        self.staff_user = User.objects.create_user(
            email='staff_perm@example.com',
            username='staff_perm',
            password='Password123!',
            first_name='Staff',
            last_name='User',
            is_staff=True,
            is_superuser=False,
        )
        self.course = Course.objects.create(
            instructor=self.admin_user,
            title='Sample Course',
            slug='sample-course',
            status='published',
            approval_status='approved',
            sections=[
                {
                    'id': 1,
                    'course_id': 1,
                    'title': 'Module 1',
                    'description': '',
                    'sort_order': 1,
                    'is_published': True,
                    'lessons': [
                        {
                            'id': 1,
                            'section_id': 1,
                            'title': 'Lesson 1',
                            'lesson_type': 'video',
                            'duration_seconds': 0,
                            'sort_order': 1,
                            'is_preview': False,
                            'is_downloadable': False,
                            'is_published': True,
                        }
                    ],
                }
            ],
        )
        self.section_id = 1

    def test_staff_can_view_courses_and_lessons(self):
        self.client.force_authenticate(user=self.staff_user)
        self.assertEqual(self.client.get('/api/v1/courses/courses/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(f'/api/v1/courses/courses/{self.course.id}/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get('/api/v1/lessons/lessons/').status_code, status.HTTP_200_OK)

    def test_staff_cannot_create_update_delete_course_or_upload_media(self):
        self.client.force_authenticate(user=self.staff_user)

        create_course = self.client.post('/api/v1/courses/courses/', {'title': 'Blocked Course'}, format='json')
        self.assertEqual(create_course.status_code, status.HTTP_403_FORBIDDEN)

        patch_course = self.client.patch(
            f'/api/v1/courses/courses/{self.course.id}/',
            {'title': 'Updated By Staff'},
            format='json',
        )
        self.assertEqual(patch_course.status_code, status.HTTP_403_FORBIDDEN)

        delete_course = self.client.delete(f'/api/v1/courses/courses/{self.course.id}/')
        self.assertEqual(delete_course.status_code, status.HTTP_403_FORBIDDEN)

        create_lesson = self.client.post(
            '/api/v1/lessons/lessons/',
            {'section': self.section_id, 'title': 'Blocked Lesson'},
            format='json',
        )
        self.assertEqual(create_lesson.status_code, status.HTTP_403_FORBIDDEN)

        video_file = SimpleUploadedFile('lecture.mp4', b'fake-video-bytes', content_type='video/mp4')
        upload_lessons = self.client.post('/api/v1/lessons/upload/', {'file': video_file}, format='multipart')
        self.assertEqual(upload_lessons.status_code, status.HTTP_403_FORBIDDEN)

        video_file_2 = SimpleUploadedFile('lecture2.mp4', b'fake-video-bytes', content_type='video/mp4')
        upload_courses = self.client.post('/api/v1/courses/upload/', {'file': video_file_2}, format='multipart')
        self.assertEqual(upload_courses.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_create_course_and_upload_media(self):
        self.client.force_authenticate(user=self.admin_user)

        create_course = self.client.post(
            '/api/v1/courses/courses/',
            {'title': 'Admin Created Course', 'status': 'published'},
            format='json',
        )
        self.assertEqual(create_course.status_code, status.HTTP_201_CREATED)

        video_file = SimpleUploadedFile('admin_lecture.mp4', b'fake-video-bytes', content_type='video/mp4')
        upload_res = self.client.post('/api/v1/lessons/upload/', {'file': video_file}, format='multipart')
        self.assertEqual(upload_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(upload_res.data.get('success'))

    def test_uploaded_video_serves_with_http_range_support(self):
        import tempfile
        from django.test import override_settings

        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                self.client.force_authenticate(user=self.admin_user)
                payload = b'0123456789abcdef'
                video_file = SimpleUploadedFile('range_lecture.mp4', payload, content_type='video/mp4')
                upload_res = self.client.post('/api/v1/lessons/upload/', {'file': video_file}, format='multipart')
                self.assertEqual(upload_res.status_code, status.HTTP_201_CREATED)
                media_url = upload_res.data['url']

                full_res = self.client.get(media_url)
                self.assertEqual(full_res.status_code, status.HTTP_200_OK)
                self.assertEqual(full_res.get('Accept-Ranges'), 'bytes')
                full_res.close()

                range_res = self.client.get(media_url, HTTP_RANGE='bytes=0-3')
                self.assertEqual(range_res.status_code, status.HTTP_206_PARTIAL_CONTENT)
                self.assertEqual(range_res.get('Accept-Ranges'), 'bytes')
                self.assertEqual(range_res.get('Content-Range'), f'bytes 0-3/{len(payload)}')
                self.assertEqual(b''.join(range_res.streaming_content), b'0123')
                range_res.close()


class AssignmentAndQuizPermissionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_user = User.objects.create_superuser(
            email='admin_aq@example.com',
            username='admin_aq',
            password='Password123!',
            first_name='Admin',
            last_name='AQ',
        )
        self.staff_user = User.objects.create_user(
            email='staff_aq@example.com',
            username='staff_aq',
            password='Password123!',
            first_name='Staff',
            last_name='AQ',
            is_staff=True,
            is_superuser=False,
        )
        self.student_user = User.objects.create_user(
            email='student_aq@example.com',
            username='student_aq',
            password='Password123!',
            first_name='Student',
            last_name='AQ',
            is_staff=False,
            is_superuser=False,
        )
        self.course = Course.objects.create(
            instructor=self.admin_user,
            title='AQ Course',
            slug='aq-course',
            status='published',
            approval_status='approved',
        )
        self.assignment = Assignment.objects.create(
            course=self.course,
            instructor=self.staff_user,
            title='Initial Assignment',
            status='published',
        )
        Enrollment.objects.get_or_create(student=self.student_user, course=self.course)
        self.submission = AssignmentSubmission.objects.create(
            assignment=self.assignment,
            student=self.student_user,
            submission_text='My solution',
            status='submitted',
        )
        self.quiz = Quiz.objects.create(
            course=self.course,
            title='Initial Quiz',
            pass_percentage=60,
            duration_minutes=20,
        )

    def test_staff_cannot_create_edit_delete_assignments_but_can_grade(self):
        self.client.force_authenticate(user=self.staff_user)

        self.assertEqual(self.client.get('/api/v1/assignments/assignments/').status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post('/api/v1/assignments/assignments/', {'title': 'New', 'course': self.course.id}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.patch(f'/api/v1/assignments/assignments/{self.assignment.id}/', {'title': 'Edited'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f'/api/v1/assignments/assignments/{self.assignment.id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Staff can still grade student submissions
        grade_res = self.client.patch(
            f'/api/v1/assignments/assignment-submissions/{self.submission.id}/',
            {'marks_obtained': 88, 'feedback': 'Good work', 'status': 'graded'},
            format='json',
        )
        self.assertEqual(grade_res.status_code, status.HTTP_200_OK)

    def test_staff_cannot_modify_quizzes_or_upload_questions(self):
        self.client.force_authenticate(user=self.staff_user)

        self.assertEqual(self.client.get('/api/v1/quizzes/quizzes/').status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post('/api/v1/quizzes/quizzes/', {'title': 'Staff Quiz', 'course': self.course.id}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.patch(f'/api/v1/quizzes/quizzes/{self.quiz.id}/', {'title': 'Edited Quiz'}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(f'/api/v1/quizzes/quizzes/{self.quiz.id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(
                f'/api/v1/quizzes/quizzes/{self.quiz.id}/batch-save-questions/',
                {'questions': [{'question_text': 'Q1', 'options': [{'option_text': 'A', 'is_correct': True}]}]},
                format='json',
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_admin_can_create_edit_delete_assignments_and_quizzes(self):
        self.client.force_authenticate(user=self.admin_user)

        create_a = self.client.post(
            '/api/v1/assignments/assignments/',
            {'title': 'Admin Assignment', 'course_id': self.course.id, 'instructor_id': self.staff_user.id},
            format='json',
        )
        self.assertEqual(create_a.status_code, status.HTTP_201_CREATED)

        create_q = self.client.post(
            '/api/v1/quizzes/quizzes/',
            {'title': 'Admin Quiz', 'course_id': self.course.id},
            format='json',
        )
        self.assertEqual(create_q.status_code, status.HTTP_201_CREATED)
        q_id = create_q.data['id']

        batch_res = self.client.post(
            f'/api/v1/quizzes/quizzes/{q_id}/batch-save-questions/',
            {
                'questions': [
                    {
                        'question_text': 'Sample Q?',
                        'question_type': 'mcq',
                        'marks': 10,
                        'options': [
                            {'option_text': 'Yes', 'is_correct': True},
                            {'option_text': 'No', 'is_correct': False},
                        ],
                    }
                ],
                'replace_existing': True,
            },
            format='json',
        )
        self.assertEqual(batch_res.status_code, status.HTTP_200_OK)
        self.assertTrue(batch_res.data.get('success'))

    def test_admin_courses_backend_pagination_and_stats(self):
        for i in range(1, 7):
            Course.objects.create(
                instructor=self.staff_user,
                title=f'Paginated Course {i}',
                slug=f'paginated-course-{i}',
                status='published' if i % 2 == 0 else 'draft',
                approval_status='pending' if i <= 3 else 'approved',
            )

        self.client.force_authenticate(user=self.admin_user)
        page1 = self.client.get('/api/v1/courses/courses/?page=1&page_size=5&include_stats=1')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data['count'], 7)
        self.assertEqual(len(page1.data['results']), 5)
        self.assertIsNotNone(page1.data['next'])
        self.assertEqual(page1.data['stats']['total_courses'], 7)
        self.assertEqual(page1.data['stats']['published_count'], 4)
        self.assertEqual(page1.data['stats']['pending_count'], 3)

        page2 = self.client.get('/api/v1/courses/courses/?page=2&page_size=5&include_stats=1')
        self.assertEqual(page2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page2.data['results']), 2)
        self.assertIsNone(page2.data['next'])

        filtered = self.client.get(
            f'/api/v1/courses/courses/?page=1&page_size=5&approval_status=pending&search={self.staff_user.email}'
        )
        self.assertEqual(filtered.status_code, status.HTTP_200_OK)
        self.assertEqual(filtered.data['count'], 3)
        self.assertEqual(len(filtered.data['results']), 3)

    def test_assignments_backend_pagination_filters_sorting_and_stats(self):
        for i in range(1, 7):
            Assignment.objects.create(
                course=self.course,
                instructor=self.staff_user,
                title=f'Capstone Assignment {i}',
                total_marks=100 + i * 10,
                status='published' if i <= 4 else 'draft',
            )

        self.client.force_authenticate(user=self.admin_user)
        page1 = self.client.get('/api/v1/assignments/assignments/?page=1&page_size=5&include_stats=1')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data['count'], 7)
        self.assertEqual(len(page1.data['results']), 5)
        self.assertIsNotNone(page1.data['next'])
        self.assertEqual(page1.data['stats']['total_count'], 7)
        self.assertEqual(page1.data['stats']['submissions_count'], 1)
        self.assertEqual(page1.data['stats']['pending_count'], 1)

        page2 = self.client.get('/api/v1/assignments/assignments/?page=2&page_size=5&include_stats=1')
        self.assertEqual(page2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page2.data['results']), 2)
        self.assertIsNone(page2.data['next'])

        filtered = self.client.get(
            f'/api/v1/assignments/assignments/?status=published&instructor={self.staff_user.id}&sort_by=points&page_size=5'
        )
        self.assertEqual(filtered.status_code, status.HTTP_200_OK)
        self.assertEqual(filtered.data['count'], 5)

    def test_requires_resubmission_and_student_reupload_flow(self):
        # Staff requests resubmission with score 3 & feedback
        self.client.force_authenticate(user=self.staff_user)
        grade_res = self.client.patch(
            f'/api/v1/assignments/assignment-submissions/{self.submission.id}/',
            {'marks_obtained': 3, 'feedback': 'Fix section 2', 'status': 'resubmit'},
            format='json',
        )
        self.assertEqual(grade_res.status_code, status.HTTP_200_OK)
        self.assertEqual(grade_res.data['status'], 'resubmit')

        # Student sees resubmit status in pending tab (not graded)
        self.client.force_authenticate(user=self.student_user)
        pending_res = self.client.get('/api/v1/assignments/assignments/?tab=pending')
        self.assertEqual(pending_res.status_code, status.HTTP_200_OK)
        self.assertEqual(pending_res.data['count'], 1)
        self.assertEqual(pending_res.data['results'][0]['submission_status'], 'resubmit')
        self.assertEqual(pending_res.data['results'][0]['feedback'], 'Fix section 2')

        graded_res = self.client.get('/api/v1/assignments/assignments/?tab=graded')
        self.assertEqual(graded_res.status_code, status.HTTP_200_OK)
        self.assertEqual(graded_res.data['count'], 0)

        summary_res = self.client.get('/api/v1/assignments/assignments/tab-summary/')
        self.assertEqual(summary_res.data['pending'], 1)
        self.assertEqual(summary_res.data['graded'], 0)

        # Student re-uploads a revised document
        revised_file = SimpleUploadedFile('revised_solution.pdf', b'%PDF-1.4 revised content', content_type='application/pdf')
        reupload_res = self.client.post(
            f'/api/v1/assignments/assignments/{self.assignment.id}/submit/',
            {'file': revised_file, 'notes': 'Updated section 2 as requested'},
            format='multipart',
        )
        self.assertEqual(reupload_res.status_code, status.HTTP_200_OK)
        self.submission.refresh_from_db()
        self.assertEqual(self.submission.status, 'submitted')
        self.assertIsNone(self.submission.marks_obtained)
        self.assertEqual(self.submission.feedback, '')
        self.assertEqual(len(self.submission.files), 1)
        self.assertEqual(self.submission.files[0]['file_name'], 'revised_solution.pdf')

        submitted_res = self.client.get('/api/v1/assignments/assignments/?tab=submitted')
        self.assertEqual(submitted_res.status_code, status.HTTP_200_OK)
        self.assertEqual(submitted_res.data['count'], 1)
        self.assertEqual(submitted_res.data['results'][0]['submission_status'], 'submitted')
