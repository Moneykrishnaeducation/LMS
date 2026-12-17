# LMS Backend Hardening Change Log

Branch: `fix/backend-hardening`

This change set addresses high-risk backend authorization, data-integrity, and secret-handling defects identified during the backend review. It is a hardening pass, not a claim that every integration or business workflow in the repository is complete.

## Security and correctness fixes

### Authentication and account management
- Prevented self-service profile updates from changing role, staff, superuser, active, or verification flags.
- Restricted account creation and role administration to administrators and authorized support staff.
- Restricted instructors to their own learner records rather than allowing the Django `is_staff` flag to expose every user.
- Restricted user-session visibility to the owner and account managers; users cannot create sessions for another account.
- Added scoped throttling to login, password-reset, and OTP verification endpoints.
- Changed password-reset responses to reduce account enumeration.
- Stopped writing new plaintext OTP values to reset and 2FA challenge rows.
- Added `python manage.py clear_plaintext_otps` to erase legacy plaintext OTP values while preserving hashes.

### Role-based access and learner records
- Added a dedicated `IsAccountManager` permission for account provisioning and sensitive staff operations.
- Changed generic queryset scoping so instructors do not receive global staff access by default.
- Scoped instructor access to their own courses, enrollments, assignments, attendance, certificates, reviews, student notes, and live-class participants.
- Restricted KYC approval/rejection and student verification review fields to account managers.
- Prevented learners from changing their own verification status or administrative review notes.

### Courses, enrollments, assignments, and quizzes
- Prevented learners from changing enrollment status, progress, completion timestamps, payment order IDs, or expiry metadata.
- Prevented enrollment reassignment after creation.
- Blocked self-enrollment into unpublished/unapproved courses and paid courses without a verified payment flow.
- Required enrollment before assignment submission and live-class participation; enforced assignment deadlines and a 20 MB per-file upload limit.
- Prevented learners from forging assignment grades, feedback, status, or submission ownership.
- Hid quiz answer keys and explanations from learner-facing quiz responses.
- Required authentication and enrollment to submit quizzes, removed the fallback that accepted a client-supplied student ID, and enforced configured attempt limits.

### Live classes, messaging, attendance, and certificates
- Required course enrollment before live-class registration, joining, and recording access.
- Restricted participant creation and management to the class host or authorized staff.
- Scoped attendance sessions and records to the relevant instructor or learner.
- Scoped conversations and messages to recorded senders/recipients; instructor accounts no longer receive global message access.
- Hid meeting URLs/passwords and embedded recording metadata from users who are not registered for a live class; the direct recording endpoint now requires course enrollment.
- Removed student email addresses from public certificate verification responses and restricted certificate record creation/editing to account managers.
- Restricted global audit logs, reports, staff dashboards, and notification broadcasting to account managers.

### Production configuration
- Removed the weak default database password.
- Production startup now rejects empty or known placeholder database passwords.
- Added configurable HTTPS redirect, proxy HTTPS recognition, secure session/CSRF cookies, HSTS, content-type protection, and referrer policy settings.
- Added configurable API throttle rates.

## Required deployment actions

1. Set a strong `DB_PASSWORD` and `SECRET_KEY` in the production environment.
2. Configure `CSRF_TRUSTED_ORIGINS` with the exact HTTPS frontend/backend origins.
3. Ensure the IIS/reverse proxy overwrites `X-Forwarded-Proto` correctly before relying on Django's proxy HTTPS setting.
4. Review `SECURE_SSL_REDIRECT` and HSTS settings against every production hostname and subdomain.
5. After deploying the code, run:
   ```powershell
   python manage.py clear_plaintext_otps
   ```
6. Run the backend test suite and Django system checks in the deployment/test environment.

## Known incomplete areas

- The payment, membership, subscription, and coupon applications are not yet fully wired into the versioned API. Paid self-enrollment is therefore blocked rather than trusting a client-supplied order ID. A verified payment-to-enrollment workflow still needs implementation.
- Legacy conversation records do not contain a normalized participant relation. Access is now based on sender/recipient metadata stored in message JSON. A future schema migration should introduce a proper participant table or many-to-many relation and backfill existing conversations.
- This repository review environment did not provide a runnable PostgreSQL-backed test environment. Regression tests were added/updated, but the suite has not been executed here.
- File upload validation should be expanded to verify MIME type and file signatures, not only size and filename extension.
- The backend still needs a complete end-to-end review of payment webhooks, email delivery, Zoom webhook replay/idempotency, and production infrastructure configuration.

## Regression tests added or updated

- Profile self-escalation is rejected.
- Learners cannot self-complete enrollments or enroll in paid courses using an arbitrary order ID.
- Quiz answers are not exposed in learner responses; anonymous quiz submissions are rejected.
- Unenrolled users cannot register for or join live classes.
