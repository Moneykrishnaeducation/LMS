"""Role-specific profile provisioning.

Authentication remains centralized in accounts.User. These helpers create the
role extension record without duplicating credentials or changing API identity.
"""
from apps.accounts.models import AdminProfile
from apps.students.models import StudentProfile
from apps.staff.models import StaffProfile


def ensure_role_profile(user, role_code):
    """Create the profile for the assigned role; safe to call repeatedly."""
    code = (role_code or "").strip().upper()

    if code == "ADMIN":
        AdminProfile.objects.get_or_create(
            user=user,
            defaults={
                "admin_code": f"ADM-{user.pk:04d}",
                "department": "Administration",
                "designation": "Administrator",
                "access_level": "admin",
            },
        )
    elif code in {"SUPPORT_STAFF", "STAFF", "INSTRUCTOR", "MANAGER", "CONTENT_MANAGER"}:
        StaffProfile.objects.get_or_create(
            user=user,
            defaults={
                "employee_code": f"STF-{user.pk:04d}",
                "department": "Academic Operations",
                "designation": "Course Coordinator",
                "status": "active",
            },
        )
    elif code == "STUDENT":
        StudentProfile.objects.get_or_create(
            user=user,
            defaults={
                "student_code": f"STU-{user.pk:04d}",
                "status": "active",
            },
        )
