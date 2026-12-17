from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .reviews import CourseReviewViewSet

router = DefaultRouter()
router.register(r'course-reviews', CourseReviewViewSet, basename='course-review')

urlpatterns = [
    path('', include(router.urls)),
]
