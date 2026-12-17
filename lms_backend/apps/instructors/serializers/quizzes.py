from rest_framework import serializers
from ..models import Quiz
from apps.roles_permissions.roles_permissions__permissions import is_staff_or_admin_user


class QuizSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField(source='course.id', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)

    class Meta:
        model = Quiz
        fields = '__all__'

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        privileged = is_staff_or_admin_user(user)
        questions = list(instance.questions or [])
        if not privileged:
            # Never disclose answer keys or explanations in learner-facing quiz payloads.
            safe_questions = []
            for question in questions:
                safe_question = dict(question)
                safe_options = []
                for option in (safe_question.get('options') or []):
                    safe_option = dict(option)
                    safe_option.pop('is_correct', None)
                    safe_options.append(safe_option)
                safe_question['options'] = safe_options
                safe_question.pop('explanation', None)
                safe_questions.append(safe_question)
            questions = safe_questions
        data['questions'] = questions
        attempts = list(instance.attempts or [])
        if not privileged:
            attempts = [
                attempt for attempt in attempts
                if user and user.is_authenticated
                and str(attempt.get('student_id')) == str(user.id)
            ]
        data['attempts'] = attempts

        try:
            q_sum = sum(float(q.get('marks') or 0) for q in questions)
            if q_sum > 0:
                data['total_marks'] = round(q_sum, 2)
            else:
                data['total_marks'] = float(data.get('total_marks') or 100.0)
        except Exception:
            data['total_marks'] = float(data.get('total_marks') or 100.0)

        try:
            data['pass_percentage'] = float(data.get('pass_percentage') or 50.0)
        except (ValueError, TypeError):
            data['pass_percentage'] = 50.0
        return data


__all__ = ['QuizSerializer']
