from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CommunityGroupViewSet, CommunityPostViewSet, CommunityCommentViewSet

router = DefaultRouter()
router.register(r'community-groups', CommunityGroupViewSet, basename='community-group')
router.register(r'community-posts', CommunityPostViewSet, basename='community-post')
router.register(r'community-comments', CommunityCommentViewSet, basename='community-comment')

urlpatterns = [
    path('', include(router.urls)),
]
