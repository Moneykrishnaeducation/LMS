from rest_framework.routers import DefaultRouter

from .admin_panel import AdminProfileViewSet

router = DefaultRouter()
router.register('profiles', AdminProfileViewSet, basename='admin-profile')

urlpatterns = router.urls
