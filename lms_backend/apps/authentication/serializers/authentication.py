from rest_framework import serializers
from ..models import *

import inspect
import sys
from .. import models

# Dynamically export ModelSerializers for all models in the app
__all__ = []

for name, obj in inspect.getmembers(models, inspect.isclass):
    if issubclass(obj, models.models.Model) and not obj._meta.abstract:
        serializer_name = f"{name}Serializer"
        meta_cls = type('Meta', (), {'model': obj, 'fields': '__all__'})
        ser_cls = type(serializer_name, (serializers.ModelSerializer,), {'Meta': meta_cls})
        setattr(sys.modules[__name__], serializer_name, ser_cls)
        __all__.append(serializer_name)


# Session hashes are authentication material and must never be serialized to clients.
class UserSessionSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source="user.email", read_only=True)
    is_active = serializers.SerializerMethodField()

    def get_is_active(self, obj):
        from django.utils import timezone
        return obj.revoked_at is None and obj.expires_at > timezone.now()

    class Meta:
        model = models.UserSession
        fields = (
            "id", "user", "user_email", "ip_address", "user_agent", "device_name",
            "expires_at", "revoked_at", "is_active", "created_at",
        )
        read_only_fields = fields
