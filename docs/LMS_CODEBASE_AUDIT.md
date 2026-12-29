# LMS Codebase Analysis and Audit

**Reviewed:** 2026-12-23
**Updated:** 2026-12-28
**Scope:** Repository source, configuration, API wiring, authentication, and existing project documentation. Actual `.env` values and production systems were not inspected. Initial migrations were generated and applied to the database selected by the local environment; no application records were inspected. Tests were not run. The backend example config had non-placeholder Zoom credentials; they were replaced with placeholders. Rotate them if they were active credentials.

## Executive summary

The project is a Django REST Framework API paired with a React/TypeScript single-page application. It has a wide LMS feature surface (accounts, courses, lessons, enrollments, quizzes, progress, assignments, certificates, live classes, messaging, reviews, analytics, and administration), but the implementation is uneven. Initial schema migrations are now generated and applied locally, while several modules and screens remain without corresponding API routes or functional payment models; course content is partly stored as nested JSON. Authentication now uses backend-issued HttpOnly JWT cookies with CSRF checks for state-changing requests; a dedicated Admin Operations app has also been added for registration intake, referrals, batches/schedules, video metadata, mailbox requests, and KYC review history. See the current [architecture documentation](LMS_BACKEND_FRONTEND_ARCHITECTURE.md) and [Admin frontend handoff](ADMIN_BACKEND_FRONTEND_HANDOFF.md) for verified flows and remaining integration caveats.

**Overall assessment:** several high-priority issues have been corrected in this working tree, including generated initial migrations, safer settings defaults, refresh revocation, provisioning token exposure, and private-media ownership checks. The media view's cookie fallback does not currently match the configured auth cookie name, so private document access still needs verification. Migration setup is now applied to the local environment; production readiness still depends on independent deployment verification and the remaining items below.

## 1. Workflow and backend core logic

### Architecture

- `lms_backend/config/settings.py` registers Django, DRF, SimpleJWT, CORS, and the LMS apps. PostgreSQL is configured through environment variables; Django's default API permission is `IsAuthenticatedOrReadOnly`, with app-specific permissions on many views.
- `lms_backend/config/urls.py` mounts versioned endpoints under `/api/v1/`, plus Django admin, media delivery, SPA delivery, a Zoom webhook, and compatibility meeting/webhook routes.
- The public API discovery response reports the configured `DEBUG` flag so local operators can see whether debug mode is active; production configuration must keep it false.
- Apps are separated by domain. Models, serializers, views, and routers live under `lms_backend/apps/<domain>/`.
- `lms_frontend/src/App.tsx` maps public, student, staff/instructor, and administrator route groups. `src/services/api.ts` centralizes Axios calls and data normalization; `AuthContext` holds user/session display state in memory while the backend manages HttpOnly cookies.

### Main workflows represented in code

1. **Account and access:** login sets backend-managed HttpOnly JWT cookies; optional email/TOTP two-factor challenges gate token issuance; password reset uses emailed OTPs; staff/admin can provision accounts; authenticated users edit their own profile.
2. **Course authoring and discovery:** admins manage categories/courses; lessons and sections are nested in a course's `sections` JSON field; public catalog/detail views read approved courses; staff-facing UI supports course editing, subject to backend permission rules.
3. **Enrollment and study:** enrollment records associate a learner with a course; lesson progress records completion; completion can trigger certificate generation. Wishlist state is represented as user IDs on a course rather than a separate relation.
4. **Assessment and communication:** quizzes, assignments/submissions, reviews, community posts, messages, attendance, and notifications each have app-level models/views, with mixed role and ownership scoping.
5. **Operations:** staff/admin dashboard and analytics endpoints aggregate enrollment, course, and user data; audit logs record selected events; Zoom integrations handle meeting lifecycle and webhooks. The new `apps.admin_operations` app adds registration intake/review, referral tracking, course batches and schedules, batch enrolments, video asset metadata, official mailbox provisioning requests, and KYC review history.

### Admin Operations extension (2026-12-24)

- The new \`apps.admin_operations\` Django app is registered and mounted at \`/api/v1/admin-operations/\`.
- It has its own initial migration, \`apps/admin_operations/migrations/0001_initial.py\`. Its first schema deliberately uses scalar IDs for references to legacy User/Course/KYC records rather than cross-app foreign keys. The consolidated legacy apps still lack committed initial migration files in this branch; this keeps the new migration independent and avoids accidentally treating existing tables as newly managed tables.
- The API uses a dedicated permission class. Django Superusers bypass the permission matrix; regular Admin users must receive explicit permission codes. Run \`python manage.py seed_admin_operations_permissions\` to create the catalogue, then assign grants through the existing Roles & Permissions module. The command does not grant permissions automatically.
- State-changing operations create audit events in the existing \`AuditLog\` table. KYC reviews additionally append \`KYCReviewEvent\` rows.
- Integration is intentionally staged: registration approval does not yet create a User or send an invitation; mailbox requests do not call a mail-provider API; video assets store metadata and rely on existing upload/media routes; batch schedules do not create Zoom/Google Meet sessions. Existing Zoom LiveClass and recording flows remain unchanged.
- The new migration has not been applied to a hosted/production database by this repository change. Apply and verify it in a disposable/staging PostgreSQL environment before production rollout.

### Backend design and reliability findings

- **Initial schema migrations have been generated for all apps with models.** The root `.gitignore` now permits migration files to be tracked. The configured local database has been migrated successfully, and `makemigrations --check --dry-run` reports no pending model changes. Commit the migration files and verify deployment separately. Apps whose models were removed (payments, subscriptions, memberships, coupons) have no schema migration to generate.
- **API module routing is incomplete.** The root URL table mounts many core apps, but does not mount `payments`, `subscriptions`, `memberships`, or `coupons` even though corresponding backend apps/files and frontend service calls exist. Those calls will 404 unless another URL configuration is added.
- **Payment processing is not implemented in the backend surface.** `apps/payments/views.py` and `models.py` explicitly state that order/transaction views and tables were removed. Frontend payment/transaction screens and service methods therefore do not establish a working checkout or ledger.
- **Course structure is partly denormalized.** Lessons and sections are mutated inside course JSON. This complicates validation, concurrent edits, reporting, integrity constraints, and per-lesson authorization. Wishlist IDs and bookmarks are also embedded JSON/list data, making uniqueness and concurrent updates fragile.
- **Business actions have uneven transaction and failure handling.** Some completion/enrollment actions catch and discard certificate, notification, or cleanup exceptions. This keeps the primary request alive but can leave derived records out of sync without retries or operational alerts.
- **Several aggregate endpoints iterate across all courses/sections in Python.** That will become expensive as the catalog grows; use indexed relational queries and bounded pagination for those paths.
- **Empty exception catches and generic frontend fallbacks hide outages.** Many API helpers return `[]`, `null`, or `false` on any error. User interfaces can make server errors look like valid empty states, while failed writes may look like no-op success/failure without useful diagnostics.

## 2. Frontend flow and API routing

### User-facing flow

- Public routes include landing, catalog, course detail, live-class catalog, reviews, and login. The landing route skips initial auth lookup; the catalog/detail/live-class/review routes are not wrapped in `ProtectedRoute`, so backend view permissions determine whether API data is public. `/register` redirects to login.
- Student routes: dashboard, courses, progress, assignments, quizzes, certificates, live classes, community, messages, wishlist, profile, and settings.
- Staff/instructor routes: dashboard, courses and authoring, lessons, students, assignments, quizzes, live classes, attendance, community, messages, reviews, reports, and profile.
- Admin routes exist for user and course operations, categories, enrollments, live classes, assignments, quizzes, certificates, community, reviews, reports, and audit logs. Several imported admin screens are deliberately commented out of routing (for example payments, subscriptions, roles/permissions, CMS, and settings).
- Protected route checks wait for AuthContext initialization and gate student/staff/admin page groups based on the client-side role. Backend permission checks remain the actual security boundary and must be consistently enforced.

### API integration observations

- Axios targets relative `/api/v1` with credentials and a CSRF header for writes. The backend exposes cookie refresh/rotation, but the current frontend client does not retry failed requests via `/auth/refresh/`; its response interceptor treats both 401 and 403 as session expiration, so a valid user can be logged out on a permission denial.
- The landing page uses local copy and assets; other public route components are not protected by `ProtectedRoute` and may call APIs before sign-in.
- The frontend service layer expects endpoints for payments, subscriptions, memberships, and coupons that are not included in `api_v1_patterns`. Their callers will fail until routing is implemented.
- The registration helper targets `/accounts/auth/register/`, which is mounted by the account URL table. The API root also exposes `/auth/register/` as an alias to the same staff-only view. Public registration is intentionally disabled by the `RegisterView` permission policy, and the UI redirects registration to login.
- Most service methods suppress errors. A few page flows explicitly request thrown errors, but error handling is not consistent across screens. Prefer typed API errors and visible loading/error/empty states.
- The README now reflects the eight consolidated backend domains, but imported admin screens are not all active routes. Maintain a route-to-endpoint inventory and mark screens as implemented, unavailable, or planned.

## 3. LMS audit report

### Findings by priority

#### Resolved: initial schema migrations and blacklist migrations

Initial schema migrations have been generated for the 23 apps that currently define models, and the ignore rule has been corrected. The migration workflow and SimpleJWT blacklist schema were successfully applied to the configured local database. Commit and review these migration files, then validate the workflow against a clean disposable database before deployment.

#### Resolved in current code: access and refresh tokens are not exposed to page JavaScript

The backend sets `lms_access` and `lms_refresh` as HttpOnly cookies, with `Secure` enabled by default outside debug mode. Authenticated writes enforce CSRF, and the frontend cookie utility no longer writes auth tokens. Production still requires correct HTTPS, trusted-origin, cookie-domain, and proxy configuration; local debug defaults intentionally permit HTTP.

#### High: refresh token revocation is now configured; deployment migration is required

The backend now installs SimpleJWT's blacklist app, blacklists rotated refresh tokens, validates refresh-token ownership on logout, and reports invalid/revoked tokens rather than silently claiming revocation. The frontend calls logout before clearing in-memory user state. Apply the blacklist app migrations in deployed environments and verify logout/rotation behavior before rollout. The current frontend does not automatically retry a failed request through the refresh endpoint.

#### Resolved: user provisioning no longer returns a token for the created account

`RegisterView` is staff/admin-only. The response no longer includes access or refresh tokens for the created user, preventing the provisioning operator from receiving credentials that act as that account. A first-login/password setup flow remains a recommended improvement.

#### High: private media authorization uses an outdated cookie name

`config/urls.py` serves media below `MEDIA_ROOT`; verification documents and assignment submissions are checked against the owner/instructor/admin. However, the media fallback currently reads the legacy `zenler_access_token` cookie, while auth settings issue `lms_access`; DRF cookie authentication does not run on this ordinary media view. Verify private-document access with actual browser cookies and align the lookup before relying on the restriction. Other media remains public; classify new upload locations and move sensitive uploads to private object storage as the media surface grows.

#### High: authorization and object ownership need systematic review

There are positive scoping patterns (for example enrollment querysets are limited to the current learner and progress reads are user-filtered), but some action endpoints explicitly use `AllowAny`, and viewsets should be checked for both queryset scope and write ownership. In particular, quiz submission, student dashboard/progress, enrollment summaries/checks, assignment summaries, attendance, certificates, and generic model updates deserve endpoint-by-endpoint permission tests. Do not rely on frontend role gates.

#### Medium: development defaults are unsafe if production variables are omitted

`settings.py` now defaults `DEBUG=False`, uses local-only hosts by default, and rejects a missing/placeholder `SECRET_KEY` outside debug mode. CORS allows all origins when debug is on. Production CORS, HTTPS, secure cookies, HSTS, and proxy headers still need explicit deployment configuration.

#### Medium: OTP and challenge abuse controls need production-grade enforcement

Login, password-reset, and OTP verification use scoped DRF throttles, and challenge verification is capped at five attempts. Confirm these limits are suitable for production and add account-based abuse controls, resend cooldowns, generic anti-enumeration responses, short retention, and monitoring as needed. The legacy `otp_code` model fields remain, but current challenge creation stores an empty value and a cleanup management command clears existing plaintext values; run and verify that cleanup where applicable.

#### Medium: untrusted uploads need content validation and limits

Lesson file upload chooses a category from filename extension and writes the original content without visible size, MIME, or signature validation. Avatar handling similarly accepts uploads. Add size limits, allowlists, content sniffing/antivirus where appropriate, randomized storage names, and private storage for sensitive files.

#### Medium: audit log coverage and integrity are not established

Selected actions log events, but there is no evidence in this review that every sensitive mutation is covered, logs are tamper resistant, or retention/export is controlled. Define the auditable event set, capture actor/object/result/request metadata safely, redact personal data, and restrict audit endpoints and exports.

#### Medium: LMS operations are not demonstrated as production workflows

No mounted payment endpoints/models were found, so paid enrollment, refunds, reconciliation, and subscription lifecycle are not established. Email sending and Zoom integration are configured, but production delivery, webhook signature validation/replay handling, retries, and observability need deployment-level verification.

## 4. Improvements to the current structure

Prioritize work in this order:

1. **Make environments reproducible:** review and commit the generated app migrations; validate them against a fresh disposable database; validate required environment variables at startup; keep `.env` out of source control and rotate credentials that may have been exposed.
2. **Publish an API contract:** document all mounted routes, methods, auth requirements, request/response schemas, and pagination. Add schema generation (OpenAPI) and use generated or shared TypeScript types where practical.
3. **Reconcile the feature surface:** mount or remove payment/subscription/membership/coupon clients and screens; clearly label placeholders; align active React routes with backend capabilities and README claims.
4. **Normalize core data:** move course sections/lessons, wishlist entries, bookmarks, and other mutable collections into relational tables with constraints and indexes. Introduce service functions for enrollment, lesson completion, certificates, and payment state transitions.
5. **Harden request behavior:** apply consistent pagination/filter limits, validation, transactions, idempotency for repeatable writes, and structured logging. Replace broad swallowed exceptions with explicit error reporting and retryable background tasks for email/certificate side effects.
6. **Improve frontend reliability:** centralize typed error handling; distinguish network/authorization/server errors from empty results; provide loading, retry, and actionable error states; avoid reporting a successful mutation when service code swallowed an exception.
7. **Add tests around invariants:** authorization/ownership, enrollment/payment state transitions, progress/certificate generation, OTP expiration and replay, uploads, and route/API compatibility. Add frontend smoke tests for each role's major path.
8. **Add operational visibility:** health/readiness checks, structured logs, exception reporting, database backups/restore drills, retention policies, and metrics for mail, Zoom webhooks, failed auth, and background work.

## 5. Authentication improvements

### Standalone `lms_backend` Bearer-token API

The standalone backend configured by `lms_backend/config/settings.py` uses Bearer JWT authentication, separate from the cookie-based flow described below. It exposes `POST /api/token/` for access/refresh tokens and `POST /api/token/refresh/` for refresh rotation. Session authentication and `/api-auth/` are also enabled for the browsable API login; admin endpoints remain restricted to authenticated Admin-role users or superusers. The SimpleJWT blacklist app is installed, so run `python manage.py migrate` before using refresh rotation.

### Session design: current state and remaining work

- Current code issues `HttpOnly` JWT cookies and enforces CSRF on state-changing authenticated requests. Verify production `Secure`, `SameSite`, allowed-origin, cookie-domain, and reverse-proxy settings; validate `Origin`/`Referer` as defense in depth.
- Keep access tokens short-lived. Rotate refresh tokens and blacklist/revoke the old token on each rotation; persist revocation or session state so logout, password change, account suspension, and 2FA reset can revoke all active sessions. The current branch binds newly issued access and refresh tokens to `UserSession` rows; validate this behavior with the session security tests before deployment.
- Make logout call a protected server endpoint and revoke the presented refresh/session identifier before clearing browser state. Treat revocation failure as an observable error rather than unconditional success.
- Add login, password-reset, 2FA verify, and resend throttling by account and source IP. Use generic responses where account existence could otherwise be inferred; invalidate all sibling challenges after success and store only hashes of OTPs.
- Require email verification before enabling sensitive capabilities. Require recent password/2FA confirmation for 2FA disable, email change, and other high-risk account actions.
- Remove authentication tokens from account provisioning responses. Use an expiring, single-use invitation or first-login password-set link. Restrict who can assign privileged roles and log every role grant/revocation.
- Use role claims only for UI navigation; enforce role and object-level permissions in DRF querysets and write handlers. Add tests proving students cannot access another learner's submissions, progress, messages, verification files, or certificates.
- Configure production settings to fail if the development secret, wildcard host, debug mode, broad CORS, insecure cookie policy, or local email backend is in effect.

### Authentication test checklist

- The backend refresh endpoint rotates cookies, checks the tracked session and refresh-token hash, and blacklists old refresh tokens; the current frontend does not invoke it automatically. If automatic refresh is added, verify single retry behavior and concurrent 401 handling.
- The Admin session inventory is `GET /api/v1/auth/sessions/`; `POST /api/v1/auth/sessions/{id}/revoke/` revokes a session. Access JWTs carrying a revoked session ID are rejected on the next API request.
- Refresh rotation invalidates the prior token; logout and password reset revoke outstanding refresh sessions. (Blacklist support is configured; verify after applying migrations.)
- Disabled/deleted users and changed roles lose access immediately or within a clearly bounded session window.
- 2FA challenge expiry, attempt cap, resend cooldown, backup-code single use, and replay protection work under concurrent requests.
- Login/reset responses do not disclose whether an email exists; rate limits apply consistently.
- Browser cookies have the required flags, CSRF defenses work, and XSS-sensitive token values are not exposed to JavaScript.
- Every API resource has role and ownership tests independent of React route guards.

## Repository guidance

Future contributors and agents should read this report before implementation work, then inspect the current code paths they plan to change. Update the report when routes, authentication, or core data ownership changes. Root `AGENTS.md` points contributors here.


### Staff and Student backend workflow extension (2026-12-24)

The Staff and Student portal requirements are merged into the existing backend domains rather than implemented as separate data silos.

- Added `CourseAccessRequest` and `StarTransaction` in `apps.admin_operations.workflow_models`, registered through the app models module.
- Added migration `0002_staff_student_workflows` for request tracking and an auditable star ledger.
- Added authenticated course request list/create API. Students can only list their own requests; only published courses can be requested; duplicate active requests are prevented.
- Added permission-gated staff review API. Approval creates/reactivates the student's existing Enrollment record; rejected and needs-information decisions retain review notes and reviewer identity.
- Added student star balance/history API, calculated from the transaction ledger rather than a mutable balance field.
- Added permission-gated staff star award API with idempotency keys to prevent duplicate awards.
- Added permission catalogue entries `course_requests.read`, `course_requests.review`, and `rewards.award`; grants remain an explicit Superuser action.
- The Staff/Student experiences continue to use existing accounts, student/staff profiles, course/lesson JSON, assignments, quizzes, live classes, Zoom recordings, support tickets, KYC, certificates, notifications and official mailbox request models.

API paths:
- `GET/POST /api/v1/admin-operations/course-requests/`
- `POST /api/v1/admin-operations/course-requests/{id}/review/`
- `GET /api/v1/admin-operations/students/stars/`
- `POST /api/v1/admin-operations/staff/stars/award/`

Important: the change does not modify frontend files, apply migrations to production, create external mailboxes/Zoom meetings, implement private video streaming authorization, or activate automated referral payouts. Run migration and permission seeding in staging first, and perform API/authorization tests before rollout.


## Staff/Student backend extension — 2026-12-24

The Staff and Student requirements are implemented as extensions of the existing Django domains. No frontend files were changed.

### Implemented backend changes
- Course access request table and student/staff APIs with status workflow and enrollment activation on approval.
- Staff workspace dashboard metrics, scoped to Staff course assignments and assigned support tickets; Admin sees system-wide aggregates.
- Student dashboard engagement metrics: pending course requests, referral count, star balance, unread notifications.
- Star transaction ledger, permission-controlled Staff awards, idempotency, audit logging and student notifications.
- Student referral create/list APIs, referral code generation, Staff/Admin-configured reward points and one-time star credit on referral reward.
- Student official mailbox request create/list APIs; requester and review fields are server-controlled.
- Premium lesson redaction in course serializers and lesson endpoints; local uploaded video files are protected at the media-serving endpoint.
- Student self-service login email changes are blocked; student code remains read-only.
- Progress updates reject unapproved courses and unpublished lessons; free-course progress does not require an enrollment.

### Database changes
- `0002_staff_student_workflows`: `admin_course_access_requests` and `admin_star_transactions`.
- `0003_referral_star_rewards`: `reward_points` on `admin_referrals`.

### Explicit remaining integrations
- Referral code attribution into public registration/approval still needs to be wired.
- External video providers must use private/signed playback settings; backend checks cannot secure a publicly accessible third-party URL.
- Google Workspace/Microsoft 365 account provisioning and Zoom meeting creation remain provider integrations.
- Star-based premium tier thresholds and redemption rules require product configuration.


- Registration referral attribution: public registration requests accept an optional referral code; approval marks the corresponding referral as registered, while rejection marks it rejected. Migration `0004_registration_referral_attribution` adds the code field to registration requests.

- Configurable reward tiers: Admin manages minimum-star thresholds and benefit metadata; Student APIs expose current and next premium tier. Migration `0005_reward_tiers` creates the tier table. No arbitrary threshold defaults are seeded.

- Student self-service profile updates are now owner-scoped. Student Code, linked user identity, registration source, account email and account status are protected from student self-editing.

- Quiz reward automation: Admin-configured per-quiz star rules now award students through the star ledger after a passing attempt, with configurable threshold and once-per-student/per-attempt behavior. Migration `0006_quiz_star_reward_rules` creates the rules table.

- Media compatibility: authenticated cookie sessions are checked for lesson-linked local premium videos. Anonymous media requests retain legacy behavior; protected URLs are redacted from learner-facing API payloads. Strict anti-leak protection requires private object storage and signed URLs.


## 6. Admin remediation update (2026-12-28)

The following changes were applied directly to `feature/eight-app-backend-restructure` after re-verifying the current source:

- Removed dynamic model discovery from the Admin URL configuration. Coupon, membership, payment, and subscription endpoints are not mounted until their domain models and workflows exist; this prevents unrelated Admin models (including audit and activity logs) from appearing under commerce URL namespaces.
- Replaced dynamic coupon and membership serializers/viewsets with explicit empty exports while those domains remain unimplemented.
- Restricted Admin reports, audit logs, activity logs, and email campaign/template APIs to the Admin role rather than the broader Staff-or-Admin/account-manager groups.
- Aligned Admin Operations authorization with shared RBAC: active Admin and Super Admin role holders can use Admin Operations; non-Admin users still need the endpoint's granular permission code.
- Corrected the Admin KYC frontend API to use `/admin/kyc-submissions/` and the `review` action with the backend's `decision` / `notes` payload. Admin KYC list/review failures now propagate instead of being reported as locally successful.
- Corrected the frontend auth interceptor so HTTP 403 permission denials do not clear the user's session; HTTP 401 remains the authentication-expiry signal.
- Added regression tests for Staff/Student denial on Admin-only endpoints and for absent unsafe commerce CRUD routes.
- Added an Admin-only broadcast notification API that creates one Notification row per selected active recipient, groups broadcasts for Admin listing, and deletes a broadcast as a single operation. Student audiences exclude Staff and Admin role codes.
- Added a superuser-only guard around privileged Admin role assignment and root `all_access` grants, with role and permission synchronization performed transactionally.
- Replaced the Admin role matrix's fabricated permission keys with current Admin Operations permission catalogue codes.
- Admin email marketing now creates draft records only; the UI no longer claims to send mail before a sending/scheduling integration exists.
- Admin settings now displays an explicit unsaved-state warning instead of reporting success when no persistence API exists.
- Surfaced CMS, Email Marketing, Notifications, and Settings components in the Admin Governance workspace.

**Verification status:** `python manage.py check` passes. The latest test run executes no tests because test database creation fails with `relation "auth_group" does not exist`. The migration configuration has been restored to the syncdb policy for consolidated domain apps while preserving Django's built-in migrations and the committed `admin_operations` migrations. This is intended to correct creation order, but must be confirmed by a fresh CI run before being considered resolved. The schema for the consolidated apps is not represented by committed initial migrations; a deliberate migration-baseline plan is still required before production schema changes. Frontend type-check/build and browser flows have not been executed in this remote editing session.

**Still outstanding:** implement real commerce models and payment lifecycle before exposing those screens; persist Admin settings; reconcile the full roles/permissions UI with the permission catalogue; verify CMS field mapping and all Admin route-to-API contracts; improve audit old/new value capture and request correlation; review shared Staff endpoint overrides used by Admin pages. Do not treat these areas as complete based on the remediation above.

## Consolidated backend migration baseline (2026-12-29)

The current backend uses `admin`, `staff`, and `student` apps, with persistent LMS models in `lms_admin`. The initial migration is now versioned in `lms_backend/admin/migrations/0001_initial.py`. The retired `lms_backend/apps` migration files remain ignored.

The local legacy database had a different schema, including `users.created_at` where the current model expects `date_joined`. A separate database was migrated and the legacy database was retained with a PostgreSQL backup. The `import_legacy_catalog` management command copied the local accounts, categories, courses, sections, and lessons. Password hashes were preserved. Courses without an approved publication state were imported as drafts. The command refuses imports with enabled legacy two-factor authentication or existing enrollments.

Legacy records without a mapping, including audit logs, notifications, and profile details, remain in the original database and backup. Review those records before a production cutover. The local backend configuration now points to the migrated database. A login and current-user session smoke check passed on the new schema.
