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
