# Admin Backend / Database Handoff

**Target branch:** `feature/eight-app-backend-restructure`  
**Backend:** Django 5.x + Django REST Framework + SimpleJWT  
**Database:** PostgreSQL  
**API base:** `/api/v1/`  
**Scope:** Admin backend and database contract. No frontend implementation is included in this document.

> This is an integration handoff based on the current backend source and route configuration. It distinguishes mounted APIs from recommended additions; it does not claim that every Admin screen or workflow is complete. The frontend team should integrate only the mounted endpoints listed as current and treat planned endpoints as unavailable until backend implementation is merged.

## 1. Admin product scope

Admin workspace modules:

1. Admin dashboard and reports
2. Direct login / account administration
3. Staff and student directory
4. New-user application and approval workflow
5. KYC verification
6. Courses, categories, sections, lessons and video library
7. Quiz centre and attempts/results
8. Live sessions, meeting links, attendance and recordings
9. Student referrals and conversion monitoring
10. Query/support centre
11. Assignment monitoring and grading
12. Course completion and certificate monitoring
13. Official email account provisioning requests
14. Audit log and notification centre

Admin is not the Superuser role. Superuser retains platform-level control, including critical role/permission assignment and configuration. Admin access should be granular and explicitly permission-gated.

## 2. Authentication contract

The backend issues JWTs in HttpOnly cookies; the frontend must not read or store access/refresh token values in JavaScript storage. Successful password and 2FA logins create a database-backed session; access JWTs are checked against that session on every request, and refresh rotation updates the stored refresh-token hash.

### Login bootstrap
- `GET /api/v1/auth/csrf/` — obtain CSRF cookie before a state-changing request.
- `POST /api/v1/auth/login/` — authenticate.
- `POST /api/v1/auth/refresh/` — rotate/refresh the session when needed.
- `POST /api/v1/auth/logout/` — revoke/logout.
- `GET /api/v1/roles-permissions/me/` — resolve current role and permission codes.

For cookie-authenticated POST/PATCH/PUT/DELETE requests:
- Send credentials (`withCredentials: true`).
- Send the CSRF cookie value in the `X-CSRFToken` header.
- Treat `401` as unauthenticated/session revoked; treat `403` as authenticated but forbidden (do not automatically log out on every 403).
- Use `GET /api/v1/auth/sessions/` for the login-session table and `POST /api/v1/auth/sessions/{id}/revoke/` for revocation. Do not attempt to read token hashes; they are intentionally excluded from the API.
- Never trust a role value sent by the browser.
- Tokens issued before database-backed session tracking was added do not contain a session ID. They remain valid until access-token expiry; a valid legacy refresh token is upgraded to a tracked session on its next refresh.

### Role response example
```json
{
  "user_id": 42,
  "email": "admin@example.com",
  "role": "admin",
  "roles": ["admin"],
  "permissions": ["courses.read", "courses.update", "students.read"],
  "is_staff": false,
  "is_superuser": false
}
```

The exact permission codes depend on the seeded role-permission records. The backend currently resolves role and permission codes through `roles_permissions`.

## 3. Current mounted Admin-related APIs

All paths below are relative to `/api/v1/`.

| Module | Current endpoint(s) | Notes |
|---|---|---|
| Admin dashboard | `GET analytics/dashboard/` | Admin-only KPI/telemetry endpoint |
| Analytics reports | `GET analytics/reports/` | Admin analytics report |
| Daily analytics | `GET analytics/daily/` | Admin CRUD viewset; verify whether writes should be restricted to Superuser/system |
| Activity logs | `GET analytics/activity-logs/` | Read-only activity log viewset; inspect role scope before exposing |
| Audit logs | `audit-logs/` | Admin audit-log routes are mounted; use pagination |
| Admin profiles | `admin-panel/profiles/` | Admin profile viewset |
| Login activity | `audit-logs/` | Includes `USER_LOGIN_SUCCESS`, `USER_LOGIN_FAILED`, `USER_LOGIN_2FA_CHALLENGE`, and `USER_LOGOUT` audit events |
| Login sessions | `auth/sessions/` | Admins can list all tracked sessions; ordinary users see only their own sessions. Session token hashes are never returned |
| Revoke a login session | `POST auth/sessions/{id}/revoke/` | Owner can revoke their own session; Admin can revoke any session. Session-bound access and refresh tokens are rejected after revocation |
| Roles | `roles-permissions/roles/` | Role catalogue; role writes should be Superuser-only |
| Permissions | `roles-permissions/permissions/` | Permission catalogue; permission writes should be Superuser-only |
| Role permissions | `roles-permissions/role-permissions/` | Role-to-permission assignments; Superuser-only recommended |
| User roles | `roles-permissions/user-roles/` | Role assignment; Superuser-only recommended |
| My permissions | `roles-permissions/me/` | Current user's resolved access |
| Users/accounts | `accounts/` | User/profile/account routes; check per-action permissions |
| Student profiles | `students/student-profiles/` | Admin/staff account manager can list/manage; staff scoping applies |
| KYC | `students/verifications/` | Student verification viewset |
| Courses/categories | `courses/courses/`, `courses/categories/` | Course/category CRUD and moderation |
| Lesson sections/lessons | `lessons/sections/`, `lessons/lessons/` | Lesson structure currently stored inside Course.sections JSON |
| Upload | `courses/upload/`, `lessons/upload/` | Multipart upload; current extension/size allowlists apply |
| Enrollments | `enrollments/` | Enrollment routes |
| Learning progress | `learning-progress/` | Progress routes |
| Assignments | `assignments/` | Assignment and submission routes |
| Quizzes | `quizzes/` | Quiz and attempt routes |
| Certificates | `certificates/` | Certificate routes |
| Live classes | `live-classes/live-classes/` | LiveClass viewset; Zoom integration configured |
| Meeting aliases | `meetings/` | Create/list/detail/update/delete/start/end/join/participants/recording |
| Attendance | `attendance/` | Attendance routes |
| Support | `support/` | Support ticket routes; verify staff/admin list visibility and assignment workflow |
| Notifications | `notifications/` | Notification routes |
| Email marketing | `email-marketing/` | Campaign/template functionality; not the same as creating corporate mailboxes |

### Query conventions
- Use pagination; default DRF page size is 20. Course list supports `page_size` up to 100.
- Course listing supports search and filters such as `approval_status`, `category`, `level`, `status`, and `instructor`.
- Student profiles support `search` and `status`.
- Preserve backend response envelopes; some endpoints return DRF paginated objects (`count`, `next`, `previous`, `results`) and others return direct objects.

## 4. Admin dashboard response contract

Current endpoint: `GET /api/v1/analytics/dashboard/?time_range=Last%2030%20Days`

Supported time range values in current code:
- `Today`
- `Last 7 Days`
- `Last 30 Days`
- `This Year`

The dashboard currently returns a telemetry payload containing summary metrics, time-series datasets, recent users, and top courses. Frontend must treat all counts as server-derived and must not calculate authorization from dashboard labels.

**Known data-quality caveat:** the existing revenue aggregation sums course list prices across enrollments; it is not a payment ledger and must not be displayed as collected/settled revenue. Label it as an estimated enrolled course value or hide it until payment transactions exist.

## 5. Video and lesson integration

Current lesson authoring is represented by Course → `sections` JSON → nested `lessons`. A lesson currently carries fields such as:
- `id`, `section_id`, `title`, `description`
- `lesson_type`
- `video_url`, `content`, `attachment_url`, `resources`
- `duration_seconds`, `sort_order`
- `is_preview`, `is_downloadable`, `is_published`

Video sources should be represented with an explicit source type rather than inferred only from the URL:
- `upload` — managed uploaded media
- `youtube` — YouTube video ID/URL
- `external` — approved external provider URL
- `hosted` — private/managed streaming provider

For the current schema, the lesson `video_url` is the playback reference. The upload endpoint returns `url`, `full_url`, `filename`, `size`, `file_type`, and `extension`. Do not assume that an uploaded video is private: the current media serving policy needs a dedicated lesson/video authorization check before private course media is used.

**Recommended database evolution (backend work required):**
- Normalize `Course.sections` and nested lessons into `course_sections` and `lessons` tables.
- Add `video_assets` with source type, provider, provider asset ID, storage key, duration, MIME type, visibility, processing state, and uploader.
- Add explicit course/batch/lesson access grants where access differs from enrollment defaults.
- Keep a migration/backfill path from existing JSON lessons; do not drop JSON until data is verified.

## 6. Admin-only permissions matrix

This is the recommended target policy. Enforce it in DRF permissions and queryset scoping; frontend route guards are only presentation.

| Capability | Superuser | Admin | Staff | Student |
|---|---:|---:|---:|---:|
| View operational dashboard | Yes | Yes | Scoped dashboard | Own learning dashboard |
| Manage staff/student accounts | Yes | Granted scope | Assigned tasks only | Own profile |
| Approve KYC | Yes | Yes, if granted | No by default | Submit/view own |
| Create/edit courses and lessons | Yes | Yes, if granted | Assigned courses only | No |
| Publish/archive courses | Yes | Yes, if granted | No by default | No |
| Upload/manage videos | Yes | Yes, if granted | Assigned courses only | Watch allowed lessons |
| Manage quizzes/assignments | Yes | Yes, if granted | Assigned courses only | Attempt/submit |
| Create live sessions | Yes | Yes, if granted | Assigned courses only | Join permitted sessions |
| View referrals | Yes | Yes, if granted | Assigned cohort only | Own referral status |
| Manage support tickets | Yes | Yes | Assigned tickets | Own tickets |
| Issue/revoke certificates | Yes | Yes, if granted | Recommend/review only | View own |
| Manage roles/permissions | Yes | No | No | No |
| System-wide configuration | Yes | No | No | No |
| View audit logs | Yes | Yes, read-only if granted | No | No |

Do not implement "75% edit" or "30% edit" as arbitrary percentages. Use explicit permission codes (for example `courses.update`, `courses.publish`, `kyc.review`, `users.deactivate`) and object-level scope (assigned course, assigned ticket, own student record).

## 7. Newly implemented Admin Operations APIs

The new Django app is mounted at \`/api/v1/admin-operations/\`. These routes are implemented in this branch and backed by the new \`admin_operations\` migration.

| Feature | Endpoint(s) | Notes |
|---|---|---|
| Admin operations dashboard | \`GET dashboard/\` | Counts registration requests, pending KYC, referrals, active batches, upcoming batch sessions, video processing states, and pending mailbox requests |
| New-user requests | \`GET/POST registration-requests/\`; \`GET/PATCH/DELETE registration-requests/{id}/\` | Public POST is enabled for the application form; status and reviewer fields are server-controlled |
| Registration review | \`POST registration-requests/{id}/mark_under_review/\`; \`POST .../{id}/approve/\`; \`POST .../{id}/reject/\` | Approval updates the request status; it does not automatically create a login account |
| Referral monitoring | CRUD \`referrals/\`; \`GET referrals/summary/\` | Stores referrer/referred IDs, code, source, course attribution, status and conversion time; self-referrals are rejected |
| Course batches | CRUD \`batches/\` | Course ID is validated against the existing Course table |
| Batch timings | CRUD \`batch-schedules/\` | Timezone-aware start/end, recurrence rule, instructor, provider and meeting URL |
| Batch enrolments | CRUD \`batch-enrollments/\` | Validates student and batch IDs; enforces batch capacity and unique student/batch pairs |
| Video categories | CRUD \`video-categories/\` | Category metadata |
| Video library metadata | CRUD \`video-assets/\` | Tracks source type, provider ID, storage key, course/lesson, duration, MIME type, visibility and processing state |
| Official mailbox requests | CRUD \`email-provisioning-requests/\` | Request, approve, reject and mark provisioned with provider reference |
| KYC queue | \`GET kyc-submissions/\`; \`GET kyc-submissions/{id}/\`; \`POST kyc-submissions/{id}/review/\` | Review updates the existing StudentVerification status and appends a KYC review event |
| KYC review history | \`GET kyc-review-events/\` | Read-only, append-only review history |

### Admin Operations permissions

Run this command after deploying the code and applying migrations:

\`python manage.py seed_admin_operations_permissions\`

It creates the permission catalogue records only. It deliberately does not grant permissions to roles. A Superuser must assign the required codes to each Admin role in the existing Roles & Permissions module.

Permission groups:
- \`admin_operations.dashboard.read\`
- \`registration_requests.read\`, \`registration_requests.submit\`, \`registration_requests.update\`, \`registration_requests.delete\`, \`registration_requests.approve\`
- \`kyc.read\`, \`kyc.review\`
- \`referrals.read\`, \`referrals.create\`, \`referrals.update\`, \`referrals.delete\`
- \`batches.read\`, \`batches.create\`, \`batches.update\`, \`batches.delete\`
- \`videos.read\`, \`videos.create\`, \`videos.update\`, \`videos.delete\`
- \`email_provisioning.read\`, \`email_provisioning.create\`, \`email_provisioning.update\`, \`email_provisioning.delete\`, \`email_provisioning.approve\`, \`email_provisioning.provision\`

The new permission class does not use the legacy \`is_admin_user()\` override: only Django Superusers bypass the explicit permission-code check. This keeps Admin separate from Superuser.

### Integration boundaries / not automated yet

- Registration approval changes the request state but does not create a User account or send an invitation. Use the existing account provisioning flow after approval.
- Mailbox provisioning is a tracked approval workflow only. No Google Workspace, Microsoft 365 or other provider API credentials/integration are configured; the provider creates the mailbox and the Admin records its external reference.
- Video asset records are metadata. Use the existing course/lesson upload endpoints to upload files, then store the returned storage reference. This change does not replace the existing media authorization/streaming implementation.
- Batch schedules are separate from existing Zoom LiveClass records. They do not create Zoom/Google Meet meetings or recordings automatically. Existing Zoom meeting and recording endpoints remain the integration for live classes.
- The existing quizzes, assignments, support tickets, attendance, certificates, course catalogue, student/staff directories and live Zoom workflows remain in their current apps and routes listed in Section 3.
- Login events and session management are available through the existing `audit-logs/` and `auth/sessions/` routes; login and 2FA success now create tracked sessions, and revocation invalidates session-bound access and refresh tokens.
- Existing database references in the new app are scalar IDs rather than foreign keys to legacy apps. The consolidated legacy apps have no migration history in this branch; avoiding cross-app FK dependencies lets this app migrate independently without attempting to recreate existing tables. Serializer validation checks key course, student and batch references. A later schema-normalization project can add true FK constraints after baseline migrations for the legacy apps are safely established.

### Example write payloads

\`\`\`json
{
  "first_name": "Asha",
  "last_name": "Kumar",
  "email": "asha@example.com",
  "phone": "+91XXXXXXXXXX",
  "requested_role": "student",
  "course_id": 42,
  "message": "I would like to join the next batch."
}
\`\`\`

\`\`\`json
{
  "course_id": 42,
  "name": "January 2027 Batch",
  "code": "JAN-2027-42",
  "instructor_user_id": 17,
  "starts_on": "2027-01-05",
  "ends_on": "2027-04-30",
  "timezone": "Asia/Kolkata",
  "capacity": 35,
  "status": "scheduled"
}
\`\`\`

\`\`\`json
{
  "batch_id": 8,
  "title": "Week 1 - Live Class",
  "starts_at": "2027-01-06T10:00:00+05:30",
  "ends_at": "2027-01-06T11:00:00+05:30",
  "timezone": "Asia/Kolkata",
  "meeting_provider": "zoom",
  "meeting_url": "https://example.invalid/meeting"
}
\`\`\`

\`\`\`json
{
  "title": "Introduction to Markets",
  "category_id": 3,
  "course_id": 42,
  "source_type": "upload",
  "storage_key": "course-media/42/intro.mp4",
  "mime_type": "video/mp4",
  "file_size": 125000000,
  "duration_seconds": 900,
  "visibility": "enrolled",
  "processing_status": "ready"
}
\`\`\`

\`\`\`json
{
  "requested_email": "asha.kumar@company.example",
  "display_name": "Asha Kumar",
  "provider": "google_workspace",
  "department": "Student Support",
  "reason": "Official support mailbox"
}
\`\`\`

KYC review payload:

\`\`\`json
{
  "decision": "needs_info",
  "notes": "Please upload a clearer address proof."
}
\`\`\`

Use the actual upload response's storage reference in \`storage_key\`; do not invent a key or send a local file path. All timestamps should include an explicit UTC offset. \`needs_info\` keeps the submission pending and records the review note/event so it can be reviewed again.

## 8. Required response and error conventions

Recommended standard success envelope for new endpoints:

```json
{
  "success": true,
  "message": "Request approved.",
  "data": {
    "id": 123,
    "status": "approved"
  }
}
```

Recommended validation error:

```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": {
    "email": ["A valid email address is required."]
  }
}
```

HTTP semantics:
- `200` read/update/action success
- `201` created
- `204` successful delete with no body
- `400` invalid input/state transition
- `401` missing/invalid authentication
- `403` authenticated but insufficient permission
- `404` missing or out-of-scope resource (avoid leaking private object existence)
- `409` duplicate/conflicting workflow state
- `429` rate limited

## 9. Database and migration guidance

PostgreSQL is the configured database. Django migrations are the source of truth; do not manually alter production tables.

Before each backend release:
1. Review model and migration diffs.
2. Run `python manage.py makemigrations --check --dry-run`.
3. Run `python manage.py migrate --plan`.
4. Apply migrations to a disposable/staging PostgreSQL database.
5. Run `python manage.py check` and the relevant test suite.
6. Verify rollback/restore procedures before production rollout.

Admin Operations migration and setup:
1. Apply the new app migration with `python manage.py migrate admin_operations` (or the normal deployment `python manage.py migrate`).
2. Create the permission catalogue with `python manage.py seed_admin_operations_permissions`.
3. Have a Superuser assign the required permission codes to the intended Admin roles.
4. Run `python manage.py test apps.admin_operations` and the existing backend suite against a disposable PostgreSQL database.

The new app migration is independent of legacy app migrations and creates only its own `admin_*` tables. It has not been executed against any hosted or production database by this repository change.

Existing schema caveats:
- Course sections and lessons are nested JSON, not relational lesson rows.
- `LessonProgress.lesson_id` is not a foreign key to a lesson model.
- KYC documents and assignment submissions are sensitive; enforce private storage and per-object authorization.
- Referral, batch schedule, mailbox provisioning, and registration request workflows need explicit relational models if not already present elsewhere in the codebase.
- Avoid storing mailbox passwords, raw authentication tokens, or unnecessary KYC document values in logs.

## 10. Frontend integration checklist

- [ ] Bootstrap CSRF and authenticate using the cookie session.
- [ ] Call `roles-permissions/me/` after login and use returned permissions to render navigation/actions.
- [ ] Use mounted APIs only; the new Admin Operations routes are under `/api/v1/admin-operations/`.
- [ ] Implement loading, empty, validation, forbidden, unauthenticated, and server-error states separately.
- [ ] Keep 403 distinct from 401.
- [ ] Use server pagination and filters; do not fetch all users/courses to filter in the browser.
- [ ] Do not expose KYC files through public URLs.
- [ ] Render video only when the backend grants access to the lesson.
- [ ] Use timezone-aware ISO timestamps for class schedules.
- [ ] Treat Zoom recording as asynchronous: show pending/processing/ready/failed states.
- [ ] Do not display enrollment list-price sums as realized revenue.
- [ ] Do not build UI against the planned APIs in Section 7 until they are implemented.

## 11. Backend acceptance criteria

- Every Admin endpoint requires authentication and a specific permission.
- Staff queries are scoped to assigned courses/students/tickets; students are scoped to their own records.
- Superuser-only operations cannot be performed by Admin.
- Every sensitive create/update/delete/approval action writes an audit event.
- KYC and assignment files require authenticated, object-level access checks.
- Video playback checks enrollment/explicit access and publication state.
- New-user, KYC, support, referral, certificate, and email-provisioning workflows have explicit state transitions.
- All new schema changes ship with migrations and tests.
- API examples and response shapes are verified against running tests before frontend handoff.



## 10. Staff and Student portal backend contract (2026-12-24)

The Staff and Student workflows extend the existing Admin Operations app. They do not create a second course catalogue or duplicate student accounts. Admin/Superuser-managed courses remain the source of truth.

### Staff workspace

- Dashboard and reports: use existing analytics and operational dashboard routes; dashboard aggregates for staff should be permission-scoped before exposing system-wide figures.
- Course and lesson catalogue: use existing `courses/` and `lessons/` routes. Staff visibility/editing must remain constrained by assigned course and explicit role permissions.
- Student request monitor: `GET /api/v1/admin-operations/course-requests/` requires `course_requests.read`.
- Review student request: `POST /api/v1/admin-operations/course-requests/{id}/review/` requires `course_requests.review`; decisions: `approved`, `rejected`, `needs_info`, `under_review`. Approval creates/reactivates an existing Enrollment row for the requested course.
- Student details/progress: use existing `students/student-profiles/`, `enrollments/`, and `learning-progress/` endpoints with object-level scope.
- Assignments and quiz monitoring: existing `assignments/` and `quizzes/` routes; grade/review permissions must be assigned explicitly.
- Zoom live sessions and attendance: existing `live-classes/`, `meetings/`, and `attendance/` routes. Batch schedules are planning metadata and do not replace Zoom sessions.
- Query centre: existing `support/` routes. Staff should see assigned tickets unless granted broader support access.
- Referral monitor: existing `admin-operations/referrals/` and `referrals/summary/`.
- Official mailbox monitor: `admin-operations/email-provisioning-requests/`; provider provisioning remains a manual/external step.
- Staff profile: use existing staff profile/account endpoints; employee code and account identity fields remain administrator-controlled.

### Student workspace

- Landing/query form: public registration intake remains `POST /api/v1/admin-operations/registration-requests/`; it is not a course access grant.
- Login/forgot password: existing cookie-backed authentication and password-reset routes.
- Dashboard and enrolled courses: existing student dashboard, `enrollments/`, and `learning-progress/` APIs.
- Request a course: `POST /api/v1/admin-operations/course-requests/` with `course_id` and optional `message`. The student sees only their own requests. Only published courses may be requested; duplicate active requests are prevented.
- My requests: `GET /api/v1/admin-operations/course-requests/`; optional `?status=pending`.
- Course access is granted only after a staff/admin reviewer approves the request; the approval action creates/reactivates an enrollment. Frontend hiding alone is not an access control.
- Stars/rewards: `GET /api/v1/admin-operations/students/stars/` returns a ledger-derived balance and recent transactions. Staff award endpoint: `POST /api/v1/admin-operations/staff/stars/award/` requires `rewards.award`, a positive `points_delta`, and a unique `idempotency_key`.
- KYC, certificate, assignment, quiz, support, live session, notifications and official mail use the existing domain routes documented above. Student profile updates must not allow changes to login email, student code, role, or account status.

### Example requests

Course access request:
```json
{ "course_id": 42, "message": "I would like to join this course." }
```

Staff review:
```json
{ "decision": "approved", "reason": "Eligibility verified." }
```

Award stars:
```json
{
  "student_user_id": 123,
  "points_delta": 10,
  "source": "quiz_completion",
  "source_reference": "attempt-901",
  "idempotency_key": "quiz-attempt-901-award",
  "description": "Completed the weekly trading quiz."
}
```

### New migration and permissions

- Migration: `apps.admin_operations.0002_staff_student_workflows`.
- Run `python manage.py migrate` after backing up and validating the database.
- Run `python manage.py seed_admin_operations_permissions` to synchronize the permission catalogue.
- Assign `course_requests.read` and `course_requests.review` to the appropriate Staff/Admin roles; assign `rewards.award` only to authorized staff/admin roles. The command does not grant permissions.
- New workflow tables use scalar IDs for legacy User/Course references to avoid unsafe cross-app migration dependencies. Application validation checks course/account references; a future migration-baseline project can introduce foreign keys.

### Scope boundaries

This update adds course-request review and a star transaction ledger. It does not claim to implement automatic Google Workspace/Microsoft 365 mailbox creation, Zoom meeting creation, private video streaming authorization, payment processing, automated referral reward issuance, or complete lesson JSON normalization. Existing quiz, assignment, support, attendance, certificates and notification implementations remain the source for those workflows.


## 11. Extended Student and Staff backend workflows

Additional backend-only changes:

- Premium lesson responses now set `is_locked` and remove protected `video_url`, `attachment_url`, `resources`, and `content` for non-enrolled users. Preview lessons and free courses remain visible. Staff/Admin access is preserved.
- Uploaded course video media under `uploads/videos/` is checked at the media-serving endpoint. Access is allowed only when the video is linked to a preview/free lesson, the user is enrolled in the course, or the user is Staff/Admin. Unlinked uploaded video paths are denied.
- Student referral center:
  - `GET /api/v1/admin-operations/students/referrals/` lists the authenticated student's own referrals.
  - `POST /api/v1/admin-operations/students/referrals/` accepts `{"referred_email":"newstudent@example.com"}`, generates a referral code and prevents self-referral, existing-account referrals, and duplicate email referrals.
- Referral reward configuration: Staff/Admin sets `reward_points` on a referral and transitions it to `rewarded`. The backend atomically creates one `StarTransaction` ledger entry. A positive reward amount is required; idempotency key `referral-{id}-reward` prevents duplicate payouts.
- Migration: `apps.admin_operations.0003_referral_star_rewards` adds `reward_points` to the referral table.

### Current limitations and integration notes

- Referral code generation and tracking records are implemented; automatic referral-code attribution during public registration still requires connecting the registration intake/approval flow to the referral code.
- Premium lesson payload filtering protects API responses. Local uploaded video streaming is also gated at the media endpoint; external YouTube/third-party URLs require provider-level privacy settings because Django cannot secure a public URL hosted elsewhere.
- Stars are an auditable ledger; premium tier thresholds/redemption policy still need product decisions and are not automatically inferred from the current star balance.
- The update remains backend/database only. No frontend files were changed and no production migration was run.


## 12. Staff dashboard, Student dashboard and referral rewards

- Staff dashboard: `GET /api/v1/admin-operations/staff/dashboard/` requires `staff.dashboard.read` (Admin/Superuser bypass). Metrics are scoped to courses taught by or actively assigned to the requesting staff member, assigned support tickets, and their notifications. Pending course-request totals are included only when the requester also has `course_requests.read`.
- Student dashboard: existing `GET /api/v1/students/dashboard/` now also returns `pending_course_requests`, `referrals_count`, `star_balance`, and `unread_notifications` inside `stats`.
- Student referral center:
  - `GET /api/v1/admin-operations/students/referrals/`
  - `POST /api/v1/admin-operations/students/referrals/` with `{"referred_email":"newstudent@example.com"}`
- Referral rewards: Admin/Staff with referral update permission configures `reward_points` and changes the referral status to `rewarded`. The backend issues the star ledger transaction in the same database transaction.
- Premium lesson access: lesson/section API responses remove protected media URLs for non-enrolled users; media requests for local course video uploads are also checked against preview/free status or active enrollment.

### Database migration sequence

```bash
python manage.py migrate
python manage.py seed_admin_operations_permissions
```

New migrations:
- `0002_staff_student_workflows`: course access request and star ledger tables.
- `0003_referral_star_rewards`: configurable referral reward points.

After seeding, explicitly assign `staff.dashboard.read`, `course_requests.read`, `course_requests.review`, `rewards.award`, and the existing `referrals.*` permissions to the intended Staff/Admin roles. Permission seeding does not grant access.


- Student official mailbox requests:
  - `GET /api/v1/admin-operations/students/official-mail-requests/` lists only the authenticated student's requests.
  - `POST /api/v1/admin-operations/students/official-mail-requests/` accepts `requested_email`, optional `display_name`, `provider` (`google_workspace` or `microsoft_365`), `department`, and `reason`.
  - Student identity, requester ID, approval state and provisioning metadata are server-controlled. Admin/Staff continue to monitor and review requests through `email-provisioning-requests/`.


### Referral registration attribution

The public registration request endpoint accepts an optional `referral_code` alongside the existing applicant fields. The backend validates the code, checks the referred email and prevents self/duplicate attribution. When Admin approves the registration request, the matching referral moves from `created` to `registered`; when the registration request is rejected, the referral is marked `rejected`. This tracks registration-intake attribution. Account provisioning and course-enrolment conversion remain separate workflow steps.

Migration:
- `0004_registration_referral_attribution`: adds `referral_code` to `admin_registration_requests`.


### Premium student reward tiers

Premium status is threshold-configurable rather than hard-coded to an arbitrary number of stars.

- Admin manages tiers through `GET/POST/PATCH/DELETE /api/v1/admin-operations/reward-tiers/`.
- Read access requires `rewards.tiers.read`; changes require `rewards.tiers.manage`.
- Each tier has a unique code, name, minimum star balance, benefits JSON, active flag and display order. Minimum star thresholds must be unique.
- Student status: `GET /api/v1/admin-operations/students/rewards/` returns current tier, next tier and stars remaining to reach it.
- Existing `GET /api/v1/students/dashboard/` includes `premium_tier`, `reward_tier`, `next_reward_tier` and `stars_to_next_tier`.
- Admin must configure tier thresholds and benefits; no default threshold or benefit is invented.

Migration:
- `0005_reward_tiers`: creates `admin_reward_tiers`.


### Student profile and identity protection

- Students can update their own profile through the existing `/api/v1/students/student-profiles/{id}/` PATCH/PUT endpoint.
- Student profile ownership, Student Code, account email, account status and registration source are server-controlled/read-only.
- Students can update their learning/profile fields; Staff/Admin can manage student records under the existing role permissions.
- Students can update general personal/profile information through `/api/v1/auth/me/`; self-service changes to the login email are rejected. Email changes require an administrator-controlled process.


The Staff dashboard also exposes assigned-course count, average student progress and pending KYC review count. KYC totals are returned only to users with `kyc.read` or Admin/Superuser access.


### Quiz & Play star rewards

- Admin configures quiz reward rules through `/api/v1/admin-operations/quiz-star-reward-rules/` (permission: `quizzes.rewards.manage`).
- Each rule links to one existing quiz, sets a positive star award, minimum score percentage, active flag, and whether the reward is once per student or per successful attempt.
- When a student passes and meets the configured threshold, the quiz submission API credits the star ledger and creates a student notification.
- The quiz submission response includes `stars_awarded`.
- No fixed reward amount is assumed; Admin configures the value for each quiz.

Migration:
- `0006_quiz_star_reward_rules`: creates `admin_quiz_star_reward_rules`.

The Student reward status and dashboard also return `is_premium`, computed from the active reward tier threshold. A zero-star base tier is treated as Standard; premium thresholds are defined by Admin.

Staff quiz authoring and monitoring is permission-scoped: grant `quizzes.read` and `quizzes.manage` to the intended Staff roles. Staff can manage quizzes only for courses they teach or are actively assigned to. Students can read published quizzes and submit attempts only when enrolled; learner responses do not include answer keys or explanations.

Legacy Django `is_staff=True` accounts retain read-only quiz monitoring compatibility; quiz create/update/delete and question authoring still require `quizzes.manage`. Role-based Staff should receive `quizzes.read` for monitoring access.


**Media security note:** authenticated cookie-based requests for lesson-linked local videos are checked against course access. Anonymous direct media requests preserve legacy upload compatibility, while premium URLs are removed from anonymous/student API payloads. For strict protection against a previously leaked URL, move course videos to private object storage and issue short-lived signed playback URLs before production.

The Staff dashboard includes a pending-referral count when the requester has `referrals.read` (or Admin/Superuser access).
