# LMS Admin Guide

**Project:** LMS  
**Branch:** `feature/eight-app-backend-restructure`  
**Backend:** Django + Django REST Framework  
**Database:** PostgreSQL  
**API base:** `/api/v1/`

## 1. Purpose of the Admin role

The Admin workspace is for day-to-day LMS operations across students, staff, courses, learning activity, requests, assessments, referrals, support and reporting.

**Admin is not Superuser.** Admin access is controlled by explicit permission codes. Superuser retains platform-level control, including privileged role/permission assignment and system configuration. Do not grant broad permissions simply because a user has the Admin role.

## 2. Sign-in and access

The backend uses JWT authentication in HttpOnly cookies.

1. Call `GET /api/v1/auth/csrf/` before a state-changing request when using cookie authentication.
2. Sign in through `POST /api/v1/auth/login/`.
3. Send requests with browser credentials enabled.
4. For POST, PATCH, PUT and DELETE, send the CSRF cookie value in `X-CSRFToken`.
5. Resolve the signed-in user's role and permissions through `GET /api/v1/roles-permissions/me/`.
6. Use `POST /api/v1/auth/logout/` to sign out.

Do not store access or refresh tokens in localStorage/sessionStorage or trust a role supplied by the browser. A 401 means authentication is missing or invalid; a 403 means the user is authenticated but lacks permission.

## 3. Admin dashboard

The existing analytics dashboard is available at:

- `GET /api/v1/analytics/dashboard/`
- `GET /api/v1/analytics/reports/`
- `GET /api/v1/analytics/daily/`

The Admin Operations dashboard is:

- `GET /api/v1/admin-operations/dashboard/`

The analytics dashboard supports `Today`, `Last 7 Days`, `Last 30 Days` and `This Year` time ranges. Dashboard values must be treated as server-calculated values.

**Reporting caveat:** the legacy revenue aggregation sums course list prices across enrollments. It is not a payment ledger and must not be presented as money collected, settled revenue or profit. Label it as estimated enrolled course value or hide it until payment transactions are implemented.

## 4. Main Admin responsibilities

### 4.1 User and account management

Use the existing account and student profile APIs to search and manage users within the Admin's granted permissions.

Relevant routes include:

- `/api/v1/accounts/`
- `/api/v1/students/student-profiles/`
- `/api/v1/roles-permissions/me/`

Admin can manage only the actions and records allowed by its permission codes. Role and permission catalogue changes and privileged role assignments should remain Superuser-controlled.

### 4.2 Registration requests

Admin can monitor incoming applications and process the review workflow:

- `GET/POST /api/v1/admin-operations/registration-requests/`
- `GET/PATCH/DELETE /api/v1/admin-operations/registration-requests/{id}/`
- `POST /api/v1/admin-operations/registration-requests/{id}/mark_under_review/`
- `POST /api/v1/admin-operations/registration-requests/{id}/approve/`
- `POST /api/v1/admin-operations/registration-requests/{id}/reject/`

Approval updates the application status; it does **not** automatically create a login account or send an invitation. Complete account provisioning through the existing authorized account workflow after approval.

### 4.3 KYC review

- `GET /api/v1/admin-operations/kyc-submissions/`
- `GET /api/v1/admin-operations/kyc-submissions/{id}/`
- `POST /api/v1/admin-operations/kyc-submissions/{id}/review/`
- `GET /api/v1/admin-operations/kyc-review-events/`

Review decisions and notes are recorded in the review history. Handle identity documents as sensitive data and expose them only to authorized reviewers.

### 4.4 Courses, lessons and video library

Use the existing course and lesson endpoints:

- `/api/v1/courses/courses/`
- `/api/v1/courses/categories/`
- `/api/v1/lessons/sections/`
- `/api/v1/lessons/lessons/`
- `/api/v1/courses/upload/`
- `/api/v1/lessons/upload/`

Course sections and nested lessons are currently stored in the existing `Course.sections` JSON structure. Do not assume they are separate relational tables.

Admin Operations also provides video metadata management:

- `/api/v1/admin-operations/video-categories/`
- `/api/v1/admin-operations/video-assets/`

Video asset metadata does not itself upload or secure a video. Use the existing upload flow and store the returned reference. Private playback should use private storage and signed URLs; a publicly accessible third-party video URL cannot be protected by LMS role checks.

### 4.5 Course batches and schedules

- `/api/v1/admin-operations/batches/`
- `/api/v1/admin-operations/batch-schedules/`
- `/api/v1/admin-operations/batch-enrollments/`

These records organize course cohorts and schedules. Batch schedule records do not automatically create a Zoom or Google Meet event. Existing live-class and meeting APIs remain separate.

### 4.6 Enrolments, progress and completion

Existing routes include:

- `/api/v1/enrollments/`
- `/api/v1/learning-progress/`
- `/api/v1/certificates/`

Use these to monitor enrollment, learning progress and certificate status. Verify that a user is entitled to a course before granting access manually.

### 4.7 Quizzes and assignments

- `/api/v1/quizzes/`
- `/api/v1/assignments/`

Admin can monitor and manage assessments according to the relevant permissions. Quiz reward rules are configured separately:

- `/api/v1/admin-operations/quiz-star-reward-rules/`

A configured rule defines the quiz, star amount, minimum percentage, active state and whether the reward can be issued once per student. Rewards are credited through the star ledger after the qualifying quiz submission. Do not promise a reward unless the relevant rule is active and the student meets its conditions.

### 4.8 Referrals and reward tiers

- `/api/v1/admin-operations/referrals/`
- `/api/v1/admin-operations/referrals/summary/`
- `/api/v1/admin-operations/reward-tiers/`

Admin can monitor referral conversion and configure reward points/tier thresholds where granted. Referral reward points are credited to the student through the star transaction ledger when a referral is marked as rewarded. A reward is not a cash payout.

Reward tiers are configurable. No fixed premium thresholds should be assumed; configure the minimum star balance and benefit metadata before communicating tier benefits.

### 4.9 Official email provisioning requests

- `/api/v1/admin-operations/email-provisioning-requests/`

Admin can review, approve, reject and mark requests as provisioned, subject to permissions. This is a tracking workflow only. Google Workspace, Microsoft 365 or another mailbox provider is not automatically called by this endpoint. An authorized operator must create the mailbox with the provider and record its external reference.

### 4.10 Support, live sessions, certificates and notifications

Existing route groups include:

- `/api/v1/support/`
- `/api/v1/live-classes/live-classes/`
- `/api/v1/meetings/`
- `/api/v1/attendance/`
- `/api/v1/certificates/`
- `/api/v1/notifications/`

Use the permission-scoped APIs to monitor and resolve support, schedule or manage existing live classes, review attendance, monitor certificates and send/receive system notifications. Meeting creation and recordings depend on the existing provider integration and its deployment configuration.

## 5. Admin permission model

Permission codes are the security boundary. Examples include:

- `admin_operations.dashboard.read`
- `registration_requests.read`, `registration_requests.approve`
- `kyc.read`, `kyc.review`
- `referrals.read`, `referrals.update`
- `batches.read`, `batches.create`, `batches.update`
- `videos.read`, `videos.create`, `videos.update`
- `email_provisioning.read`, `email_provisioning.approve`, `email_provisioning.provision`
- `course_requests.read`, `course_requests.review`
- `rewards.tiers.read`, `rewards.tiers.manage`
- `quizzes.rewards.manage`

The permission seed command creates permission catalogue records; it does not grant them to Admin roles:

```bash
python manage.py seed_admin_operations_permissions
```

A Superuser must assign only the required permission codes to each Admin role. Backend queryset and object-level checks must remain enabled even if the frontend hides a menu item.

## 6. Audit and security responsibilities

- Review sensitive actions and audit records regularly.
- Do not share accounts or use a Student account to test Admin functionality.
- Do not expose KYC files, private media URLs, session tokens or personal data in logs.
- Revoke compromised sessions through the session-management API.
- Confirm the target record is in the Admin's permitted scope before changing it.
- Use staging and backups before schema or permission changes.

## 7. Deployment and maintenance

After reviewing migrations and taking the required database backup, deploy through the normal release process:

```bash
python manage.py migrate
python manage.py seed_admin_operations_permissions
python manage.py check
python manage.py test
```

Do not run production migrations manually without the release and backup process. The repository change does not mean hosted databases have already been migrated.

## 8. Current limitations

- Registration approval does not itself create a user account or send an invitation.
- Official mailbox provisioning is not connected to a mailbox provider.
- Batch schedules do not automatically create external meetings.
- Strict video protection requires private object storage and signed playback URLs.
- Payment checkout, settlement, refunds and a financial ledger are not implemented.
- Lesson sections and lessons remain nested in course JSON.

## 9. Admin operational checklist

- [ ] Confirm the signed-in account has the required Admin permissions.
- [ ] Review dashboard metrics and pending queues.
- [ ] Process registration and KYC requests with documented decisions.
- [ ] Verify course, batch, enrollment and schedule data.
- [ ] Monitor quizzes, assignments, progress and certificates.
- [ ] Review referral rewards and reward-tier configuration.
- [ ] Process mailbox requests through the external provider where required.
- [ ] Review support tickets, notifications and audit activity.
- [ ] Escalate Superuser-only or external integration tasks.
