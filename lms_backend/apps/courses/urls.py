from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CourseCategoryViewSet, CourseViewSet
from apps.lessons.views import FileUploadView

router = DefaultRouter()
router.register(r'categories', CourseCategoryViewSet, basename='course-category')
router.register(r'courses', CourseViewSet, basename='course')

urlpatterns = [
    path('upload/', FileUploadView.as_view(), name='course-file-upload'),
    path('', include(router.urls)),
]
