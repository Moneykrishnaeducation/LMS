from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import live_classes as views

router = DefaultRouter()
router.register('live-classes', views.LiveClassViewSet, basename='live-classes')
router.register('live-classs', views.LiveClassViewSet, basename='live-classs-alias')
router.register('live-class-participants', views.LiveClassParticipantViewSet, basename='live-class-participants')
router.register('zoom-webhooks', views.ZoomWebhookLogViewSet, basename='zoom-webhooks')

# Spec-aligned /meetings/* convenience patterns (also mounted at /api/meetings/ and /api/v1/meetings/)
meeting_patterns = [
    path('create/', views.LiveClassViewSet.as_view({'post': 'create'}), name='meetings-create'),
    path('', views.LiveClassViewSet.as_view({'get': 'list'}), name='meetings-list'),
    path('<int:pk>/', views.LiveClassViewSet.as_view({'get': 'retrieve'}), name='meetings-detail'),
    path('<int:pk>/update/', views.LiveClassViewSet.as_view({'patch': 'partial_update', 'put': 'update'}), name='meetings-update'),
    path('<int:pk>/delete/', views.LiveClassViewSet.as_view({'delete': 'destroy'}), name='meetings-delete'),
    path('<int:pk>/start/', views.LiveClassViewSet.as_view({'post': 'start'}), name='meetings-start'),
    path('<int:pk>/end/', views.LiveClassViewSet.as_view({'post': 'end'}), name='meetings-end'),
    path('<int:pk>/join/', views.LiveClassViewSet.as_view({'post': 'join'}), name='meetings-join'),
    path('<int:pk>/participants/', views.LiveClassViewSet.as_view({'get': 'participants'}), name='meetings-participants'),
    path('<int:pk>/recording/', views.LiveClassViewSet.as_view({'get': 'recording'}), name='meetings-recording'),
    path('<int:pk>/register/', views.LiveClassViewSet.as_view({'post': 'register'}), name='meetings-register'),
    path('<int:pk>/send-invites/', views.LiveClassViewSet.as_view({'post': 'send_invites'}), name='meetings-send-invites'),
    path('<int:pk>/registrants/', views.LiveClassViewSet.as_view({'get': 'registrants'}), name='meetings-registrants'),
    path(
        '<int:pk>/registrants/<str:user_id>/',
        views.LiveClassViewSet.as_view({'delete': 'remove_registrant'}),
        name='meetings-remove-registrant',
    ),
]

urlpatterns = [
    path('', include(router.urls)),
]
