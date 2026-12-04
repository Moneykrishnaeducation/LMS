from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from django.contrib.auth import get_user_model

from .models import Quiz, QuizQuestion, QuizOption, QuizAttempt, QuizAnswer
from .serializers import (
    QuizSerializer, 
    QuizQuestionSerializer, 
    QuizOptionSerializer, 
    QuizAttemptSerializer, 
    QuizAnswerSerializer
)
from .parser import (
    extract_text_from_file, 
    parse_questions_from_text, 
    generate_sample_docx_bytes, 
    generate_sample_text,
    docx
)
from apps.roles_permissions.mixins import RoleQuerySetMixin
from apps.roles_permissions.permissions import IsAdmin, IsAdminOrReadOnly

IsAdminOnly = IsAdmin

User = get_user_model()


class QuizViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Quizzes:
    - Standard CRUD operations: GET/POST/PUT/PATCH/DELETE /api/v1/quizzes/quizzes/
    - Parse Document: POST /api/v1/quizzes/quizzes/parse-document/
    - Upload Document & Save: POST /api/v1/quizzes/quizzes/{id}/upload-questions/
    - Batch Save Questions: POST /api/v1/quizzes/quizzes/{id}/batch-save-questions/
    - Student Assessment Submit: POST /api/v1/quizzes/quizzes/{id}/submit/
    - Sample Word/Text Template: GET /api/v1/quizzes/quizzes/sample-template/
    """
    queryset = Quiz.objects.all().select_related('course').prefetch_related('questions__options').order_by('-created_at')
    serializer_class = QuizSerializer
    permission_classes = [IsAdminOrReadOnly]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_permissions(self):
        if self.action in ['submit_quiz', 'sample_template']:
            return [permissions.AllowAny()]
        if self.action in ['parse_document', 'upload_questions', 'batch_save_questions']:
            return [IsAdminOnly()]
        return [IsAdminOrReadOnly()]

    def perform_content_negotiation(self, request, force=False):
        if self.action == 'sample_template':
            renderer = self.get_renderers()[0]
            return (renderer, renderer.media_type)
        return super().perform_content_negotiation(request, force=force)

    def create(self, request, *args, **kwargs):
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if 'course_id' in data and 'course' not in data:
            data['course'] = data['course_id']
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if 'course_id' in data and 'course' not in data:
            data['course'] = data['course_id']
        serializer = self.get_serializer(instance, data=data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(serializer.data)

    @action(detail=False, methods=['post'], parser_classes=[MultiPartParser, FormParser], url_path='parse-document')
    def parse_document(self, request):
        """
        Parses an uploaded Word (.docx, .doc), PDF (.pdf), or text file
        and returns the extracted questions preview without immediately saving.
        """
        uploaded_file = request.FILES.get('file')
        if not uploaded_file:
            return Response(
                {'error': 'No file uploaded. Please upload a Word (.docx), PDF (.pdf), or text file.'}, 
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            raw_text = extract_text_from_file(uploaded_file)
            questions = parse_questions_from_text(raw_text)
            return Response({
                'filename': uploaded_file.name,
                'raw_text_length': len(raw_text),
                'questions_count': len(questions),
                'questions': questions,
            })
        except Exception as e:
            return Response({'error': f'Failed to process file: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], parser_classes=[MultiPartParser, FormParser, JSONParser], url_path='upload-questions')
    def upload_questions(self, request, pk=None):
        """
        Uploads a Word, PDF, or text file directly to a quiz and saves the questions into the database.
        Optionally takes 'replace_existing' (bool) to clear old questions first.
        """
        quiz = self.get_object()
        uploaded_file = request.FILES.get('file')
        raw_text = request.data.get('raw_text')
        replace_existing = request.data.get('replace_existing') in (True, 'true', 'True', '1', 1)

        if not uploaded_file and not raw_text:
            return Response({'error': 'No file or raw text provided.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            if uploaded_file:
                text_content = extract_text_from_file(uploaded_file)
                source_name = uploaded_file.name
            else:
                text_content = str(raw_text)
                source_name = 'raw_text'

            parsed_questions = parse_questions_from_text(text_content)
            if not parsed_questions:
                return Response(
                    {'error': 'No questions could be parsed from the provided document. Please check the template formatting.'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )

            created_questions = []
            with transaction.atomic():
                if replace_existing:
                    quiz.questions.all().delete()

                current_order = quiz.questions.count()
                for q_data in parsed_questions:
                    current_order += 1
                    question = QuizQuestion.objects.create(
                        quiz=quiz,
                        question_text=q_data.get('question_text', '').strip(),
                        question_type=q_data.get('question_type', 'mcq'),
                        marks=float(q_data.get('marks', 1.0) or 1.0),
                        explanation=q_data.get('explanation', '').strip(),
                        sort_order=current_order
                    )

                    opt_order = 0
                    for opt_data in q_data.get('options', []):
                        opt_order += 1
                        QuizOption.objects.create(
                            question=question,
                            option_text=opt_data.get('option_text', '').strip(),
                            is_correct=bool(opt_data.get('is_correct', False)),
                            sort_order=opt_order
                        )
                    created_questions.append(question)

                # Recompute total marks
                total_marks = sum(q.marks for q in quiz.questions.all())
                quiz.total_marks = total_marks if total_marks > 0 else 100.0
                quiz.save(update_fields=['total_marks'])

            refreshed_quiz = Quiz.objects.prefetch_related('questions__options').get(pk=quiz.pk)
            return Response({
                'success': True,
                'message': f"Successfully imported {len(created_questions)} questions from {source_name}.",
                'quiz': QuizSerializer(refreshed_quiz).data
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            return Response({'error': f"Failed to upload questions: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], parser_classes=[JSONParser], url_path='batch-save-questions')
    def batch_save_questions(self, request, pk=None):
        """
        Saves an array of questions and options directly (e.g. after staff previewed/edited them).
        """
        quiz = self.get_object()
        questions_data = request.data.get('questions', [])
        replace_existing = request.data.get('replace_existing', False)

        if not isinstance(questions_data, list) or len(questions_data) == 0:
            return Response({'error': 'No questions list provided.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                if replace_existing:
                    quiz.questions.all().delete()

                current_order = quiz.questions.count()
                for q_data in questions_data:
                    current_order += 1
                    question = QuizQuestion.objects.create(
                        quiz=quiz,
                        question_text=q_data.get('question_text', '').strip(),
                        question_type=q_data.get('question_type', 'mcq'),
                        marks=float(q_data.get('marks', 1.0) or 1.0),
                        explanation=q_data.get('explanation', '').strip(),
                        sort_order=current_order
                    )

                    opt_order = 0
                    for opt_data in q_data.get('options', []):
                        opt_order += 1
                        QuizOption.objects.create(
                            question=question,
                            option_text=opt_data.get('option_text', '').strip(),
                            is_correct=bool(opt_data.get('is_correct', False)),
                            sort_order=opt_order
                        )

                total_marks = sum(q.marks for q in quiz.questions.all())
                quiz.total_marks = total_marks if total_marks > 0 else 100.0
                quiz.save(update_fields=['total_marks'])

            refreshed = Quiz.objects.prefetch_related('questions__options').get(pk=quiz.pk)
            return Response({
                'success': True,
                'message': f"Saved {len(questions_data)} questions to {quiz.title}.",
                'quiz': QuizSerializer(refreshed).data
            })
        except Exception as e:
            return Response({'error': f"Failed to save questions: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], parser_classes=[JSONParser], url_path='submit')
    def submit_quiz(self, request, pk=None):
        """
        Student submits answers for an assessment quiz.
        Grading, calculation of percentage, pass/fail status, and QuizAttempt & QuizAnswers record creation.
        """
        quiz = self.get_object()
        user = request.user if request.user and request.user.is_authenticated else None

        if not user:
            student_id = request.data.get('student_id')
            if student_id:
                user = User.objects.filter(pk=student_id).first()
            if not user:
                user = User.objects.first()

        answers_map = request.data.get('answers', {})
        questions = quiz.questions.prefetch_related('options').all()

        total_earned = 0.0
        q_sum = sum(float(q.marks) for q in questions)
        total_possible = q_sum if q_sum > 0 else float(quiz.total_marks or 100.0)

        attempt_number = 1
        if user:
            last_attempt = QuizAttempt.objects.filter(quiz=quiz, student=user).order_by('-attempt_number').first()
            if last_attempt:
                attempt_number = last_attempt.attempt_number + 1

        with transaction.atomic():
            attempt = QuizAttempt.objects.create(
                quiz=quiz,
                student=user,
                attempt_number=attempt_number,
                started_at=timezone.now(),
                submitted_at=timezone.now(),
                status='completed'
            )

            for q in questions:
                chosen_opt_id = answers_map.get(str(q.id)) or answers_map.get(q.id)
                chosen_opt = None
                marks_awarded = 0.0

                if chosen_opt_id:
                    chosen_opt = q.options.filter(pk=chosen_opt_id).first()
                    if chosen_opt and chosen_opt.is_correct:
                        marks_awarded = float(q.marks)
                        total_earned += marks_awarded

                QuizAnswer.objects.create(
                    attempt=attempt,
                    question=q,
                    selected_option=chosen_opt,
                    marks_awarded=marks_awarded
                )

            percentage = round((total_earned / total_possible) * 100.0, 2) if total_possible > 0 else 0.0
            passed = percentage >= float(quiz.pass_percentage or 50.0)

            attempt.score = total_earned
            attempt.percentage = percentage
            attempt.passed = passed
            attempt.save(update_fields=['score', 'percentage', 'passed'])

        return Response({
            'success': True,
            'attempt_id': attempt.id,
            'score': total_earned,
            'total_marks': total_possible,
            'percentage': percentage,
            'passed': passed,
            'pass_percentage': float(quiz.pass_percentage),
            'message': 'Assessment passed successfully!' if passed else 'Assessment not passed. You can review the explanations and retry.'
        })

    @action(detail=False, methods=['get'], url_path='sample-template')
    def sample_template(self, request):
        """
        Returns a downloadable question template in Word (.docx) or Text (.txt) format.
        """
        file_format = (
            request.query_params.get('file_format')
            or request.query_params.get('format')
            or 'docx'
        ).lower()
        if file_format == 'docx' and docx is not None:
            data = generate_sample_docx_bytes()
            response = HttpResponse(
                data, 
                content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document'
            )
            response['Content-Disposition'] = 'attachment; filename="assessment_question_template.docx"'
            return response
        else:
            txt = generate_sample_text()
            response = HttpResponse(txt, content_type='text/plain')
            response['Content-Disposition'] = 'attachment; filename="assessment_question_template.txt"'
            return response


class QuizQuestionViewSet(viewsets.ModelViewSet):
    queryset = QuizQuestion.objects.all().prefetch_related('options')
    serializer_class = QuizQuestionSerializer
    permission_classes = [IsAdminOrReadOnly]


class QuizOptionViewSet(viewsets.ModelViewSet):
    queryset = QuizOption.objects.all()
    serializer_class = QuizOptionSerializer
    permission_classes = [IsAdminOrReadOnly]


class QuizAttemptViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = QuizAttempt.objects.all().select_related('quiz', 'student')
    serializer_class = QuizAttemptSerializer
    permission_classes = [permissions.IsAuthenticated]
    user_field = 'student'


class QuizAnswerViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = QuizAnswer.objects.all()
    serializer_class = QuizAnswerSerializer
    permission_classes = [permissions.IsAuthenticated]
    user_field = 'attempt__student'


__all__ = [
    'QuizViewSet',
    'QuizQuestionViewSet',
    'QuizOptionViewSet',
    'QuizAttemptViewSet',
    'QuizAnswerViewSet',
]
