import os
import re
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from django.core.files.storage import default_storage
from django.db.models import Count, F, Q
from django.utils import timezone
from ..models import Assignment, AssignmentSubmission
from ..serializers.assignments import AssignmentSerializer, AssignmentSubmissionSerializer
from apps.roles_permissions.roles_permissions__mixins import RoleQuerySetMixin
from apps.roles_permissions.roles_permissions__permissions import IsStaffOrAdminOrAuthenticatedReadOnly, IsStaffOrAdmin, IsStudent, is_admin_user, is_staff_or_admin_user, is_account_manager_user, is_instructor_or_admin_user, user_has_role, STUDENT_ROLE_CODES
from apps.students.models import Enrollment
from apps.staff.models import StaffCourseAssignment
from rest_framework.exceptions import PermissionDenied


_is_staff_or_admin_user = is_staff_or_admin_user


class AssignmentPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        payload = {
            'count': self.page.paginator.count,
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data,
        }
        request = getattr(self, 'request', None)
        params = (getattr(request, 'query_params', None) or getattr(request, 'GET', {})) if request else {}
        if str(params.get('include_stats', '')).lower() in ('1', 'true') and is_account_manager_user(getattr(request, 'user', None)):
            payload['stats'] = {
                'total_count': Assignment.objects.count(),
                'submissions_count': AssignmentSubmission.objects.count(),
                'graded_count': AssignmentSubmission.objects.filter(status='graded').count(),
                'pending_count': AssignmentSubmission.objects.filter(status='submitted').count(),
                'active_staff_count': Assignment.objects.filter(instructor__isnull=False).values('instructor_id').distinct().count(),
            }
        return Response(payload)


class AssignmentViewSet(viewsets.ModelViewSet):
    queryset = Assignment.objects.all().order_by('-created_at', '-id')
    serializer_class = AssignmentSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]
    permission_map = {
        'POST': 'assignments.manage',
        'PUT': 'assignments.manage',
        'PATCH': 'assignments.manage',
        'DELETE': 'assignments.manage',
    }
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    pagination_class = AssignmentPagination

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def create(self, request, *args, **kwargs):
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if 'course_id' in data and 'course' not in data:
            data['course'] = data['course_id']
        if 'total_points' in data and 'total_marks' not in data:
            data['total_marks'] = data['total_points']
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def _validate_staff_course_scope(self, course):
        user = self.request.user
        if is_admin_user(user):
            return
        if not is_staff_or_admin_user(user):
            raise PermissionDenied("Only authorized Staff or Admin users can manage assignments.")
        assigned = bool(
            course
            and (
                course.instructor_id == user.pk
                or StaffCourseAssignment.objects.filter(
                    staff_id=user.pk, course_id=course.pk, status='active'
                ).exists()
            )
        )
        if not assigned:
            raise PermissionDenied("Staff can manage assignments only for courses assigned to them.")

    def perform_create(self, serializer):
        course = serializer.validated_data.get('course')
        self._validate_staff_course_scope(course)
        if is_admin_user(self.request.user):
            instructor_id = self.request.data.get('instructor_id') or self.request.data.get('instructor')
            if instructor_id:
                from django.contrib.auth import get_user_model
                User = get_user_model()
                instructor = User.objects.filter(pk=instructor_id, is_active=True).first()
                if not instructor:
                    raise PermissionDenied("The selected instructor is unavailable.")
                serializer.save(instructor=instructor)
                return
        serializer.save(instructor=self.request.user)

    def perform_update(self, serializer):
        course = serializer.validated_data.get('course', serializer.instance.course)
        self._validate_staff_course_scope(course)
        if is_admin_user(self.request.user):
            instructor_id = self.request.data.get('instructor_id') or self.request.data.get('instructor')
            if instructor_id:
                from django.contrib.auth import get_user_model
                User = get_user_model()
                instructor = User.objects.filter(pk=instructor_id, is_active=True).first()
                if not instructor:
                    raise PermissionDenied("The selected instructor is unavailable.")
                serializer.save(instructor=instructor)
                return
        serializer.save(instructor=self.request.user)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if 'course_id' in data and 'course' not in data:
            data['course'] = data['course_id']
        if 'total_points' in data and 'total_marks' not in data:
            data['total_marks'] = data['total_points']
        serializer = self.get_serializer(instance, data=data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(serializer.data)

    def get_queryset(self):
        user = self.request.user
        qs = Assignment.objects.all().select_related('course', 'instructor').prefetch_related('submissions')

        if is_admin_user(user):
            pass
        elif is_staff_or_admin_user(user):
            assigned_course_ids = StaffCourseAssignment.objects.filter(
                staff_id=user.pk, status='active'
            ).values_list('course_id', flat=True)
            qs = qs.filter(
                Q(instructor_id=user.pk) | Q(course_id__in=assigned_course_ids)
            ).distinct()
        else:
            enrolled_course_ids = Enrollment.objects.filter(
                student=user, status__in=['active', 'completed']
            ).values_list('course_id', flat=True)
            qs = qs.filter(status='published', course_id__in=enrolled_course_ids)

        # Status filter for admin/staff
        status_param = self.request.query_params.get('status')
        if status_param and status_param != 'all':
            qs = qs.filter(status=status_param)

        # Instructor/staff filter
        instructor_param = self.request.query_params.get('instructor') or self.request.query_params.get('instructor_id')
        if instructor_param and str(instructor_param) != 'all':
            qs = qs.filter(instructor_id=instructor_param)

        # Active tab filtering (?tab=all | ?tab=pending | ?tab=submitted | ?tab=graded)
        tab = self.request.query_params.get('tab', 'all').lower()
        is_staff_view = is_staff_or_admin_user(user)

        if user and user.is_authenticated and not is_staff_view:
            if tab == 'pending':
                # No submission yet OR resubmission requested by evaluator
                submitted_or_graded_ids = AssignmentSubmission.objects.filter(
                    student=user
                ).exclude(status='resubmit').values_list('assignment_id', flat=True)
                qs = qs.exclude(id__in=submitted_or_graded_ids)
            elif tab == 'submitted':
                # Submitted and currently awaiting review
                submitted_ids = AssignmentSubmission.objects.filter(
                    student=user,
                    marks_obtained__isnull=True
                ).exclude(status__in=['graded', 'resubmit']).values_list('assignment_id', flat=True)
                qs = qs.filter(id__in=submitted_ids)
            elif tab == 'graded':
                # Graded and accepted by instructor (exclude resubmit)
                graded_ids = AssignmentSubmission.objects.filter(
                    student=user
                ).filter(
                    Q(status='graded') | (Q(marks_obtained__isnull=False) & ~Q(status='resubmit'))
                ).values_list('assignment_id', flat=True)
                qs = qs.filter(id__in=graded_ids)
        elif not is_staff_view and tab in ['submitted', 'graded']:
            return Assignment.objects.none()

        # Course filtering (?course=1 or ?course_id=1)
        course_id = self.request.query_params.get('course') or self.request.query_params.get('course_id')
        if course_id and str(course_id) != 'all':
            qs = qs.filter(course_id=course_id)

        # Search filtering (?search=capstone)
        search = (self.request.query_params.get('search') or '').strip()
        if search:
            qs = qs.filter(
                Q(title__icontains=search) |
                Q(description__icontains=search) |
                Q(course__title__icontains=search) |
                Q(instructor__first_name__icontains=search) |
                Q(instructor__last_name__icontains=search) |
                Q(instructor__email__icontains=search)
            )

        sort_by = (self.request.query_params.get('sort_by') or 'latest').strip()
        if sort_by == 'due_date':
            return qs.order_by(F('due_date').asc(nulls_last=True), '-id')
        if sort_by == 'submissions':
            return qs.annotate(sub_cnt=Count('submissions')).order_by('-sub_cnt', '-id')
        if sort_by == 'points':
            return qs.order_by('-total_marks', '-id')

        return qs.order_by('-id')

    @action(detail=False, methods=['get'], url_path='tab-summary', permission_classes=[permissions.IsAuthenticated])
    def tab_summary(self, request):
        """
        Returns count metrics for all assignment tabs (all, pending, submitted, graded).
        GET /api/v1/assignments/assignments/tab-summary/
        """
        user = request.user
        if is_staff_or_admin_user(user):
            base_qs = Assignment.objects.all()
        else:
            enrolled_course_ids = Enrollment.objects.filter(
                student=user, status__in=['active', 'completed']
            ).values_list('course_id', flat=True)
            base_qs = Assignment.objects.filter(
                status='published', course_id__in=enrolled_course_ids
            )
        all_count = base_qs.count()

        graded_count = AssignmentSubmission.objects.filter(
            student=user
        ).filter(
            Q(status='graded') | (Q(marks_obtained__isnull=False) & ~Q(status='resubmit'))
        ).values('assignment_id').distinct().count()

        submitted_count = AssignmentSubmission.objects.filter(
            student=user,
            marks_obtained__isnull=True
        ).exclude(status__in=['graded', 'resubmit']).values('assignment_id').distinct().count()

        pending_count = max(0, all_count - graded_count - submitted_count)

        return Response({
            'all': all_count,
            'pending': pending_count,
            'submitted': submitted_count,
            'graded': graded_count
        })

    @action(detail=False, methods=['get'], url_path='tab_summary', permission_classes=[permissions.AllowAny])
    def tab_summary_alias(self, request):
        return self.tab_summary(request)

    @action(
        detail=True, 
        methods=['post'], 
        url_path='submit', 
        permission_classes=[permissions.IsAuthenticated],
        parser_classes=[MultiPartParser, FormParser, JSONParser]
    )
    def submit_assignment(self, request, pk=None):
        """
        Submit or update an assignment response.
        Supports uploading documents (Word .doc/.docx, PDF .pdf, Excel .xls/.xlsx, etc.)
        as well as repository URLs and submission text notes.
        POST /api/v1/assignments/assignments/{id}/submit/
        """
        assignment = self.get_object()
        user = request.user
        if not is_account_manager_user(user) and not is_instructor_or_admin_user(user):
            enrolled = Enrollment.objects.filter(
                student=user,
                course=assignment.course,
                status__in=['active', 'completed'],
            ).exists()
            if not enrolled:
                return Response({'error': 'An active course enrollment is required to submit this assignment.'}, status=status.HTTP_403_FORBIDDEN)
        if assignment.due_date and timezone.now() > assignment.due_date:
            return Response({'error': 'The assignment submission deadline has passed.'}, status=status.HTTP_400_BAD_REQUEST)
        if not user or not user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)

        repo_url = request.data.get('repo_url') or request.data.get('submitted_file') or ''
        if isinstance(repo_url, str):
            repo_url = repo_url.strip()
        else:
            repo_url = ''

        notes = request.data.get('notes') or request.data.get('submission_text') or ''
        if isinstance(notes, str):
            notes = notes.strip()

        # Handle uploaded document files (Word .doc/.docx, PDF, Excel .xls/.xlsx, etc.)
        primary_uploaded_url = None
        primary_file_obj = (
            request.FILES.get('file') or 
            request.FILES.get('document') or 
            request.FILES.get('attachment') or 
            request.FILES.get('submitted_file')
        )

        # Reject oversized uploads before creating records or writing any file.
        for field_name in request.FILES:
            if any(file_obj.size > 20 * 1024 * 1024 for file_obj in request.FILES.getlist(field_name)):
                return Response({'error': 'Each uploaded file must be 20 MB or smaller.'}, status=status.HTTP_400_BAD_REQUEST)

        # Get existing submission or create new
        submission, created = AssignmentSubmission.objects.get_or_create(
            assignment=assignment,
            student=user,
            defaults={
                'submitted_file': repo_url or '',
                'submission_text': notes or '',
                'status': 'submitted',
            }
        )

        # If files were uploaded, replace old attachments when re-uploading and save new ones
        if request.FILES:
            saved_file_records = []
            for idx, (field_name, _file_item) in enumerate(request.FILES.items()):
                for file_obj in request.FILES.getlist(field_name):
                    clean_name = re.sub(r'[^a-zA-Z0-9_.-]', '_', file_obj.name)
                    storage_path = f"assignments/submissions/{user.id}_{int(timezone.now().timestamp())}_{clean_name}"
                    saved_path = default_storage.save(storage_path, file_obj)
                    media_url = default_storage.url(saved_path)
                    if not media_url.startswith('http') and not media_url.startswith('/'):
                        media_url = '/' + media_url

                    if not primary_uploaded_url:
                        primary_uploaded_url = media_url

                    saved_file_records.append({
                        'id': len(saved_file_records) + 1,
                        'file_name': file_obj.name,
                        'file_url': media_url,
                        'file_size': file_obj.size,
                        'uploaded_at': timezone.now().isoformat(),
                    })
            submission.files = saved_file_records

        # Determine what to store in submitted_file field:
        # Prioritize newly uploaded document URL if provided; otherwise repo_url
        effective_file = primary_uploaded_url or repo_url or submission.submitted_file or ''
        was_resubmit = submission.status == 'resubmit'

        submission.submitted_file = effective_file
        if notes or not submission.submission_text:
            submission.submission_text = notes
        submission.status = 'submitted'
        submission.submitted_at = timezone.now()
        if was_resubmit:
            submission.marks_obtained = None
            submission.graded_by = None
            submission.graded_at = None
            submission.feedback = ''
        submission.save()

        serializer = self.get_serializer(assignment)
        return Response({
            'message': 'Assignment and document submitted successfully',
            'assignment': serializer.data,
            'submitted_file': submission.submitted_file
        }, status=status.HTTP_200_OK)


class AssignmentSubmissionViewSet(viewsets.ModelViewSet):
    queryset = AssignmentSubmission.objects.all().order_by('-submitted_at')
    serializer_class = AssignmentSubmissionSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.action == 'create':
            return [IsStudent()]
        if self.action in ['update', 'partial_update']:
            return [IsStaffOrAdmin()]
        if self.action == 'destroy':
            from apps.roles_permissions.roles_permissions__permissions import IsAdmin
            return [IsAdmin()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return AssignmentSubmission.objects.none()

        base_qs = AssignmentSubmission.objects.select_related(
            'assignment', 'student', 'graded_by', 'assignment__course'
        )
        if is_admin_user(user):
            qs = base_qs
        elif is_staff_or_admin_user(user):
            assigned_course_ids = StaffCourseAssignment.objects.filter(
                staff_id=user.pk, status='active'
            ).values_list('course_id', flat=True)
            qs = base_qs.filter(
                Q(assignment__instructor_id=user.pk)
                | Q(assignment__course_id__in=assigned_course_ids)
            ).distinct()
        else:
            qs = base_qs.filter(student=user)

        assignment_id = self.request.query_params.get('assignment') or self.request.query_params.get('assignment_id')
        if assignment_id:
            qs = qs.filter(assignment_id=assignment_id)

        student_id = self.request.query_params.get('student') or self.request.query_params.get('student_id')
        if student_id:
            qs = qs.filter(student_id=student_id)

        return qs

    def perform_create(self, serializer):
        user = self.request.user
        assignment = serializer.validated_data.get('assignment')
        if not assignment:
            raise PermissionDenied('An assignment is required.')
        if not user_has_role(user, STUDENT_ROLE_CODES):
            raise PermissionDenied('Only Student accounts can submit learner assignments.')
        if not is_account_manager_user(user):
            enrolled = Enrollment.objects.filter(
                student=user,
                course=assignment.course,
                status__in=['active', 'completed'],
            ).exists()
            if not enrolled:
                raise PermissionDenied('An active course enrollment is required to submit this assignment.')
        if assignment.due_date and timezone.now() > assignment.due_date:
            raise PermissionDenied('The assignment submission deadline has passed.')
        serializer.save(
            student=user,
            status='submitted',
            marks_obtained=None,
            feedback='',
            graded_by=None,
            graded_at=None,
        )

    def perform_update(self, serializer):
        req_status = self.request.data.get('status')
        if 'marks_obtained' in self.request.data or req_status in ('graded', 'resubmit'):
            save_kwargs = {
                'graded_by': self.request.user,
                'graded_at': timezone.now(),
                'status': 'resubmit' if req_status == 'resubmit' else 'graded',
            }
            submission = serializer.save(**save_kwargs)
            try:
                from apps.students.notifications__services import send_notification
                total_marks = getattr(submission.assignment, 'total_marks', 100) or 100
                if submission.status == 'resubmit':
                    title = f"Resubmission Requested: {submission.assignment.title}"
                    msg = f"Your instructor requested updates on '{submission.assignment.title}'. Feedback: {submission.feedback or 'Please review and resubmit.'}"
                else:
                    title = f"Assignment Graded: {submission.assignment.title}"
                    msg = f"You scored {submission.marks_obtained}/{total_marks} on '{submission.assignment.title}'."
                    if submission.feedback:
                        msg += f" Feedback: {submission.feedback}"
                send_notification(
                    submission.student,
                    title=title,
                    message=msg,
                    notification_type='assignment',
                    reference_type='assignment',
                    reference_id=submission.assignment_id,
                )
            except Exception:
                pass
        else:
            serializer.save()


__all__ = [
    'AssignmentViewSet',
    'AssignmentSubmissionViewSet',
]
