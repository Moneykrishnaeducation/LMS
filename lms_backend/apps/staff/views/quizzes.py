from rest_framework import viewsets, permissions, status
from rest_framework.permissions import BasePermission
from rest_framework.exceptions import PermissionDenied
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from django.contrib.auth import get_user_model

from ..models import Quiz
from ..serializers.quizzes import QuizSerializer
from ..quizzes__parser import extract_text_from_file, parse_questions_from_text, generate_sample_docx_bytes, generate_sample_text, docx
from apps.roles_permissions.roles_permissions__permissions import IsAdmin, IsAdminOrReadOnly, is_staff_or_admin_user, is_account_manager_user, is_instructor_or_admin_user, is_admin_user, user_has_permission
from apps.students.models import Enrollment, Notification
from apps.staff.models import StaffCourseAssignment
from apps.admin_operations.workflow_models import QuizStarRewardRule, StarTransaction

IsAdminOnly = IsAdmin

User = get_user_model()


class QuizStaffAccessPermission(BasePermission):
    message = "You do not have permission to manage or view these quizzes."

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated or not user.is_active:
            return False
        if is_admin_user(user):
            return True
        if is_staff_or_admin_user(user):
            if request.method in permissions.SAFE_METHODS:
                return user_has_permission(user, "quizzes.read") or bool(getattr(user, "is_staff", False))
            return user_has_permission(user, "quizzes.manage")
        return request.method in permissions.SAFE_METHODS





def _next_id(items: list[dict]) -> int:
    max_id = 0
    for item in items:
        try:
            val = int(item.get('id') or 0)
            if val > max_id:
                max_id = val
        except (TypeError, ValueError):
            pass
    return max_id + 1


def _build_question_entries(quiz: Quiz, raw_questions: list[dict], replace_existing: bool) -> tuple[list[dict], int]:
    existing = [] if replace_existing else list(quiz.questions or [])
    next_q_id = _next_id(existing)
    all_existing_opts = [opt for q in existing for opt in (q.get('options') or [])]
    next_opt_id = _next_id(all_existing_opts)
    order = len(existing)
    added_count = 0

    for q_data in raw_questions:
        order += 1
        q_id = next_q_id
        next_q_id += 1
        opts = []
        opt_order = 0
        for opt_data in q_data.get('options', []):
            opt_order += 1
            opts.append({
                'id': next_opt_id,
                'question': q_id,
                'option_text': (opt_data.get('option_text') or '').strip(),
                'is_correct': bool(opt_data.get('is_correct', False)),
                'sort_order': opt_order,
            })
            next_opt_id += 1

        existing.append({
            'id': q_id,
            'quiz': quiz.id,
            'question_text': (q_data.get('question_text') or '').strip(),
            'question_type': q_data.get('question_type', 'mcq'),
            'marks': float(q_data.get('marks', 1.0) or 1.0),
            'explanation': (q_data.get('explanation') or '').strip(),
            'sort_order': order,
            'options': opts,
        })
        added_count += 1

    return existing, added_count


class QuizViewSet(viewsets.ModelViewSet):
    """
    ViewSet for consolidated Quizzes (stores questions, options, attempts, and answers in quizzes table):
    - Standard CRUD operations: GET/POST/PUT/PATCH/DELETE /api/v1/quizzes/quizzes/
    - Parse Document: POST /api/v1/quizzes/quizzes/parse-document/
    - Upload Document & Save: POST /api/v1/quizzes/quizzes/{id}/upload-questions/
    - Batch Save Questions: POST /api/v1/quizzes/quizzes/{id}/batch-save-questions/
    - Student Assessment Submit: POST /api/v1/quizzes/quizzes/{id}/submit/
    - Sample Word/Text Template: GET /api/v1/quizzes/quizzes/sample-template/
    """
    queryset = Quiz.objects.all().select_related('course').order_by('-created_at')
    serializer_class = QuizSerializer
    permission_classes = [IsAdminOrReadOnly]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_permissions(self):
        if self.action == 'sample_template':
            return [permissions.AllowAny()]
        if self.action == 'submit_quiz':
            return [permissions.IsAuthenticated()]
        return [QuizStaffAccessPermission()]

    def get_queryset(self):
        qs = Quiz.objects.all().select_related('course').order_by('-created_at')
        user = self.request.user
        if is_admin_user(user):
            return qs
        if is_staff_or_admin_user(user):
            assigned_course_ids = StaffCourseAssignment.objects.filter(
                staff_id=user.pk, status='active'
            ).values_list('course_id', flat=True)
            return qs.filter(
                Q(course__instructor=user) | Q(course_id__in=assigned_course_ids)
            ).distinct()
        return qs.filter(status='published', course__approval_status='approved')

    def _validate_staff_course_scope(self, course):
        user = self.request.user
        if is_admin_user(user):
            return
        assigned = course.instructor_id == user.pk or StaffCourseAssignment.objects.filter(
            staff_id=user.pk, course_id=course.pk, status='active'
        ).exists()
        if not assigned:
            raise PermissionDenied("Staff can manage quizzes only for courses assigned to them.")

    def perform_create(self, serializer):
        course = serializer.validated_data.get('course')
        self._validate_staff_course_scope(course)
        serializer.save()

    def perform_update(self, serializer):
        course = serializer.validated_data.get('course', serializer.instance.course)
        self._validate_staff_course_scope(course)
        serializer.save()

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
        uploaded_file = request.FILES.get('file')
        if not uploaded_file:
            return Response(
                {'error': 'No file uploaded. Please upload a Word (.docx), PDF (.pdf), or text file.'},
                status=status.HTTP_400_BAD_REQUEST,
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
                    status=status.HTTP_400_BAD_REQUEST,
                )

            with transaction.atomic():
                questions_list, added_count = _build_question_entries(quiz, parsed_questions, replace_existing)
                total_marks = sum(float(q.get('marks') or 0) for q in questions_list)
                quiz.questions = questions_list
                quiz.total_marks = total_marks if total_marks > 0 else 100.0
                quiz.save(update_fields=['questions', 'total_marks'])

            return Response({
                'success': True,
                'message': f"Successfully imported {added_count} questions from {source_name}.",
                'quiz': QuizSerializer(quiz).data,
            }, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response({'error': f"Failed to upload questions: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], parser_classes=[JSONParser], url_path='batch-save-questions')
    def batch_save_questions(self, request, pk=None):
        quiz = self.get_object()
        questions_data = request.data.get('questions', [])
        replace_existing = request.data.get('replace_existing', False)

        if not isinstance(questions_data, list) or len(questions_data) == 0:
            return Response({'error': 'No questions list provided.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                questions_list, added_count = _build_question_entries(quiz, questions_data, replace_existing)
                total_marks = sum(float(q.get('marks') or 0) for q in questions_list)
                quiz.questions = questions_list
                quiz.total_marks = total_marks if total_marks > 0 else 100.0
                quiz.save(update_fields=['questions', 'total_marks'])

            return Response({
                'success': True,
                'message': f"Saved {added_count} questions to {quiz.title}.",
                'quiz': QuizSerializer(quiz).data,
            })
        except Exception as e:
            return Response({'error': f"Failed to save questions: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'], parser_classes=[JSONParser], url_path='submit')
    def submit_quiz(self, request, pk=None):
        quiz = self.get_object()
        user = request.user
        if not is_staff_or_admin_user(user):
            if quiz.status != 'published':
                return Response({'error': 'This quiz is not available.'}, status=status.HTTP_404_NOT_FOUND)
            enrolled = Enrollment.objects.filter(
                student=user,
                course=quiz.course,
                status__in=['active', 'completed'],
            ).exists()
            if not enrolled:
                return Response({'error': 'An active course enrollment is required to submit this quiz.'}, status=status.HTTP_403_FORBIDDEN)

        answers_map = request.data.get('answers', {})
        questions = list(quiz.questions or [])

        total_earned = 0.0
        q_sum = sum(float(q.get('marks') or 0) for q in questions)
        total_possible = q_sum if q_sum > 0 else float(quiz.total_marks or 100.0)

        attempts = list(quiz.attempts or [])
        user_attempts = [a for a in attempts if str(a.get('student_id')) == str(user.id)]
        attempt_number = max((int(a.get('attempt_number') or 0) for a in user_attempts), default=0) + 1
        attempts_allowed = int(quiz.attempts_allowed or 0)
        if attempts_allowed > 0 and len(user_attempts) >= attempts_allowed:
            return Response({'error': 'You have used all allowed attempts for this quiz.'}, status=status.HTTP_400_BAD_REQUEST)

        now_iso = timezone.now().isoformat()
        answer_entries = []
        for q in questions:
            q_id = q.get('id')
            chosen_opt_id = answers_map.get(str(q_id)) or answers_map.get(q_id)
            chosen_opt = None
            marks_awarded = 0.0
            is_correct = False

            if chosen_opt_id is not None:
                for opt in (q.get('options') or []):
                    if str(opt.get('id')) == str(chosen_opt_id):
                        chosen_opt = opt
                        break
                if chosen_opt and chosen_opt.get('is_correct'):
                    marks_awarded = float(q.get('marks') or 0)
                    total_earned += marks_awarded
                    is_correct = True

            answer_entries.append({
                'question_id': q_id,
                'selected_option_id': chosen_opt.get('id') if chosen_opt else None,
                'marks_awarded': marks_awarded,
                'is_correct': is_correct if chosen_opt else None,
            })

        percentage = round((total_earned / total_possible) * 100.0, 2) if total_possible > 0 else 0.0
        passed = percentage >= float(quiz.pass_percentage or 50.0)
        attempt_id = _next_id(attempts)

        attempts.append({
            'id': attempt_id,
            'student_id': user.id,
            'attempt_number': attempt_number,
            'started_at': now_iso,
            'submitted_at': now_iso,
            'score': total_earned,
            'percentage': percentage,
            'passed': passed,
            'status': 'completed',
            'answers': answer_entries,
        })
        quiz.attempts = attempts
        quiz.save(update_fields=['attempts'])

        stars_awarded = 0
        if not is_staff_or_admin_user(user):
            reward_rule = QuizStarRewardRule.objects.filter(quiz_id=quiz.pk, is_active=True).first()
            if reward_rule and passed and percentage >= float(reward_rule.minimum_percentage):
                reward_key = (
                    f"quiz-{quiz.pk}-student-{user.pk}"
                    if reward_rule.award_once_per_student
                    else f"quiz-{quiz.pk}-attempt-{attempt_id}"
                )
                try:
                    with transaction.atomic():
                        reward = StarTransaction.objects.create(
                            student_user_id=user.pk,
                            points_delta=reward_rule.stars_awarded,
                            transaction_type="earned",
                            source="quiz",
                            source_reference=str(quiz.pk if reward_rule.award_once_per_student else attempt_id),
                            idempotency_key=reward_key,
                            description=f"Passed quiz: {quiz.title}",
                        )
                        Notification.objects.create(
                            user=user,
                            title="Quiz stars earned!",
                            message=f"You earned {reward.points_delta} stars for passing {quiz.title}.",
                            notification_type="rewards",
                            reference_type="quiz",
                            reference_id=quiz.pk,
                        )
                    stars_awarded = reward_rule.stars_awarded
                except IntegrityError:
                    # A prior successful attempt already earned this one-time reward.
                    stars_awarded = 0

        return Response({
            'success': True,
            'attempt_id': attempt_id,
            'score': total_earned,
            'total_marks': total_possible,
            'percentage': percentage,
            'passed': passed,
            'stars_awarded': stars_awarded,
            'pass_percentage': float(quiz.pass_percentage),
            'message': 'Assessment passed successfully!' if passed else 'Assessment not passed. You can review the explanations and retry.',
        })

    @action(detail=False, methods=['get'], url_path='sample-template')
    def sample_template(self, request):
        file_format = (
            request.query_params.get('file_format')
            or request.query_params.get('format')
            or 'docx'
        ).lower()
        if file_format == 'docx' and docx is not None:
            data = generate_sample_docx_bytes()
            response = HttpResponse(
                data,
                content_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            )
            response['Content-Disposition'] = 'attachment; filename="assessment_question_template.docx"'
            return response
        txt = generate_sample_text()
        response = HttpResponse(txt, content_type='text/plain')
        response['Content-Disposition'] = 'attachment; filename="assessment_question_template.txt"'
        return response


__all__ = ['QuizViewSet']
