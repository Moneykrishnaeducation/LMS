"""Student API routes mounted under /student-api/ by config.urls."""
from django.urls import include, path

urlpatterns = [
    # /student-api/dashboard/, /student-api/progress/, /student-api/student-profiles/
    path('', include('apps.students.views.students_urls')),
    path('enrollments/', include('apps.students.views.enrollments_urls')),
    path('learning-progress/', include('apps.students.views.learning_progress_urls')),
    path('community/', include('apps.students.views.community_urls')),
    path('reviews/', include('apps.students.views.reviews_urls')),
    path('notifications/', include('apps.students.views.notifications_urls')),
]
