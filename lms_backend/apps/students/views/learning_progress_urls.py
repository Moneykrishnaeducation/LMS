from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .learning_progress import LessonProgressViewSet, CourseBookmarkViewSet

router = DefaultRouter()
router.register(r'progress', LessonProgressViewSet, basename='lesson-progress')
router.register(r'bookmarks', CourseBookmarkViewSet, basename='course-bookmark')

urlpatterns = [
    path('', include(router.urls)),
]
