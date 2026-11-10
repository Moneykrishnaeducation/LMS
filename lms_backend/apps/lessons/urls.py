from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CourseSectionViewSet, CourseLessonViewSet, CourseResourceViewSet

router = DefaultRouter()
router.register(r'sections', CourseSectionViewSet, basename='course-section')
router.register(r'lessons', CourseLessonViewSet, basename='course-lesson')
router.register(r'resources', CourseResourceViewSet, basename='course-resource')

urlpatterns = [
    path('', include(router.urls)),
]
