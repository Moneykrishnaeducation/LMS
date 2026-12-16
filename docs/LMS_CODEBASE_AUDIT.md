# LMS Codebase Analysis and Audit

**Reviewed:** 2026-12-16  
**Updated:** 2026-12-16  
**Scope:** Repository source, configuration, API wiring, authentication, and existing project documentation. Actual `.env` values and production systems were not inspected. Initial migrations were generated and applied to the database selected by the local environment; no application records were inspected. Tests were not run. The backend example config had non-placeholder Zoom credentials; they were replaced with placeholders. Rotate them if they were active credentials.

## Executive summary

The project is a Django REST Framework API paired with a React/TypeScript single-page application. It has a wide LMS feature surface (accounts, courses, lessons, enrollments, quizzes, progress, assignments, certificates, live classes, messaging, reviews, analytics, and administration), but the implementation is uneven. Initial schema migrations are now generated and applied locally, while several modules and screens remain without corresponding API routes or functional payment models; course content is partly stored as nested JSON; and authentication still stores JWTs in JavaScript-readable cookies.

**Overall assessment:** several high-priority issues have been corrected in this working tree, including generated initial migrations, safer settings defaults, refresh revocation, provisioning token exposure, and access to sensitive uploaded files. Migration setup is now applied to the local environment; production readiness still depends on independent deployment verification and the remaining items below.

## 1. Workflow and backend core logic

### Architecture

- `lms_backend/config/settings.py` registers Django, DRF, SimpleJWT, CORS, and the LMS apps. PostgreSQL is configured through environment variables; Django's default API permission is `IsAuthenticatedOrReadOnly`, with app-specific permissions on many views.
- `lms_backend/config/urls.py` mounts versioned endpoints under `/api/v1/`, plus Django admin, media delivery, SPA delivery, a Zoom webhook, and compatibility meeting/webhook routes.
- The public API discovery response reports the configured `DEBUG` flag so local operators can see whether debug mode is active; production configuration must keep it false.
- Apps are separated by domain. Models, serializers, views, and routers live under `lms_backend/apps/<domain>/`.
- `lms_frontend/src/App.tsx` maps public, student, staff/instructor, and administrator route groups. `src/services/api.ts` centralizes Axios calls and data normalization; `AuthContext` holds client session state.

### Main workflows represented in code

1. **Account and access:** login issues JWTs; optional email/TOTP two-factor challenges gate token issuance; password reset uses emailed OTPs; staff/admin can provision accounts; authenticated users edit their own profile.
2. **Course authoring and discovery:** admins manage categories/courses; lessons and sections are nested in a course's `sections` JSON field; public catalog/detail views read approved courses; staff-facing UI supports course editing, subject to backend permission rules.
3. **Enrollment and study:** enrollment records associate a learner with a course; lesson progress records completion; completion can trigger certificate generation. Wishlist state is represented as user IDs on a course rather than a separate relation.
4. **Assessment and communication:** quizzes, assignments/submissions, reviews, community posts, messages, attendance, and notifications each have app-level models/views, with mixed role and ownership scoping.
5. **Operations:** staff/admin dashboard and analytics endpoints aggregate enrollment, course, and user data; audit logs record selected events; Zoom integrations handle meeting lifecycle and webhooks.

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

- Guest routes: a static marketing landing page and login. The landing page includes platform and course-learning overviews, a step-by-step learner journey, role-specific LMS capabilities, an FAQ, and anchored navigation; it makes no API requests. The course CTA redirects through sign-in and then returns to the authenticated course catalog. Course detail, live-class catalog, reviews, and learning workspaces require an authenticated session; guest navigation redirects back to the landing page. `/register` redirects to login.
- Student routes: dashboard, courses, progress, assignments, quizzes, certificates, live classes, community, messages, wishlist, profile, and settings.
- Staff/instructor routes: dashboard, courses and authoring, lessons, students, assignments, quizzes, live classes, attendance, community, messages, reviews, reports, and profile.
- Admin routes exist for user and course operations, categories, enrollments, live classes, assignments, quizzes, certificates, community, reviews, reports, and audit logs. Several imported admin screens are deliberately commented out of routing (for example payments, subscriptions, roles/permissions, CMS, and settings).
- Protected route checks wait for AuthContext initialization and gate student/staff/admin page groups based on the client-side role. Backend permission checks remain the actual security boundary and must be consistently enforced.

### API integration observations

- Axios targets relative `/api/v1`, attaches a bearer access token, retries one 401 after a refresh attempt, then clears the local session. The refresh retry is not coordinated across simultaneous failed requests. Unauthenticated requests are rejected client-side except for login and password-reset/2FA endpoints.
- The pre-login landing experience uses local copy and assets only; no course, category, review, community, live-class, or analytics endpoint is queried until the learner signs in.
- The frontend service layer expects endpoints for payments, subscriptions, memberships, and coupons that are not included in `api_v1_patterns`. Their callers will fail until routing is implemented.
- The registration helper targets `/accounts/auth/register/`, which is mounted by the account URL table. The API root also exposes `/auth/register/` as an alias to the same staff-only view. Public registration is intentionally disabled by the `RegisterView` permission policy, and the UI redirects registration to login.
- Most service methods suppress errors. A few page flows explicitly request thrown errors, but error handling is not consistent across screens. Prefer typed API errors and visible loading/error/empty states.
- The route table and README feature counts drift: the README advertises broader admin functionality than the active route table provides. Maintain a route-to-endpoint inventory and mark screens as implemented, unavailable, or planned.

## 3. LMS audit report

### Findings by priority

#### Resolved: initial schema migrations and blacklist migrations

Initial schema migrations have been generated for the 23 apps that currently define models, and the ignore rule has been corrected. The migration workflow and SimpleJWT blacklist schema were successfully applied to the configured local database. Commit and review these migration files, then validate the workflow against a clean disposable database before deployment.

#### High: access and identity tokens are readable by page JavaScript

`src/utils/cookies.ts` sets auth cookies via `document.cookie`; they are not `HttpOnly`. If an XSS flaw is introduced, access and refresh tokens can be read and exfiltrated. Prefer server-set `HttpOnly; Secure; SameSite` cookies with CSRF protection, or document and harden a bearer-token architecture with short access lifetimes and refresh rotation/revocation.

#### High: refresh token revocation is now configured; deployment migration is required

The backend now installs SimpleJWT's blacklist app, blacklists rotated refresh tokens, validates refresh-token ownership on logout, and reports invalid/revoked tokens rather than silently claiming revocation. The frontend calls logout before clearing local tokens. Apply the blacklist app migrations in deployed environments and verify logout/rotation behavior before rollout. The browser tokens remain JavaScript-readable cookies; that separate exposure still needs an HttpOnly/CSRF session design.

#### High: user provisioning returns a token for the newly created account

`RegisterView` is staff/admin-only. The response no longer includes access or refresh tokens for the created user, preventing the provisioning operator from receiving credentials that act as that account. A first-login/password setup flow remains a recommended improvement.

#### High: public media delivery exposes uploaded documents and verification evidence

`config/urls.py` serves public assets below `MEDIA_ROOT`, but verification documents and assignment submissions now require a valid session and matching ownership (verification owner, submission learner or its instructor, or admin). Other media remains public; classify new upload locations and move sensitive uploads to private object storage as the media surface grows.

#### High: authorization and object ownership need systematic review

There are positive scoping patterns (for example enrollment querysets are limited to the current learner and progress reads are user-filtered), but some action endpoints explicitly use `AllowAny`, and viewsets should be checked for both queryset scope and write ownership. In particular, quiz submission, student dashboard/progress, enrollment summaries/checks, assignment summaries, attendance, certificates, and generic model updates deserve endpoint-by-endpoint permission tests. Do not rely on frontend role gates.

#### Medium: development defaults are unsafe if production variables are omitted

`settings.py` now defaults `DEBUG=False`, uses local-only hosts by default, and rejects a missing/placeholder `SECRET_KEY` outside debug mode. CORS allows all origins when debug is on. Production CORS, HTTPS, secure cookies, HSTS, and proxy headers still need explicit deployment configuration.

#### Medium: OTP and challenge abuse controls need production-grade enforcement

2FA login attempts are capped at five per challenge, but endpoints are public and no shared rate limiter is apparent. Email OTP and reset flows need IP/account throttling, resend cooldowns, generic anti-enumeration responses, short retention, and monitoring. Challenge model fields retain plaintext `otp_code` in addition to a password hash; remove plaintext persistence and rotate/expire challenges atomically.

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

### Target session design

- Serve the UI and API on a deliberate same-site origin where possible. Have the server issue `Secure`, `HttpOnly`, `SameSite` cookies. Add CSRF protection to state-changing requests and validate `Origin`/`Referer` as defense in depth.
- Keep access tokens short-lived. Rotate refresh tokens and blacklist/revoke the old token on each rotation; persist revocation or session state so logout, password change, account suspension, and 2FA reset can revoke all active sessions.
- Make logout call a protected server endpoint and revoke the presented refresh/session identifier before clearing browser state. Treat revocation failure as an observable error rather than unconditional success.
- Add login, password-reset, 2FA verify, and resend throttling by account and source IP. Use generic responses where account existence could otherwise be inferred; invalidate all sibling challenges after success and store only hashes of OTPs.
- Require email verification before enabling sensitive capabilities. Require recent password/2FA confirmation for 2FA disable, email change, and other high-risk account actions.
- Remove authentication tokens from account provisioning responses. Use an expiring, single-use invitation or first-login password-set link. Restrict who can assign privileged roles and log every role grant/revocation.
- Use role claims only for UI navigation; enforce role and object-level permissions in DRF querysets and write handlers. Add tests proving students cannot access another learner's submissions, progress, messages, verification files, or certificates.
- Configure production settings to fail if the development secret, wildcard host, debug mode, broad CORS, insecure cookie policy, or local email backend is in effect.

### Authentication test checklist

- Access token expiry refreshes once; concurrent 401s do not race or trigger multiple refreshes.
- Refresh rotation invalidates the prior token; logout and password reset revoke outstanding refresh sessions. (Blacklist support is configured; verify after applying migrations.)
- Disabled/deleted users and changed roles lose access immediately or within a clearly bounded session window.
- 2FA challenge expiry, attempt cap, resend cooldown, backup-code single use, and replay protection work under concurrent requests.
- Login/reset responses do not disclose whether an email exists; rate limits apply consistently.
- Browser cookies have the required flags, CSRF defenses work, and XSS-sensitive token values are not exposed to JavaScript.
- Every API resource has role and ownership tests independent of React route guards.

## Repository guidance

Future contributors and agents should read this report before implementation work, then inspect the current code paths they plan to change. Update the report when routes, authentication, or core data ownership changes. Root `AGENTS.md` points contributors here.
