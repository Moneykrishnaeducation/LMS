from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .lessons import CourseSectionViewSet, CourseLessonViewSet, FileUploadView

router = DefaultRouter()
router.register(r'sections', CourseSectionViewSet, basename='course-section')
router.register(r'lessons', CourseLessonViewSet, basename='course-lesson')

urlpatterns = [
    path('upload/', FileUploadView.as_view(), name='lesson-file-upload'),
    path('', include(router.urls)),
]
