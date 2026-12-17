from rest_framework import viewsets
from apps.roles_permissions.roles_permissions__permissions import IsAdminOrReadOnly
from ..models import *
from ..serializers.instructors import *

import inspect
import sys
from .. import models

# Dynamically export ModelViewSets for all models in the app
__all__ = []

for name, obj in inspect.getmembers(models, inspect.isclass):
    if issubclass(obj, models.models.Model) and not obj._meta.abstract and name != 'InstructorProfile':
        viewset_name = f"{name}ViewSet"
        serializer_name = f"{name}Serializer"
        ser_cls = getattr(sys.modules['apps.instructors.serializers.instructors'], serializer_name, None)
        
        viewset_cls = type(
            viewset_name,
            (viewsets.ModelViewSet,),
            {
                'queryset': obj.objects.all(),
                'serializer_class': ser_cls,
                'permission_classes': [IsAdminOrReadOnly],
            }
        )
        setattr(sys.modules[__name__], viewset_name, viewset_cls)
        __all__.append(viewset_name)
