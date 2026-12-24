"""Student API routes.

Public endpoints are mounted directly under /student/ by config.urls.
"""
from django.urls import include, path

urlpatterns = [
    # /student/dashboard/, /student/progress/, /student/student-profiles/
    path('', include('apps.students.views.students_urls')),
    path('enrollments/', include('apps.students.views.enrollments_urls')),
    path('learning-progress/', include('apps.students.views.learning_progress_urls')),
    path('community/', include('apps.students.views.community_urls')),
    path('reviews/', include('apps.students.views.reviews_urls')),
    path('notifications/', include('apps.students.views.notifications_urls')),
]
