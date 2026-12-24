from django.core.management.base import BaseCommand

from apps.roles_permissions.models import Permission


PERMISSIONS = {
    "admin_operations.dashboard.read": ("View Admin Operations dashboard", "admin_operations"),
    "registration_requests.read": ("View registration requests", "registration_requests"),
    "registration_requests.submit": ("Submit a registration request", "registration_requests"),
    "registration_requests.update": ("Update a registration request", "registration_requests"),
    "registration_requests.delete": ("Delete a registration request", "registration_requests"),
    "registration_requests.approve": ("Approve or reject a registration request", "registration_requests"),
    "kyc.read": ("View KYC submissions and review history", "kyc"),
    "kyc.review": ("Approve, reject, or request more information for KYC", "kyc"),
    "referrals.read": ("View referral records and metrics", "referrals"),
    "referrals.create": ("Create referral records", "referrals"),
    "referrals.update": ("Update referral attribution and status", "referrals"),
    "referrals.delete": ("Delete referral records", "referrals"),
    "batches.read": ("View course batches and schedules", "batches"),
    "batches.create": ("Create course batches", "batches"),
    "batches.update": ("Update batches, schedules, and enrolments", "batches"),
    "batches.delete": ("Delete course batches", "batches"),
    "videos.read": ("View video assets and categories", "videos"),
    "videos.create": ("Create video assets and categories", "videos"),
    "videos.update": ("Update video assets and categories", "videos"),
    "videos.delete": ("Delete video assets and categories", "videos"),
    "email_provisioning.read": ("View official mailbox requests", "email_provisioning"),
    "email_provisioning.create": ("Create official mailbox requests", "email_provisioning"),
    "email_provisioning.update": ("Update mailbox request records", "email_provisioning"),
    "email_provisioning.delete": ("Delete mailbox request records", "email_provisioning"),
    "email_provisioning.approve": ("Approve official mailbox requests", "email_provisioning"),
    "email_provisioning.provision": ("Mark a mailbox as provisioned by the provider", "email_provisioning"),
    "staff.dashboard.read": ("View Staff workspace dashboard metrics", "staff_dashboard"),
    "course_requests.read": ("View all student course access requests", "course_requests"),
    "course_requests.review": ("Review student course access requests", "course_requests"),
    "rewards.award": ("Award verified stars to students", "rewards"),
    "rewards.tiers.read": ("View student reward tiers", "rewards"),
    "rewards.tiers.manage": ("Create and manage student reward tiers", "rewards"),
    "quizzes.read": ("View and monitor quizzes for assigned courses", "quizzes"),
    "quizzes.manage": ("Create and manage quizzes for assigned courses", "quizzes"),
    "quizzes.rewards.manage": ("Configure quiz completion star rewards", "rewards"),
}


class Command(BaseCommand):
    help = "Create Admin Operations permission catalogue entries. Does not grant them to any role."

    def handle(self, *args, **options):
        created = 0
        for code, (name, module) in PERMISSIONS.items():
            _, was_created = Permission.objects.update_or_create(
                code=code,
                defaults={"name": name, "module": module, "description": name},
            )
            created += int(was_created)
        self.stdout.write(self.style.SUCCESS(
            f"Admin Operations permissions synchronized: {len(PERMISSIONS)} total, {created} created."
        ))
        self.stdout.write(
            "No role grants were changed. A Superuser must assign the required codes to Admin roles."
        )
