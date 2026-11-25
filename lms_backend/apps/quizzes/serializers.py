from rest_framework import serializers
from .models import Quiz, QuizQuestion, QuizOption, QuizAttempt, QuizAnswer


class QuizOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuizOption
        fields = ['id', 'question', 'option_text', 'is_correct']


class QuizQuestionSerializer(serializers.ModelSerializer):
    options = QuizOptionSerializer(many=True, read_only=True)

    class Meta:
        model = QuizQuestion
        fields = [
            'id', 'quiz', 'question_text', 'question_type', 
            'marks', 'explanation', 'sort_order', 'options'
        ]


class QuizSerializer(serializers.ModelSerializer):
    course_id = serializers.IntegerField(source='course.id', read_only=True)
    course_title = serializers.CharField(source='course.title', read_only=True)
    questions = QuizQuestionSerializer(many=True, read_only=True)

    class Meta:
        model = Quiz
        fields = '__all__'

    def to_representation(self, instance):
        data = super().to_representation(instance)
        try:
            questions = instance.questions.all()
            q_sum = sum(float(q.marks) for q in questions)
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
        if 'questions' not in data or data['questions'] is None:
            data['questions'] = []
        return data


class QuizAttemptSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuizAttempt
        fields = '__all__'


class QuizAnswerSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuizAnswer
        fields = '__all__'


__all__ = [
    'QuizOptionSerializer',
    'QuizQuestionSerializer',
    'QuizSerializer',
    'QuizAttemptSerializer',
    'QuizAnswerSerializer',
]
