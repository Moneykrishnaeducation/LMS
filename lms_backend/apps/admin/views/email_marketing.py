from rest_framework import viewsets
from apps.roles_permissions.roles_permissions__permissions import IsAdmin
from ..models import EmailCampaign, EmailTemplate
from ..serializers.email_marketing import EmailCampaignSerializer, EmailTemplateSerializer


class EmailCampaignViewSet(viewsets.ModelViewSet):
    queryset = EmailCampaign.objects.all()
    serializer_class = EmailCampaignSerializer
    permission_classes = [IsAdmin]


class EmailTemplateViewSet(viewsets.ModelViewSet):
    queryset = EmailTemplate.objects.all()
    serializer_class = EmailTemplateSerializer
    permission_classes = [IsAdmin]


__all__ = ['EmailCampaignViewSet', 'EmailTemplateViewSet']
