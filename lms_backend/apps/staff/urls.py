"""Role-level URL configuration for Staff APIs.

The prefixes below preserve the existing public API paths while keeping all
staff-owned endpoints discoverable from one URL configuration.
"""
from django.urls import include, path

urlpatterns = [
    path('staff/', include('apps.staff.views.staff_urls')),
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
