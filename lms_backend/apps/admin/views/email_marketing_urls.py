from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import email_marketing as views
from .. import models
import inspect

router = DefaultRouter()

for name, obj in inspect.getmembers(models, inspect.isclass):
    if issubclass(obj, models.models.Model) and not obj._meta.abstract:
        # Convert CamelCase to kebab-case
        import re
        endpoint = re.sub(r'(?<!^)(?=[A-Z])', '-', name).lower() + 's'
        viewset = getattr(views, f"{name}ViewSet", None)
        if viewset:
            router.register(endpoint, viewset)

urlpatterns = [
    path('', include(router.urls)),
]
