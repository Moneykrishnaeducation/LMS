from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .community import CommunityPostViewSet

router = DefaultRouter()
router.register(r'community-posts', CommunityPostViewSet, basename='community-post')

urlpatterns = [
    path('', include(router.urls)),
]
