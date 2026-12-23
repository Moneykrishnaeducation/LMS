from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .cms import WebsitePageViewSet, BlogPostViewSet, WebsiteMenuViewSet

router = DefaultRouter()
router.register('website-pages', WebsitePageViewSet)
router.register('blog-posts', BlogPostViewSet)
router.register('website-menus', WebsiteMenuViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
