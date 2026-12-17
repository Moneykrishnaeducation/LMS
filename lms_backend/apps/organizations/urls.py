from importlib import import_module

urlpatterns = []
_url_module = import_module("apps.organizations.views.organizations_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
