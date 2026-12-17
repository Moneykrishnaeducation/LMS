import logging
from django.utils import timezone
from .models import AuditLog

logger = logging.getLogger(__name__)


def get_client_ip(request):
    """
    Extracts remote client IP address from standard and forwarded proxy headers.
    """
    if not request:
        return '127.0.0.1'
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        ip = x_forwarded_for.split(',')[0].strip()
    else:
        ip = request.META.get('REMOTE_ADDR')
    return ip or '127.0.0.1'


def log_audit_event(
    action: str,
    module: str = 'system',
    user=None,
    request=None,
    object_type: str = '',
    object_id: str = '',
    old_values=None,
    new_values=None,
    ip_address=None
):
    """
    Creates an immutable tamper-evident AuditLog entry.
    Safely captures user context, IP address, and payload snapshots.
    Also syncs to UserActivityLog when relevant.
    """
    try:
        if user is None and request and hasattr(request, 'user') and getattr(request.user, 'is_authenticated', False):
            user = request.user

        if ip_address is None and request:
            ip_address = get_client_ip(request)
        elif ip_address is None:
            ip_address = '127.0.0.1'

        resolved_user = None
        if user and hasattr(user, 'is_authenticated') and user.is_authenticated:
            resolved_user = user
        elif user and getattr(user, 'id', None):
            resolved_user = user

        log_entry = AuditLog.objects.create(
            user=resolved_user,
            action=action.upper(),
            module=module.lower(),
            object_type=object_type or '',
            object_id=str(object_id) if object_id is not None else '',
            old_values=old_values if isinstance(old_values, dict) else {},
            new_values=new_values if isinstance(new_values, dict) else {},
            ip_address=ip_address
        )

        # Also create UserActivityLog in apps.admin.modules.analytics if user is present
        try:
            from apps.admin.modules.analytics.models import UserActivityLog
            UserActivityLog.objects.create(
                user=resolved_user,
                activity_type=action.upper(),
                description=f"Action '{action}' executed on module '{module}' ({object_type} #{object_id})",
                ip_address=ip_address,
                user_agent=request.META.get('HTTP_USER_AGENT', '') if request else '',
                reference_type=object_type or module,
                reference_id=int(object_id) if str(object_id).isdigit() else None
            )
        except Exception:
            pass

        return log_entry
    except Exception as e:
        logger.error(f"Failed to record audit log: {e}", exc_info=True)
        return None
