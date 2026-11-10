from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    QuizViewSet,
    QuizQuestionViewSet,
    QuizOptionViewSet,
    QuizAttemptViewSet,
    QuizAnswerViewSet,
)

router = DefaultRouter()
router.register(r'quizzes', QuizViewSet, basename='quiz')
router.register(r'questions', QuizQuestionViewSet, basename='quiz-question')
router.register(r'options', QuizOptionViewSet, basename='quiz-option')
router.register(r'quiz-attempts', QuizAttemptViewSet, basename='quiz-attempt')
router.register(r'answers', QuizAnswerViewSet, basename='quiz-answer')

urlpatterns = [
    path('', include(router.urls)),
]
