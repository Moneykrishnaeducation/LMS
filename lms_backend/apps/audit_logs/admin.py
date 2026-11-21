from django.contrib import admin
from .models import AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ('id', 'created_at', 'user', 'action', 'module', 'object_type', 'object_id', 'ip_address')
    list_filter = ('module', 'action', 'created_at')
    search_fields = ('user__email', 'user__first_name', 'user__last_name', 'action', 'module', 'object_type', 'ip_address')
    readonly_fields = ('id', 'user', 'action', 'module', 'object_type', 'object_id', 'old_values', 'new_values', 'ip_address', 'created_at')

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
