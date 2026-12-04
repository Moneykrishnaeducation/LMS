from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    RoleViewSet,
    PermissionViewSet,
    RolePermissionViewSet,
    UserRoleViewSet,
    MyPermissionsView,
)

router = DefaultRouter()
router.register(r'roles', RoleViewSet, basename='role')
router.register(r'permissions', PermissionViewSet, basename='permission')
router.register(r'role-permissions', RolePermissionViewSet, basename='role-permission')
router.register(r'user-roles', UserRoleViewSet, basename='user-role')

urlpatterns = [
    path('me/', MyPermissionsView.as_view(), name='my-permissions'),
    path('', include(router.urls)),
]
