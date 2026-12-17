from importlib import import_module

urlpatterns = []
_url_module = import_module("apps.staff.views.attendance_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.staff.views.messaging_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.staff.views.staff_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
_url_module = import_module("apps.staff.views.support_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
