from importlib import import_module

urlpatterns = []
_url_module = import_module("apps.instructors.views.assignments_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.instructors.views.certificates_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.instructors.views.courses_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.instructors.views.instructors_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.instructors.views.lessons_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.instructors.views.live_classes_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.instructors.views.quizzes_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
