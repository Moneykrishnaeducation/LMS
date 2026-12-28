from django.db.models import Sum
from django.utils import timezone
from rest_framework import generics, permissions, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from admin.models import Assignment, AssignmentSubmission, Certificate, Course, CourseEnrollment, Lesson, LessonProgress, LiveSession, Quiz, QuizAttempt, Referral, RewardTransaction, StudentQuery
from admin.permissions.roles import IsStudentRole
from admin.serializers.api import StudentCourseSerializer, StudentLessonSerializer, StudentQuizSerializer
from ..serializers import AssignmentSerializer, CertificateSerializer, EnrollmentSerializer, LiveSessionSerializer, ProgressSerializer, QuerySerializer, ReferralSerializer, RewardSerializer, StudentProfileSerializer, SubmissionSerializer, QuizAttemptSerializer

class StudentBaseViewSet(viewsets.ModelViewSet):
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)

class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = StudentProfileSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_object(self):
        return self.request.user

class CourseCatalogView(generics.ListAPIView):
    serializer_class = StudentCourseSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_queryset(self):
        return Course.objects.filter(status=Course.Status.PUBLISHED)

class EnrollmentViewSet(StudentBaseViewSet):
    serializer_class = EnrollmentSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        return CourseEnrollment.objects.filter(
            student=self.request.user,
            status=CourseEnrollment.Status.ACTIVE,
        ).order_by("-enrolled_at", "-id")

class LessonViewSet(StudentBaseViewSet):
    serializer_class = StudentLessonSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        enrolled = CourseEnrollment.objects.filter(student=self.request.user, status=CourseEnrollment.Status.ACTIVE).values_list("course_id", flat=True)
        return Lesson.objects.filter(section__course_id__in=enrolled, is_published=True, section__is_published=True, section__course__status=Course.Status.PUBLISHED).distinct()

class ProgressViewSet(StudentBaseViewSet):
    serializer_class = ProgressSerializer
    def get_queryset(self):
        return LessonProgress.objects.filter(student=self.request.user).order_by("-id")
    def perform_create(self, serializer):
        lesson = serializer.validated_data["lesson"]
        if lesson.id not in self.accessible_lesson_ids():
            raise PermissionDenied("You are not enrolled in this course or the lesson is unavailable.")
        serializer.save(student=self.request.user)
    def perform_update(self, serializer):
        lesson = serializer.validated_data.get("lesson", serializer.instance.lesson)
        if lesson.id not in self.accessible_lesson_ids():
            raise PermissionDenied("You are not enrolled in this course or the lesson is unavailable.")
        serializer.save()
    def accessible_lesson_ids(self):
        enrolled = CourseEnrollment.objects.filter(student=self.request.user, status=CourseEnrollment.Status.ACTIVE).values_list("course_id", flat=True)
        return set(Lesson.objects.filter(section__course_id__in=enrolled, is_published=True, section__is_published=True).values_list("id", flat=True))

class QuizView(generics.ListAPIView):
    serializer_class = StudentQuizSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_queryset(self):
        enrolled = CourseEnrollment.objects.filter(student=self.request.user, status=CourseEnrollment.Status.ACTIVE).values_list("course_id", flat=True)
        return Quiz.objects.filter(course_id__in=enrolled, is_published=True)

class QuizAttemptViewSet(StudentBaseViewSet):
    serializer_class = QuizAttemptSerializer
    http_method_names = ("get", "post", "head", "options")
    def get_queryset(self):
        return QuizAttempt.objects.filter(student=self.request.user).prefetch_related("answers")
    def perform_create(self, serializer):
        quiz = serializer.validated_data["quiz"]
        if not quiz.is_published or not CourseEnrollment.objects.filter(student=self.request.user, course=quiz.course, status=CourseEnrollment.Status.ACTIVE).exists():
            raise PermissionDenied("An active course enrollment is required.")
        previous = QuizAttempt.objects.filter(quiz=quiz, student=self.request.user).count()
        if quiz.max_attempts and previous >= quiz.max_attempts:
            raise ValidationError("Maximum quiz attempts reached.")
        serializer.save(student=self.request.user, attempt_number=previous + 1)

class AssignmentView(generics.ListAPIView):
    serializer_class = AssignmentSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_queryset(self):
        enrolled = CourseEnrollment.objects.filter(student=self.request.user, status=CourseEnrollment.Status.ACTIVE).values_list("course_id", flat=True)
        return Assignment.objects.filter(course_id__in=enrolled, is_published=True)

class SubmissionViewSet(StudentBaseViewSet):
    serializer_class = SubmissionSerializer
    def get_queryset(self):
        return AssignmentSubmission.objects.filter(student=self.request.user).order_by("-id")
    def perform_create(self, serializer):
        assignment = serializer.validated_data["assignment"]
        if not assignment.is_published or not CourseEnrollment.objects.filter(student=self.request.user, course=assignment.course, status=CourseEnrollment.Status.ACTIVE).exists():
            raise PermissionDenied("You do not have access to this assignment.")
        if assignment.due_at and timezone.now() > assignment.due_at and not assignment.allow_late_submission:
            raise ValidationError("The submission deadline has passed.")
        serializer.save(student=self.request.user)
    def perform_update(self, serializer):
        instance = serializer.instance
        assignment = serializer.validated_data.get("assignment", instance.assignment)
        if assignment.id != instance.assignment_id:
            raise PermissionDenied("Cannot reassign a submission to another assignment.")
        if instance.status == AssignmentSubmission.Status.GRADED:
            raise ValidationError("Graded submissions cannot be modified.")
        if assignment.due_at and timezone.now() > assignment.due_at and not assignment.allow_late_submission:
            raise ValidationError("The submission deadline has passed.")
        serializer.save()

class CertificateViewSet(StudentBaseViewSet):
    serializer_class = CertificateSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        return Certificate.objects.filter(student=self.request.user, revoked_at__isnull=True)

class LiveSessionView(generics.ListAPIView):
    serializer_class = LiveSessionSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_queryset(self):
        enrolled = CourseEnrollment.objects.filter(student=self.request.user, status=CourseEnrollment.Status.ACTIVE).values_list("course_id", flat=True)
        return LiveSession.objects.filter(course_id__in=enrolled).exclude(status=LiveSession.Status.CANCELLED)

class ReferralViewSet(StudentBaseViewSet):
    serializer_class = ReferralSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        return Referral.objects.filter(referrer=self.request.user)

class RewardView(generics.ListAPIView):
    serializer_class = RewardSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_queryset(self):
        return RewardTransaction.objects.filter(user=self.request.user)

class QueryViewSet(StudentBaseViewSet):
    serializer_class = QuerySerializer
    def get_queryset(self):
        return StudentQuery.objects.filter(student=self.request.user)
    def perform_create(self, serializer):
        course = serializer.validated_data.get("course")
        if course and not CourseEnrollment.objects.filter(student=self.request.user, course=course, status=CourseEnrollment.Status.ACTIVE).exists():
            raise PermissionDenied("You are not enrolled in this course.")
        serializer.save(student=self.request.user)

@api_view(("GET",))
@permission_classes((permissions.IsAuthenticated, IsStudentRole))
def dashboard(request):
    enrollments = CourseEnrollment.objects.filter(student=request.user, status=CourseEnrollment.Status.ACTIVE)
    return Response({
        "active_courses": enrollments.count(),
        "completed_courses": CourseEnrollment.objects.filter(student=request.user, status=CourseEnrollment.Status.COMPLETED).count(),
        "completed_lessons": LessonProgress.objects.filter(student=request.user, status=LessonProgress.Status.COMPLETED).count(),
        "pending_assignments": Assignment.objects.filter(course__enrollments__student=request.user, is_published=True).exclude(submissions__student=request.user).distinct().count(),
        "certificates": Certificate.objects.filter(student=request.user, revoked_at__isnull=True).count(),
        "reward_points": RewardTransaction.objects.filter(user=request.user).aggregate(total=Sum("points"))["total"] or 0,
    })
