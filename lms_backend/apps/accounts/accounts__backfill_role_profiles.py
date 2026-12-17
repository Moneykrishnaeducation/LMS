"""One-off idempotent backfill for role-specific profile records.

Run from lms_backend:
    python manage.py shell < apps/accounts/backfill_role_profiles.py
"""
from django.utils import timezone

from apps.accounts.models import User
from apps.accounts.accounts__role_profiles import ensure_role_profile

processed = 0
for user in User.objects.prefetch_related("user_roles__role").iterator(chunk_size=500):
    role_codes = {
        assignment.role.code.strip().upper()
        for assignment in user.user_roles.all()
        if assignment.role and assignment.role.is_active
        and (assignment.expires_at is None or assignment.expires_at > timezone.now())
    }
    if not role_codes:
        if user.is_superuser:
            role_codes.add("ADMIN")
        elif user.is_staff:
            role_codes.add("SUPPORT_STAFF")
        else:
            role_codes.add("STUDENT")

    for role_code in role_codes:
        ensure_role_profile(user, role_code)
        processed += 1

print(f"Role profile backfill completed for {processed} role assignments.")
