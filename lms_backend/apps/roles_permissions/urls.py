from importlib import import_module

urlpatterns = []
_url_module = import_module("apps.roles_permissions.views.roles_permissions_urls")
urlpatterns.extend(getattr(_url_module, "urlpatterns", []))
