from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db.models import Q
from django.utils import timezone
from .models import Assignment, AssignmentSubmission, AssignmentSubmissionFile
from .serializers import (
    AssignmentSerializer, 
    AssignmentSubmissionSerializer, 
    AssignmentSubmissionFileSerializer
)


class AssignmentViewSet(viewsets.ModelViewSet):
    queryset = Assignment.objects.all().order_by('-created_at')
    serializer_class = AssignmentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def perform_create(self, serializer):
        serializer.save(instructor=self.request.user)

    def get_queryset(self):
        user = self.request.user
        qs = Assignment.objects.filter(status='published').select_related('course', 'instructor')

        # Active tab filtering (?tab=all | ?tab=pending | ?tab=submitted | ?tab=graded)
        tab = self.request.query_params.get('tab', 'all').lower()

        if user and user.is_authenticated:
            if tab == 'pending':
                # No submission yet from this user
                submitted_ids = AssignmentSubmission.objects.filter(
                    student=user
                ).values_list('assignment_id', flat=True)
                qs = qs.exclude(id__in=submitted_ids)
            elif tab == 'submitted':
                # Submitted but not graded yet
                submitted_ids = AssignmentSubmission.objects.filter(
                    student=user, 
                    marks_obtained__isnull=True
                ).exclude(status='graded').values_list('assignment_id', flat=True)
                qs = qs.filter(id__in=submitted_ids)
            elif tab == 'graded':
                # Graded by instructor
                graded_ids = AssignmentSubmission.objects.filter(
                    student=user
                ).filter(
                    Q(status='graded') | Q(marks_obtained__isnull=False)
                ).values_list('assignment_id', flat=True)
                qs = qs.filter(id__in=graded_ids)
        elif tab in ['submitted', 'graded']:
            # Unauthenticated user has no submitted or graded assignments
            return Assignment.objects.none()

        # Course filtering (?course=1 or ?course_id=1)
        course_id = self.request.query_params.get('course') or self.request.query_params.get('course_id')
        if course_id:
            qs = qs.filter(course_id=course_id)

        # Search filtering (?search=capstone)
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                Q(title__icontains=search) |
                Q(description__icontains=search) |
                Q(course__title__icontains=search)
            )

        return qs.order_by('due_date', '-created_at')

    @action(detail=False, methods=['get'], url_path='tab-summary', permission_classes=[permissions.AllowAny])
    def tab_summary(self, request):
        """
        Returns count metrics for all assignment tabs (all, pending, submitted, graded).
        GET /api/v1/assignments/assignments/tab-summary/
        """
        user = request.user
        base_qs = Assignment.objects.filter(status='published')
        all_count = base_qs.count()

        if not user or not user.is_authenticated:
            return Response({'all': all_count, 'pending': all_count, 'submitted': 0, 'graded': 0})

        graded_count = AssignmentSubmission.objects.filter(
            student=user
        ).filter(
            Q(status='graded') | Q(marks_obtained__isnull=False)
        ).values('assignment_id').distinct().count()

        submitted_count = AssignmentSubmission.objects.filter(
            student=user,
            marks_obtained__isnull=True
        ).exclude(status='graded').values('assignment_id').distinct().count()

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

    @action(detail=True, methods=['post'], url_path='submit', permission_classes=[permissions.IsAuthenticated])
    def submit_assignment(self, request, pk=None):
        """
        Submit or update an assignment response.
        POST /api/v1/assignments/assignments/{id}/submit/
        """
        assignment = self.get_object()
        user = request.user
        if not user or not user.is_authenticated:
            return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)

        repo_url = request.data.get('repo_url') or request.data.get('submitted_file') or ''
        notes = request.data.get('notes') or request.data.get('submission_text') or ''

        submission, created = AssignmentSubmission.objects.get_or_create(
            assignment=assignment,
            student=user,
            defaults={
                'submitted_file': repo_url,
                'submission_text': notes,
                'status': 'submitted',
            }
        )

        if not created:
            submission.submitted_file = repo_url or submission.submitted_file
            submission.submission_text = notes or submission.submission_text
            submission.status = 'submitted'
            submission.submitted_at = timezone.now()
            submission.save()

        serializer = self.get_serializer(assignment)
        return Response({
            'message': 'Assignment submitted successfully',
            'assignment': serializer.data
        }, status=status.HTTP_200_OK)


class AssignmentSubmissionViewSet(viewsets.ModelViewSet):
    queryset = AssignmentSubmission.objects.all().order_by('-submitted_at')
    serializer_class = AssignmentSubmissionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return AssignmentSubmission.objects.none()

        if user.is_staff or getattr(user, 'role', '') in ['admin', 'staff', 'instructor']:
            return AssignmentSubmission.objects.all().select_related('assignment', 'student', 'graded_by')
        return AssignmentSubmission.objects.filter(student=user).select_related('assignment', 'student', 'graded_by')


class AssignmentSubmissionFileViewSet(viewsets.ModelViewSet):
    queryset = AssignmentSubmissionFile.objects.all()
    serializer_class = AssignmentSubmissionFileSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]


__all__ = [
    'AssignmentViewSet', 
    'AssignmentSubmissionViewSet', 
    'AssignmentSubmissionFileViewSet'
]
