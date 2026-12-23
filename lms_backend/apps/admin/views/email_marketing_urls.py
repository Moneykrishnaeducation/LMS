from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .email_marketing import EmailCampaignViewSet, EmailTemplateViewSet

router = DefaultRouter()
router.register('email-campaigns', EmailCampaignViewSet)
router.register('email-templates', EmailTemplateViewSet)

urlpatterns = [
    path('', include(router.urls)),
]
