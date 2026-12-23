from importlib import import_module

urlpatterns = []
for _module_name in (
    "apps.staff.views.attendance_urls",
    "apps.staff.views.messaging_urls",
    "apps.staff.views.staff_urls",
    "apps.staff.views.support_urls",
    "apps.staff.views.assignments_urls",
    "apps.staff.views.certificates_urls",
    "apps.staff.views.courses_urls",
    "apps.staff.views.lessons_urls",
    "apps.staff.views.live_classes_urls",
    "apps.staff.views.quizzes_urls",
    "apps.staff.views.teaching_urls",
):
    _module = import_module(_module_name)
    urlpatterns.extend(getattr(_module, "urlpatterns", []))
