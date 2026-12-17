from rest_framework import status
from rest_framework.test import APITestCase


class QuizSampleTemplateTests(APITestCase):
    def test_sample_template_supports_format_and_file_format_params(self):
        res_docx_format = self.client.get('/api/v1/quizzes/quizzes/sample-template/?format=docx')
        self.assertEqual(res_docx_format.status_code, status.HTTP_200_OK)
        self.assertEqual(
            res_docx_format['Content-Type'],
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        )
        self.assertIn('assessment_question_template.docx', res_docx_format['Content-Disposition'])
        self.assertGreater(len(res_docx_format.content), 0)

        res_docx_file_format = self.client.get('/api/v1/quizzes/quizzes/sample-template/?file_format=docx')
        self.assertEqual(res_docx_file_format.status_code, status.HTTP_200_OK)
        self.assertIn('assessment_question_template.docx', res_docx_file_format['Content-Disposition'])

        res_txt = self.client.get('/api/v1/quizzes/quizzes/sample-template/?format=txt')
        self.assertEqual(res_txt.status_code, status.HTTP_200_OK)
        self.assertEqual(res_txt['Content-Type'], 'text/plain')
        self.assertIn('assessment_question_template.txt', res_txt['Content-Disposition'])

    def test_consolidated_quiz_stores_questions_and_attempts_in_single_table(self):
        from django.contrib.auth import get_user_model
        from apps.instructors.modules.courses.models import Course
        from apps.instructors.modules.quizzes.models import Quiz
        from apps.students.modules.enrollments.models import Enrollment

        User = get_user_model()
        admin = User.objects.create_superuser(
            email='quiz_admin@example.com',
            username='quiz_admin',
            password='Password123!',
        )
        student = User.objects.create_user(
            email='quiz_student@example.com',
            username='quiz_student',
            password='Password123!',
        )
        course = Course.objects.create(title='Quiz Single Table Course', instructor=admin, status='published', approval_status='approved')
        quiz = Quiz.objects.create(course=course, title='Module Quiz', pass_percentage=50)
        Enrollment.objects.create(student=student, course=course)

        self.client.force_authenticate(user=admin)
        save_res = self.client.post(
            f'/api/v1/quizzes/quizzes/{quiz.id}/batch-save-questions/',
            {
                'replace_existing': True,
                'questions': [
                    {
                        'question_text': 'What is 2 + 2?',
                        'question_type': 'mcq',
                        'marks': 10,
                        'options': [
                            {'option_text': '3', 'is_correct': False},
                            {'option_text': '4', 'is_correct': True},
                        ],
                    }
                ],
            },
            format='json',
        )
        self.assertEqual(save_res.status_code, status.HTTP_200_OK)
        quiz.refresh_from_db()
        self.assertEqual(len(quiz.questions), 1)
        q = quiz.questions[0]
        correct_opt = next(o for o in q['options'] if o['is_correct'])

        self.client.force_authenticate(user=student)
        detail_res = self.client.get(f'/api/v1/quizzes/quizzes/{quiz.id}/')
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        returned_option = detail_res.data['questions'][0]['options'][0]
        self.assertNotIn('is_correct', returned_option)
        submit_res = self.client.post(
            f'/api/v1/quizzes/quizzes/{quiz.id}/submit/',
            {'answers': {str(q['id']): correct_opt['id']}},
            format='json',
        )
        self.assertEqual(submit_res.status_code, status.HTTP_200_OK)
        self.assertTrue(submit_res.data['passed'])
        self.assertEqual(submit_res.data['score'], 10.0)
        quiz.refresh_from_db()
        self.assertEqual(len(quiz.attempts), 1)
        self.assertEqual(quiz.attempts[0]['student_id'], student.id)


    def test_anonymous_user_cannot_submit_quiz_for_another_account(self):
        from django.contrib.auth import get_user_model
        from apps.instructors.modules.courses.models import Course
        from apps.instructors.modules.quizzes.models import Quiz

        User = get_user_model()
        instructor = User.objects.create_superuser(
            email='quiz_security_admin@example.com',
            username='quiz_security_admin',
            password='Password123!',
        )
        course = Course.objects.create(
            title='Quiz Security Course',
            instructor=instructor,
            status='published',
            approval_status='approved',
        )
        quiz = Quiz.objects.create(course=course, title='Private Assessment')
        response = self.client.post(
            f'/api/v1/quizzes/quizzes/{quiz.id}/submit/',
            {'student_id': instructor.id, 'answers': {}},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        quiz.refresh_from_db()
        self.assertEqual(quiz.attempts, [])
