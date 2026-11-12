from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
live_class_vs = getattr(views, 'LiveClassViewSet', None)
participant_vs = getattr(views, 'LiveClassParticipantViewSet', None)

if live_class_vs:
    router.register('live-classes', live_class_vs, basename='live-classes')
    router.register('live-classs', live_class_vs, basename='live-classs-alias')

if participant_vs:
    router.register('live-class-participants', participant_vs, basename='live-class-participants')

urlpatterns = [
    path('', include(router.urls)),
]

