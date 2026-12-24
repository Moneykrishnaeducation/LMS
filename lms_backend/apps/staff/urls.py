"""Staff API routes.

Public endpoints are mounted directly under /staff/ by config.urls.
"""
from django.urls import include, path

urlpatterns = [
    # /staff/dashboard/, /staff/monthly-analytics/, /staff/clients/
    path('', include('apps.staff.views.staff_urls')),
    path('courses/', include('apps.staff.views.courses_urls')),
    path('lessons/', include('apps.staff.views.lessons_urls')),
    path('assignments/', include('apps.staff.views.assignments_urls')),
    path('quizzes/', include('apps.staff.views.quizzes_urls')),
    path('certificates/', include('apps.staff.views.certificates_urls')),
    path('live-classes/', include('apps.staff.views.live_classes_urls')),
    path('attendance/', include('apps.staff.views.attendance_urls')),
    path('messaging/', include('apps.staff.views.messaging_urls')),
    path('support/', include('apps.staff.views.support_urls')),
    path('teaching/', include('apps.staff.views.teaching_urls')),
]
