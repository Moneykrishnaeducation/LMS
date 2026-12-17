from importlib import import_module

urlpatterns = []
_url_module = import_module("apps.authentication.views.authentication_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
