from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CourseCategoryViewSet, CourseViewSet, CourseWishlistViewSet
from apps.instructors.modules.lessons.views import FileUploadView

router = DefaultRouter()
router.register(r'categories', CourseCategoryViewSet, basename='course-category')
router.register(r'courses', CourseViewSet, basename='course')
router.register(r'wishlist', CourseWishlistViewSet, basename='course-wishlist')

urlpatterns = [
    path('upload/', FileUploadView.as_view(), name='course-file-upload'),
    path('', include(router.urls)),
]
