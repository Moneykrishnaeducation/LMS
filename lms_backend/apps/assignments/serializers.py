from rest_framework import serializers
from .models import Assignment, AssignmentSubmission, AssignmentSubmissionFile


class AssignmentSubmissionFileSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssignmentSubmissionFile
        fields = '__all__'


class AssignmentSubmissionSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    student_email = serializers.EmailField(source='student.email', read_only=True)
    assignment_title = serializers.CharField(source='assignment.title', read_only=True)

    class Meta:
        model = AssignmentSubmission
        fields = '__all__'

    def get_student_name(self, obj):
        if obj.student:
            name = f"{obj.student.first_name} {obj.student.last_name}".strip()
            return name or obj.student.username or obj.student.email
        return 'Student'


class AssignmentSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField(source='course.id', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)
    instructor = serializers.PrimaryKeyRelatedField(read_only=True)
    total_points = serializers.SerializerMethodField()
    submissions_count = serializers.SerializerMethodField()
    submission_status = serializers.SerializerMethodField()
    grade = serializers.SerializerMethodField()
    feedback = serializers.SerializerMethodField()
    submission_id = serializers.SerializerMethodField()
    submitted_file = serializers.SerializerMethodField()
    submission_text = serializers.SerializerMethodField()
    submitted_at = serializers.SerializerMethodField()

    class Meta:
        model = Assignment
        fields = '__all__'
        read_only_fields = ['instructor', 'created_at']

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


__all__ = ['AssignmentSerializer', 'AssignmentSubmissionSerializer', 'AssignmentSubmissionFileSerializer']
