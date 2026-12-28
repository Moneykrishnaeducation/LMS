from django.utils import timezone
from django.db.models import Q
from rest_framework import generics, permissions, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from admin.models import Assignment, AssignmentGrade, AssignmentSubmission, Course, CourseEnrollment, CourseStaff, Lesson, LiveSession, Quiz, StudentQuery, User
from admin.permissions.roles import IsStaffRole
from admin.views.quiz_questions import QuizQuestionsActionMixin
from ..serializers import StaffAssignmentSerializer, StaffCourseSerializer, StaffGradeSerializer, StaffLessonSerializer, StaffLiveSessionSerializer, StaffQuerySerializer, StaffQuizSerializer, StaffStudentSerializer, StaffSubmissionSerializer

def assigned_course_ids(user):
    return CourseStaff.objects.filter(staff=user).values_list("course_id", flat=True)

class StaffBaseViewSet(viewsets.ModelViewSet):
    permission_classes = (permissions.IsAuthenticated, IsStaffRole)

class StaffCourseViewSet(StaffBaseViewSet):
    serializer_class = StaffCourseSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        return Course.objects.filter(id__in=assigned_course_ids(self.request.user)).distinct().order_by("-id")

class StaffLessonViewSet(StaffBaseViewSet):
    serializer_class = StaffLessonSerializer
    def get_queryset(self):
        return Lesson.objects.filter(section__course_id__in=assigned_course_ids(self.request.user)).order_by("section_id", "position", "id")
    def perform_create(self, serializer):
        if not CourseStaff.objects.filter(staff=self.request.user, course=serializer.validated_data["section"].course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        serializer.save()
    def perform_update(self, serializer):
        section = serializer.validated_data.get("section", serializer.instance.section)
        if not CourseStaff.objects.filter(staff=self.request.user, course=section.course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        serializer.save()

class StaffQuizViewSet(QuizQuestionsActionMixin, StaffBaseViewSet):
    serializer_class = StaffQuizSerializer
    def get_queryset(self):
        return Quiz.objects.filter(course_id__in=assigned_course_ids(self.request.user)).order_by("-id")
    def perform_create(self, serializer):
        course = serializer.validated_data["course"]
        if not CourseStaff.objects.filter(staff=self.request.user, course=course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        serializer.save(created_by=self.request.user)
    def perform_update(self, serializer):
        course = serializer.validated_data.get("course", serializer.instance.course)
        if not CourseStaff.objects.filter(staff=self.request.user, course=course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        serializer.save()

class StaffAssignmentViewSet(StaffBaseViewSet):
    serializer_class = StaffAssignmentSerializer
    def get_queryset(self):
        return Assignment.objects.filter(course_id__in=assigned_course_ids(self.request.user)).order_by("-id")
    def perform_create(self, serializer):
        course = serializer.validated_data["course"]
        if not CourseStaff.objects.filter(staff=self.request.user, course=course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        serializer.save(assigned_by=self.request.user)
    def perform_update(self, serializer):
        course = serializer.validated_data.get("course", serializer.instance.course)
        if not CourseStaff.objects.filter(staff=self.request.user, course=course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        serializer.save()

class StaffSubmissionViewSet(StaffBaseViewSet):
    serializer_class = StaffSubmissionSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        return AssignmentSubmission.objects.filter(assignment__course_id__in=assigned_course_ids(self.request.user)).select_related("student", "assignment").order_by("-id")

class StaffGradeViewSet(StaffBaseViewSet):
    serializer_class = StaffGradeSerializer
    def get_queryset(self):
        return AssignmentGrade.objects.filter(submission__assignment__course_id__in=assigned_course_ids(self.request.user)).order_by("-id")
    def perform_create(self, serializer):
        submission = serializer.validated_data["submission"]
        if not CourseStaff.objects.filter(staff=self.request.user, course=submission.assignment.course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        serializer.save(graded_by=self.request.user)
    def perform_update(self, serializer):
        submission = serializer.validated_data.get("submission", serializer.instance.submission)
        if not CourseStaff.objects.filter(staff=self.request.user, course=submission.assignment.course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        serializer.save(graded_by=self.request.user)

class StaffStudentList(generics.ListAPIView):
    serializer_class = StaffStudentSerializer
    permission_classes = (permissions.IsAuthenticated, IsStaffRole)
    def get_queryset(self):
        ids = CourseEnrollment.objects.filter(course_id__in=assigned_course_ids(self.request.user), status=CourseEnrollment.Status.ACTIVE).values_list("student_id", flat=True)
        return User.objects.filter(id__in=ids, role=User.Role.STUDENT).distinct().order_by("id")

class StaffLiveSessionViewSet(StaffBaseViewSet):
    serializer_class = StaffLiveSessionSerializer
    def get_queryset(self):
        return LiveSession.objects.filter(course_id__in=assigned_course_ids(self.request.user)).order_by("-starts_at", "-id")
    def perform_create(self, serializer):
        course = serializer.validated_data.get("course")
        if course and not CourseStaff.objects.filter(staff=self.request.user, course=course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        serializer.save(host=self.request.user)
    def perform_update(self, serializer):
        course = serializer.validated_data.get("course", serializer.instance.course)
        if course and not CourseStaff.objects.filter(staff=self.request.user, course=course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        serializer.save()

class StaffQueryViewSet(StaffBaseViewSet):
    serializer_class = StaffQuerySerializer
    http_method_names = ("get", "patch", "head", "options")
    def get_queryset(self):
        return StudentQuery.objects.filter(course_id__in=assigned_course_ids(self.request.user)).filter(Q(assigned_to__isnull=True) | Q(assigned_to=self.request.user))
    def perform_update(self, serializer):
        serializer.save(assigned_to=self.request.user)

@api_view(("GET",))
@permission_classes((permissions.IsAuthenticated, IsStaffRole))
def dashboard(request):
    ids = assigned_course_ids(request.user)
    return Response({
        "assigned_courses": Course.objects.filter(id__in=ids).count(),
        "enrolled_students": CourseEnrollment.objects.filter(course_id__in=ids, status=CourseEnrollment.Status.ACTIVE).values("student_id").distinct().count(),
        "pending_submissions": AssignmentSubmission.objects.filter(assignment__course_id__in=ids, status=AssignmentSubmission.Status.SUBMITTED).count(),
        "open_queries": StudentQuery.objects.filter(course_id__in=ids).exclude(status=StudentQuery.Status.CLOSED).count(),
        "upcoming_live_sessions": LiveSession.objects.filter(course_id__in=ids, starts_at__gte=timezone.now(), status=LiveSession.Status.SCHEDULED).count(),
    })
