from django.db import transaction
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from admin.models import Assignment, AssignmentGrade, AssignmentSubmission, Certificate, CertificateTemplate, CourseEnrollment, Lesson, LessonProgress, LiveSession, QuizAnswer, QuizAttempt, Referral, RewardTransaction, StudentCourseProgress, StudentQuery, QueryReply, User
from admin.serializers.api import CertificateTemplateSerializer, StudentCourseSerializer, StudentLessonSerializer, StudentQuizSerializer, StudentQuizAnswerSerializer

class StudentProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "first_name", "last_name", "email", "phone_number", "avatar_url")
        read_only_fields = ("id", "email")

class EnrollmentSerializer(serializers.ModelSerializer):
    progress_percentage = serializers.SerializerMethodField()

    class Meta:
        model = CourseEnrollment
        fields = ("id", "course", "status", "enrolled_at", "completed_at", "progress_percentage")
        read_only_fields = fields

    def get_progress_percentage(self, obj):
        scp = StudentCourseProgress.objects.filter(student=obj.student, course=obj.course).first()
        if scp and scp.progress_percent is not None:
            return round(float(scp.progress_percent))
        total_lessons = Lesson.objects.filter(
            section__course=obj.course, is_published=True, section__is_published=True
        ).count()
        if not total_lessons:
            return 100 if obj.status == CourseEnrollment.Status.COMPLETED else 0
        completed_lessons = LessonProgress.objects.filter(
            student=obj.student,
            lesson__section__course=obj.course,
            status=LessonProgress.Status.COMPLETED,
        ).count()
        return round((completed_lessons / total_lessons) * 100)

class ProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = LessonProgress
        fields = ("id", "lesson", "status", "watched_seconds", "last_position_seconds", "started_at", "completed_at")
        read_only_fields = ("id", "student", "started_at", "completed_at")

class AssignmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Assignment
        fields = ("id", "course", "lesson", "title", "instructions", "attachment_url", "due_at", "max_score", "allow_late_submission")
        read_only_fields = fields

class SubmissionSerializer(serializers.ModelSerializer):
    score = serializers.SerializerMethodField()
    max_score = serializers.SerializerMethodField()
    feedback = serializers.SerializerMethodField()
    graded_at = serializers.SerializerMethodField()

    class Meta:
        model = AssignmentSubmission
        fields = ("id", "assignment", "text_answer", "file_url", "submitted_at", "status", "score", "max_score", "feedback", "graded_at")
        read_only_fields = ("id", "submitted_at", "status", "score", "max_score", "feedback", "graded_at")

    def _get_grade(self, obj):
        try:
            return obj.grade
        except AssignmentGrade.DoesNotExist:
            return None

    def get_score(self, obj):
        grade = self._get_grade(obj)
        return float(grade.score) if grade and grade.score is not None else None

    def get_max_score(self, obj):
        assignment = getattr(obj, "assignment", None)
        return float(assignment.max_score) if assignment and assignment.max_score is not None else None

    def get_feedback(self, obj):
        grade = self._get_grade(obj)
        return grade.feedback if grade else ""

    def get_graded_at(self, obj):
        grade = self._get_grade(obj)
        return grade.graded_at.isoformat() if grade and grade.graded_at else None

class CertificateSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    course_title = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    template_details = serializers.SerializerMethodField()
    identity_approved = serializers.SerializerMethodField()

    class Meta:
        model = Certificate
        fields = ("id", "student", "student_name", "course", "course_title", "template", "template_details", "certificate_number", "verification_code", "issued_at", "file_url", "status", "identity_approved")
        read_only_fields = fields

    def get_identity_approved(self, obj):
        from admin.views.governance_engagement import identity_proof_is_approved
        return identity_proof_is_approved(obj.student)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not self.get_identity_approved(instance):
            data["certificate_number"] = ""
            data["verification_code"] = None
            data["file_url"] = ""
        return data

    def get_student_name(self, obj):
        u = getattr(obj, "student", None)
        if not u:
            return "Student"
        return (u.get_full_name() or "").strip() or u.username or u.email

    def get_course_title(self, obj):
        return obj.course.title if obj.course else "Course"

    def get_status(self, obj):
        return "rejected" if obj.revoked_at else "approved"

    def get_template_details(self, obj):
        tpl = obj.template
        if not tpl and obj.course_id:
            tpl = CertificateTemplate.objects.filter(course_id=obj.course_id, is_active=True).first()
        if not tpl:
            tpl = CertificateTemplate.objects.filter(course__isnull=True, is_active=True).first()
        return CertificateTemplateSerializer(tpl).data if tpl else None

class LiveSessionSerializer(serializers.ModelSerializer):
    class Meta:
        model = LiveSession
        fields = ("id", "course", "title", "description", "starts_at", "ends_at", "status", "join_url")
        read_only_fields = fields

class QueryReplySerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()

    class Meta:
        model = QueryReply
        fields = ("id", "query", "author", "author_name", "author_role", "message", "attachment_url", "created_at")
        read_only_fields = ("id", "query", "author", "author_name", "author_role", "created_at")

    def get_author_name(self, obj):
        user = obj.author
        return (user.get_full_name() or "").strip() or user.username or user.email

    def get_author_role(self, obj):
        user = obj.author
        role = (getattr(user, "role", "") or "").strip().lower()
        if getattr(user, "is_superuser", False) or role in ("admin", "administrator"):
            return "Admin"
        if getattr(user, "is_staff", False) or role in ("staff", "instructor"):
            return "Instructor"
        return "Student"


class QuerySerializer(serializers.ModelSerializer):
    replies = serializers.SerializerMethodField()

    class Meta:
        model = StudentQuery
        fields = ("id", "course", "lesson", "subject", "description", "status", "priority", "created_at", "updated_at", "replies")
        read_only_fields = ("id", "status", "priority", "created_at", "updated_at", "replies")

    def get_replies(self, obj):
        replies = obj.replies.filter(is_internal_note=False).select_related("author").order_by("created_at", "id")
        return QueryReplySerializer(replies, many=True).data


class ReferralSerializer(serializers.ModelSerializer):
    class Meta:
        model = Referral
        fields = ("id", "referral_code", "status", "created_at", "qualified_at")
        read_only_fields = fields

class RewardSerializer(serializers.ModelSerializer):
    class Meta:
        model = RewardTransaction
        fields = ("id", "transaction_type", "points", "description", "created_at")
        read_only_fields = fields

class QuizAttemptSerializer(serializers.ModelSerializer):
    answers = StudentQuizAnswerSerializer(many=True, required=False)
    class Meta:
        model = QuizAttempt
        fields = ("id", "quiz", "attempt_number", "status", "score", "percentage", "started_at", "submitted_at", "answers")
        read_only_fields = ("id", "student", "attempt_number", "status", "score", "percentage", "started_at", "submitted_at")

    def validate_answers(self, answers):
        quiz = self.initial_data.get("quiz")
        if not quiz:
            return answers
        from admin.models import Quiz
        quiz_obj = Quiz.objects.filter(pk=quiz).first()
        if not quiz_obj:
            raise ValidationError("Invalid quiz.")
        for answer in answers:
            question = answer["question"]
            if question.quiz_id != quiz_obj.id:
                raise ValidationError("Question does not belong to this quiz.")
            if any(option.question_id != question.id for option in answer.get("selected_options", [])):
                raise ValidationError("Selected option does not belong to this question.")
        return answers

    @transaction.atomic
    def create(self, validated_data):
        answers_data = validated_data.pop("answers", [])
        attempt = QuizAttempt.objects.create(**validated_data)
        for answer_data in answers_data:
            options = answer_data.pop("selected_options", [])
            answer = QuizAnswer.objects.create(attempt=attempt, **answer_data)
            answer.selected_options.set(options)
        return attempt
