import logging
from django.contrib.auth import get_user_model
from django.db.models import Q
from .models import Notification, NotificationPreference

logger = logging.getLogger(__name__)
User = get_user_model()

PREFERENCE_FIELD_BY_TYPE = {
    'live_class': 'webinars_enabled',
    'webinar': 'webinars_enabled',
    'assignment': 'assignments_enabled',
    'grading': 'assignments_enabled',
    'community': 'community_enabled',
    'reply': 'community_enabled',
    'mention': 'community_enabled',
    'security': 'security_enabled',
    'login': 'security_enabled',
    'password': 'security_enabled',
    'marketing': 'marketing_enabled',
    'course_launch': 'marketing_enabled',
    'promo': 'marketing_enabled',
}


def get_or_create_preferences(user) -> NotificationPreference:
    prefs, _ = NotificationPreference.objects.get_or_create(user=user)
    return prefs


def is_notification_allowed(user, notification_type: str = 'system') -> bool:
    if not user or not getattr(user, 'is_authenticated', False):
        return False
    prefs = get_or_create_preferences(user)
    if not prefs.in_app_enabled:
        return False
    norm_type = (notification_type or 'system').strip().lower()
    pref_field = PREFERENCE_FIELD_BY_TYPE.get(norm_type)
    if pref_field:
        return bool(getattr(prefs, pref_field, True))
    return True


def send_notification(
    user,
    *,
    title: str,
    message: str,
    notification_type: str = 'system',
    reference_type: str | None = None,
    reference_id: int | None = None,
    bypass_preferences: bool = False,
):
    """
    Create an in-app notification for `user` if their preferences allow it.
    """
    if not user or not getattr(user, 'id', None):
        return None
    try:
        if not bypass_preferences and not is_notification_allowed(user, notification_type):
            return None
        return Notification.objects.create(
            user=user,
            title=str(title)[:255],
            message=str(message),
            notification_type=(notification_type or 'system')[:50],
            reference_type=reference_type[:50] if reference_type else None,
            reference_id=reference_id,
        )
    except Exception as exc:
        logger.warning('Failed to create notification for user %s: %s', getattr(user, 'id', '?'), exc)
        return None


def _resolve_target_users(target_group: str = 'All Users'):
    group = (target_group or 'All Users').strip().lower()
    qs = User.objects.filter(is_active=True)

    if 'student' in group:
        return qs.filter(
            Q(is_superuser=False, is_staff=False) | Q(user_roles__role__code__iexact='STUDENT')
        ).distinct()
    if 'instructor' in group or 'faculty' in group:
        return qs.filter(
            user_roles__role__code__in=['INSTRUCTOR', 'CONTENT_MANAGER']
        ).distinct()
    if 'admin' in group or 'staff' in group:
        return qs.filter(Q(is_superuser=True) | Q(is_staff=True)).distinct()
    return qs


def broadcast_notification(
    *,
    title: str,
    message: str,
    notification_type: str = 'info',
    target_group: str = 'All Users',
    reference_id: int | None = None,
    exclude_user_id: int | None = None,
):
    """
    Deliver an in-app notification to all active users in `target_group` whose
    notification preferences permit `notification_type`.
    """
    users = _resolve_target_users(target_group)
    if exclude_user_id:
        users = users.exclude(id=exclude_user_id)

    prefs_map = {
        p.user_id: p
        for p in NotificationPreference.objects.filter(user__in=users)
    }
    norm_type = (notification_type or 'system').strip().lower()
    pref_field = PREFERENCE_FIELD_BY_TYPE.get(norm_type)

    to_create = []
    for u in users:
        prefs = prefs_map.get(u.id)
        if prefs is not None:
            if not prefs.in_app_enabled:
                continue
            if pref_field and not getattr(prefs, pref_field, True):
                continue
        elif pref_field == 'marketing_enabled':
            # Default for marketing_enabled is False when user has no saved preference row yet
            continue

        to_create.append(
            Notification(
                user=u,
                title=str(title)[:255],
                message=str(message),
                notification_type=(notification_type or 'info')[:50],
                reference_type=(target_group or 'All Users')[:50],
                reference_id=reference_id,
            )
        )

    if not to_create:
        return []
    return Notification.objects.bulk_create(to_create)
