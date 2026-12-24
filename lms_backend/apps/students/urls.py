"""Role-level URL configuration for Student APIs.

Existing endpoint prefixes are retained for frontend and client compatibility.
"""
from django.urls import include, path

urlpatterns = [
    path('students/', include('apps.students.views.students_urls')),
    path('enrollments/', include('apps.students.views.enrollments_urls')),
    path('learning-progress/', include('apps.students.views.learning_progress_urls')),
    path('community/', include('apps.students.views.community_urls')),
    path('reviews/', include('apps.students.views.reviews_urls')),
    path('notifications/', include('apps.students.views.notifications_urls')),
]
