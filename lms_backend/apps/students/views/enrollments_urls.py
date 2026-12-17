from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import enrollments as views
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
    # Direct explicit routes to ensure tab-summary never 404s
    path('enrollments/tab-summary/', views.EnrollmentViewSet.as_view({'get': 'tab_summary'}), name='enrollment-tab-summary-explicit'),
    path('enrollments/tab_summary/', views.EnrollmentViewSet.as_view({'get': 'tab_summary'}), name='enrollment-tab-summary-underscore'),
    path('tab-summary/', views.EnrollmentViewSet.as_view({'get': 'tab_summary'}), name='tab-summary-direct'),
    path('', include(router.urls)),
]
