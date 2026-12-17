from django.contrib import admin
from .models import *

# Register all models in admin panel
import inspect
import sys

current_module = sys.modules[__name__]
from . import models

for name, obj in inspect.getmembers(models, inspect.isclass):
    if issubclass(obj, models.models.Model) and not obj._meta.abstract:
        try:
            admin.site.register(obj)
        except admin.sites.AlreadyRegistered:
            pass
