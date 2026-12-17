from rest_framework import serializers
from ..models import Assignment, AssignmentSubmission
from apps.roles_permissions.roles_permissions__permissions import is_staff_or_admin_user


class AssignmentSubmissionSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    student_email = serializers.EmailField(source='student.email', read_only=True)
    assignment_title = serializers.CharField(source='assignment.title', read_only=True)
    course_id = serializers.IntegerField(source='assignment.course.id', read_only=True)
    course_title = serializers.CharField(source='assignment.course.title', read_only=True)
    total_marks = serializers.DecimalField(source='assignment.total_marks', max_digits=8, decimal_places=2, read_only=True)
    passing_marks = serializers.DecimalField(source='assignment.passing_marks', max_digits=8, decimal_places=2, read_only=True)
    graded_by_name = serializers.SerializerMethodField()

    class Meta:
        model = AssignmentSubmission
        fields = '__all__'
        read_only_fields = ['id', 'student', 'status', 'marks_obtained', 'feedback', 'graded_by', 'graded_at', 'submitted_at', 'files']

    def get_fields(self):
        fields = super().get_fields()
        # Assignment can be selected at creation, but an existing submission cannot be moved.
        if self.instance is not None and 'assignment' in fields:
            fields['assignment'].read_only = True
        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        if is_staff_or_admin_user(user):
            for field_name in ('status', 'marks_obtained', 'feedback'):
                if field_name in fields:
                    fields[field_name].read_only = False
        return fields

    def get_student_name(self, obj):
        if obj.student:
            name = f"{obj.student.first_name} {obj.student.last_name}".strip()
            return name or obj.student.username or obj.student.email
        return 'Student'

    def get_graded_by_name(self, obj):
        if obj.graded_by:
            name = f"{obj.graded_by.first_name} {obj.graded_by.last_name}".strip()
            return name or obj.graded_by.username or obj.graded_by.email
        return None


class AssignmentSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField(source='course.id', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)
    instructor = serializers.PrimaryKeyRelatedField(read_only=True)
    instructor_id = serializers.IntegerField(source='instructor.id', read_only=True)
    instructor_name = serializers.SerializerMethodField()
    instructor_email = serializers.EmailField(source='instructor.email', read_only=True)
    total_points = serializers.SerializerMethodField()
    submissions_count = serializers.SerializerMethodField()
    graded_count = serializers.SerializerMethodField()
    pending_count = serializers.SerializerMethodField()
    submission_status = serializers.SerializerMethodField()
    grade = serializers.SerializerMethodField()
    feedback = serializers.SerializerMethodField()
    submission_id = serializers.SerializerMethodField()
    submitted_file = serializers.SerializerMethodField()
    submission_text = serializers.SerializerMethodField()
    submitted_at = serializers.SerializerMethodField()
    submission_files = serializers.SerializerMethodField()

    class Meta:
        model = Assignment
        fields = '__all__'
        read_only_fields = ['created_at']

    def get_instructor_name(self, obj):
        if obj.instructor:
            name = f"{obj.instructor.first_name} {obj.instructor.last_name}".strip()
            return name or obj.instructor.username or obj.instructor.email
        return 'Assigned Staff'

    def get_graded_count(self, obj):
        return obj.submissions.filter(status='graded').count()

    def get_pending_count(self, obj):
        return obj.submissions.filter(status='submitted').count()

    def _get_submission(self, obj):
        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        if not user or not user.is_authenticated:
            return None
        return obj.submissions.filter(student=user).first()

    def get_total_points(self, obj):
        try:
            return int(float(obj.total_marks or 100))
        except (ValueError, TypeError):
            return 100

    def get_submissions_count(self, obj):
        return obj.submissions.count()

    def get_submission_status(self, obj):
        sub = self._get_submission(obj)
        if not sub:
            return 'pending'
        if sub.status == 'resubmit':
            return 'resubmit'
        if sub.status == 'graded' or sub.marks_obtained is not None:
            return 'graded'
        return sub.status or 'submitted'

    def get_grade(self, obj):
        sub = self._get_submission(obj)
        if sub and sub.marks_obtained is not None:
            try:
                return float(sub.marks_obtained)
            except (ValueError, TypeError):
                return None
        return None

    def get_feedback(self, obj):
        sub = self._get_submission(obj)
        return sub.feedback if sub else None

    def get_submission_id(self, obj):
        sub = self._get_submission(obj)
        return sub.id if sub else None

    def get_submitted_file(self, obj):
        sub = self._get_submission(obj)
        return sub.submitted_file if sub else None

    def get_submission_text(self, obj):
        sub = self._get_submission(obj)
        return sub.submission_text if sub else None

    def get_submitted_at(self, obj):
        sub = self._get_submission(obj)
        return sub.submitted_at if sub else None

    def get_submission_files(self, obj):
        sub = self._get_submission(obj)
        if sub:
            return list(sub.files or [])
        return []


__all__ = ['AssignmentSerializer', 'AssignmentSubmissionSerializer']
