from rest_framework.routers import DefaultRouter

from .views import AdminProfileViewSet

router = DefaultRouter()
router.register('profiles', AdminProfileViewSet, basename='admin-profile')

urlpatterns = router.urls
