from importlib import import_module

urlpatterns = []
_url_module = import_module("apps.students.views.community_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.students.views.enrollments_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.students.views.learning_progress_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.students.views.notifications_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.students.views.reviews_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.students.views.students_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
