from rest_framework import serializers
from .models import Quiz


class QuizSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField(source='course.id', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)

    class Meta:
        model = Quiz
        fields = '__all__'

    def to_representation(self, instance):
        data = super().to_representation(instance)
        questions = list(instance.questions or [])
        data['questions'] = questions
        data['attempts'] = list(instance.attempts or [])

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
