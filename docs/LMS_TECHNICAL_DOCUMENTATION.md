# LMS Technical Documentation

**Repository:** [Moneykrishnaeducation/LMS](https://github.com/Moneykrishnaeducation/LMS)  
**Branch reviewed:** `main`  
**Review date:** 17 December 2026  
**Scope:** Source structure, backend architecture and workflows, authentication, RBAC/API access, security posture, frontend routing/UI and API integration.

> This document describes repository code, not a live penetration test or production deployment verification. Environment secrets, production database contents, infrastructure configuration, and runtime behavior were not inspected. Treat recommendations as review findings until verified in the target deployment.

---

## 1. Executive summary

The repository is a two-part Learning Management System:

- **Backend:** Django and Django REST Framework, SimpleJWT authentication, PostgreSQL configuration, domain-oriented Django apps.
- **Frontend:** React 19, TypeScript, Vite, React Router, Axios, and Tailwind CSS.

The feature model covers public course discovery, student learning, staff/instructor operations, administration, authentication and 2FA, course authoring, enrollments, learning progress, assignments, quizzes, certificates, live classes/Zoom, attendance, community, messaging, reviews, notifications, reporting, and audit logging.

The application has a meaningful authorization framework: normalized role codes, role aliases, active and non-expired role assignments, granular permission codes, DRF permission classes, and queryset scoping helpers. Frontend route guards provide navigation-level role gating, but API permissions and object-level scoping must remain the security boundary.

**Important implementation caveats found in the source and the repository audit:**

1. The frontend exposes a wider feature surface than the active API route table and UI route table consistently support.
2. Payments, subscriptions, memberships, and coupons are registered Django apps but their API URL modules are not mounted in the versioned root URL patterns. The existing audit also reports payment models/views were removed. Frontend calls to these resources therefore should not be interpreted as a working checkout or financial ledger.
3. The browser writes access/refresh JWTs into JavaScript-readable cookies. These cookies are not `HttpOnly`; an XSS defect could expose them.
4. Course sections and lessons are represented in nested JSON in the course model/serializer workflow, rather than being consistently normalized as independently constrained relational records.
5. Several frontend API helpers catch errors and return empty arrays, `null`, or `false`. This can make server failures look like valid empty states.
6. Security-sensitive areas still require hardening: OTP throttling and plaintext OTP storage, upload validation, authorization coverage, production cookie/HTTPS settings, audit completeness, and webhook verification/replay controls.

---

## 2. Repository layout

The high-level structure is:

```text
LMS/
├── README.md
├── .env.example
├── requirements.txt
├── docs/
│   └── LMS_CODEBASE_AUDIT.md
├── lms_backend/
│   ├── manage.py
│   ├── config/
│   │   ├── settings.py
│   │   ├── urls.py
│   │   ├── asgi.py
│   │   └── wsgi.py
│   └── apps/
│       ├── accounts/
│       ├── authentication/
│       ├── roles_permissions/
│       ├── organizations/
│       ├── students/
│       ├── staff/
│       ├── instructors/
│       ├── courses/
│       ├── lessons/
│       ├── enrollments/
│       ├── learning_progress/
│       ├── assignments/
│       ├── quizzes/
│       ├── certificates/
│       ├── live_classes/
│       ├── attendance/
│       ├── community/
│       ├── messaging/
│       ├── memberships/
│       ├── subscriptions/
│       ├── payments/
│       ├── coupons/
│       ├── reviews/
│       ├── notifications/
│       ├── email_marketing/
│       ├── support/
│       ├── cms/
│       ├── analytics/
│       └── audit_logs/
└── lms_frontend/
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── context/
        ├── components/
        │   ├── auth/
        │   └── layout/
        ├── pages/
        │   ├── public/
        │   ├── auth/
        │   ├── student/
        │   ├── staff/
        │   └── admin/
        ├── services/
        │   └── api.ts
        ├── types/
        └── utils/
            ├── cookies.ts
            ├── passwordValidation.ts
            ├── duration.ts
            └── videoThumbnail.ts
```

### Backend app responsibilities

| App | Main responsibility |
|---|---|
| `accounts` | Custom user, user profile, account provisioning, profile APIs |
| `authentication` | JWT login/refresh/logout, password reset, email verification, 2FA, sessions |
| `roles_permissions` | Role catalog, role assignment, permission mapping, access checks |
| `organizations` | Organization and organization membership |
| `students` | Student profiles, verification and student-facing records |
| `staff` / `instructors` | Staff and instructor profiles and staff-specific operations |
| `courses` / `lessons` | Course catalog, course authoring, content structure and lesson access |
| `enrollments` | Student-to-course enrollment |
| `learning_progress` | Lesson completion and course progress |
| `assignments` | Assignment authoring, submissions and grading |
| `quizzes` | Quiz/assessment configuration and submission |
| `certificates` | Certificate issuance and retrieval |
| `live_classes` / `attendance` | Scheduled classes, Zoom integration and attendance records |
| `community` / `messaging` | Discussion, replies and direct communication |
| `reviews` | Course feedback, moderation and instructor responses |
| `notifications` | User and system notifications/preferences |
| `analytics` | Dashboard and report aggregation |
| `audit_logs` | Recorded security and business events |
| `email_marketing`, `support`, `cms` | Marketing campaigns, support functions and website content |
| `memberships`, `subscriptions`, `payments`, `coupons` | Present in app registration and frontend service vocabulary; API/backend implementation is incomplete according to route and audit inspection |

A typical app follows a Django convention: `models.py` defines persistence, `serializers.py` validates and shapes API representations, `views.py` implements request actions, `urls.py` maps paths, and optional permissions/mixins/tests/admin/management commands support the domain.

---

## 3. Runtime architecture

### Backend configuration

`lms_backend/config/settings.py` configures:

- Custom user model: `accounts.User`.
- PostgreSQL using environment variables for database name, user, password, host, port and SSL mode.
- Django REST Framework with JWT and session authentication.
- Default DRF permission: `IsAuthenticatedOrReadOnly`.
- Page-number pagination, default page size 20.
- SimpleJWT access and refresh lifetimes from environment variables (defaults in source: 60 minutes and 7 days).
- Refresh rotation and blacklist-after-rotation.
- CORS behavior: allow-all only while `DEBUG` is true; otherwise use configured allowed origins.
- SMTP/email settings and Zoom server-to-server OAuth/webhook settings.
- Password validators including minimum length, common/numeric password checks and the project strong-password validator.

Production settings intentionally reject an empty or known placeholder `SECRET_KEY` while `DEBUG=False`. `DEBUG` defaults to false. Production still needs explicit verification of allowed hosts, CORS allowlist, HTTPS/proxy configuration, secure cookies, HSTS and secrets management.

### URL mounting

The root URL configuration mounts the versioned API at:

```text
/api/v1/
```

It also exposes the Django admin at `/django-admin/`, Zoom meeting/webhook compatibility paths, a media handler, and a React SPA catch-all. API requests are excluded from the SPA fallback so unknown API paths do not silently return the frontend HTML.

The mounted API groups include authentication, accounts, roles/permissions, organizations, students, staff, instructors, courses, lessons, enrollments, learning progress, assignments, quizzes, certificates, live classes, attendance, community, messaging, reviews, notifications, email marketing, support, CMS, analytics and audit logs.

**Route coverage gap:** although several additional business apps are included in `INSTALLED_APPS`, their `urls.py` modules are not mounted in `api_v1_patterns`: memberships, subscriptions, payments and coupons. Confirm each UI/API feature against the actual route list before treating it as operational.

---

## 4. Core backend request flow

A normal API request proceeds through the following layers:

1. The browser sends an HTTP request to `/api/v1/<module>/...`.
2. Axios attaches the access JWT as a bearer token when present.
3. Django middleware performs request processing, CORS, CSRF/session handling and authentication setup.
4. DRF authentication validates the JWT or session.
5. The view's permission class checks authentication, role and possibly a granular permission code.
6. The view obtains a queryset, which should be scoped to the current user/organization where appropriate.
7. A serializer validates request data and converts model data into the API representation.
8. The view/service performs a database operation; selected operations write audit events and may trigger email, notification, Zoom or certificate side effects.
9. DRF returns JSON (or an appropriate file response) to Axios.
10. The page maps response data into TypeScript view models and renders loading, empty, error or success UI.

### Request and authorization flowchart

```mermaid
flowchart TD
    A[React page or component] --> B[API service method]
    B --> C[Axios request interceptor]
    C --> D{Access token available?}
    D -- No --> E{Endpoint explicitly public?}
    E -- No --> X[Reject request locally]
    E -- Yes --> F[HTTP request to /api/v1]
    D -- Yes --> F
    F --> G[Django middleware]
    G --> H[DRF authentication]
    H --> I{Authenticated and active?}
    I -- No --> J[401 / authentication response]
    I -- Yes --> K[DRF permission class]
    K --> L{Role / permission allowed?}
    L -- No --> M[403 Forbidden]
    L -- Yes --> N[View and queryset scoping]
    N --> O[Serializer validation]
    O --> P{Valid input?}
    P -- No --> Q[400 Validation response]
    P -- Yes --> R[Domain operation / database]
    R --> S[Audit log and side effects where configured]
    S --> T[JSON / file response]
    T --> U[Frontend normalization and state update]
    J --> V[Refresh-token retry once]
    V --> W{Refresh succeeds?}
    W -- Yes --> F
    W -- No --> Y[Clear local auth session]
```

The diagram depicts the intended/common path. Individual endpoints may override authentication, permission, serializer or side-effect behavior; inspect each view before assuming every endpoint uses every stage.

---

## 5. Core business workflows

### 5.1 Account creation and login

**Provisioning:** public client registration is disabled in the inspected `RegisterView`. The class uses `IsStaffOrAdmin`, performs a further staff/admin check, validates with `UserRegistrationSerializer`, creates the account, attempts to send account credentials by email and records a `USER_REGISTERED` audit event. The code no longer returns the newly created user's access/refresh credentials to the provisioning operator.

**Login:** `AuditTokenObtainPairView` wraps SimpleJWT token issuance and records successful/failed login events. If the user has enabled 2FA, it invalidates outstanding login challenges and creates a time-limited challenge. The email method sends a six-digit OTP; the TOTP method expects an authenticator-app code. The verified 2FA endpoint completes token issuance.

**Password reset and verification:** authentication app models/views cover email verification, password reset tokens and 2FA settings/challenges. The full operational lifecycle (rate limits, expiration, invalidation and delivery) should be tested in deployment.

### 5.2 Course authoring and catalog

The course app owns course records, category/instructor references and serializer output for the public and role-specific screens. Course serialization enriches the response with instructor identity/title/avatar, ratings/review count, enrollment count and updater information.

The inspected serializer includes logic to synchronize sections and lessons held within the course `sections` structure. It preserves IDs and timestamps for existing nested sections/lessons and allocates identifiers for new nested items. This is convenient for aggregate editing but less robust than first-class relational section/lesson tables for constraints, concurrent edits and per-item permission rules.

Public catalog/detail UI and authenticated staff course-builder screens consume course APIs. Approval/publication rules should be checked in the specific view/queryset path, not inferred from frontend visibility.

### 5.3 Enrollment and learning progress

The enrollment domain links a learner to a course and stores enrollment/progress information. The learning-progress domain tracks lesson progress/completion. Student-facing UI uses the resulting data for dashboard, My Courses and My Progress.

The audit document reports that some completion flows may trigger certificate and notification work with exceptions caught rather than surfaced. That keeps the main request alive but can leave derived records out of sync. Prefer transactional service methods plus retryable background tasks for certificates, mail and notification side effects.

### 5.4 Assignments, quizzes and certificates

The assignment UI is divided between staff assignment authoring/grading and student submission views. Quiz management and quiz-taking have separate staff/student pages. Certificate pages display learner-issued certificates.

Security tests should verify ownership not only on list endpoints but also on detail, download, submit, grade, delete and custom action endpoints. A user must not gain access by guessing another record's numeric ID.

### 5.5 Live classes and Zoom

The live-class domain owns scheduled classes and Zoom integration. Settings include Zoom account/client credentials, webhook secret token, API/token URLs, host identifier, default timezone and join-window configuration. The URL layer mounts the Zoom webhook and compatibility meeting routes.

Before production, verify webhook signature validation, timestamp/replay handling, idempotency, event authorization, retry behavior and secret rotation. Do not assume that a configured webhook URL alone authenticates inbound events.

### 5.6 Reporting and audit

The staff dashboard endpoint is explicitly role-gated with `IsStaffPanelUser` and computes course, enrollment, revenue-like, review, monthly activity and client roster metrics from database records. The code iterates over serialized course records and then performs monthly enrollment aggregations; this should be watched for query volume and scaling.

Audit logging helpers/mixins record create/update/delete actions when the relevant view uses them. Current audit coverage is not proven to be exhaustive or tamper-resistant. Define a required event matrix and validate each sensitive mutation.

---

## 6. Role-based access control (RBAC)

### Role vocabulary

The permission module defines normalized role groups:

| Role group | Role codes |
|---|---|
| Administrator | `super_admin`, `admin`, `administrator` |
| Instructor/manager | `instructor`, `manager` |
| Staff-only | `staff`, `support_staff`, `content_manager` |
| Student/learner | `student`, `client`, `learner`, `user` |

Role resolution considers active, non-expired `UserRole` assignments, superuser status, an explicit role attribute where present, and Django `is_staff` as a staff fallback. A user with `is_staff=True` is not automatically treated as an administrator. The primary role is normalized to admin, instructor, staff or student.

### Granular permissions

Permission codes are assigned through active role-to-permission mappings. `user_has_permission` accepts a matching permission code, `all_access` or `*`, and grants admin users an override. A permission class can obtain a required permission from a view-level `required_permission` setting or a `permission_map` keyed by ViewSet action or HTTP method.

### Main DRF permission classes

| Permission class | Intended access |
|---|---|
| `IsAdmin` | Admin/super-admin only |
| `IsStaff` | Staff, support staff, instructors, managers, content managers and admins |
| `IsStaffPanelUser` | Staff/instructors for staff-panel APIs; explicitly denies administrators |
| `IsInstructor` | Instructor/manager and admin override |
| `IsStudent` | Student-family roles and admin override |
| `IsStaffOrAdmin` | Staff family plus admins |
| `IsInstructorOrAdmin` | Instructor/manager plus admins |
| `IsAdminOrReadOnly` | Anonymous safe reads; admin writes |
| `RoleBasedPermission` | Common role, read-only role, admin override and granular permission logic |

### Queryset-level scoping

`RoleQuerySetMixin` applies queryset scoping:

- Unauthenticated request: return an empty queryset.
- A user in `full_access_roles` (by default admin and staff role groups): return the full queryset.
- Other authenticated users: filter by the configured `user_field`, defaulting to `user`.

This is a reusable safety pattern, but its correctness depends on each view setting `user_field` to the real ownership relation and overriding behavior where instructor/course/organization ownership differs. It should not be treated as automatic object-level authorization for every ViewSet.

### Role-to-UI mapping

| Frontend panel | Allowed frontend role values | Typical capabilities |
|---|---|---|
| Student | `student` | Courses, progress, assignments, quizzes, certificates, live classes, community, messages, profile/settings |
| Staff | `staff`, `instructor` | Course management, lessons, students, assignments, quizzes, live classes, attendance, community, messages, reviews and reports |
| Admin | `admin` | User/verification, course/category, enrollment, class, assessment, certificate, community, review, reports and audit screens |

Backend role code aliases may be broader than frontend `RoleType` values. Ensure login/current-user serializers always return the expected canonical frontend role. Frontend route gating is not a substitute for DRF authorization.

### Role-aware API review checklist

For each endpoint, record:

- Required authentication and permission class.
- Allowed HTTP methods and ViewSet actions.
- Required granular permission, if any.
- Queryset ownership filter (student, instructor, organization or admin).
- Object-level checks for retrieve/update/delete/custom actions.
- Whether a staff user can see only their own courses/classes/students.
- Whether an admin override is intended or explicitly disabled.
- Whether the endpoint returns sensitive fields or private file URLs.

Test at minimum: anonymous, student A, student B, instructor A, instructor B, staff, admin and superuser.

---

## 7. Frontend architecture and UI logic

### Technology and startup

The frontend package defines React 19, TypeScript, Vite, React Router, Axios, Lucide icons and Tailwind CSS. The app entry is `App.tsx`, which wraps the router in `AuthProvider` and uses layout wrappers around nested route groups.

### Route hierarchy

**Public/main layout**
- `/` landing page
- `/courses` catalog
- `/courses/:id` course detail
- `/live-classes` public live-class catalog
- `/reviews` community reviews
- `/login` login
- `/register` redirects to login

**Student panel**
- `/student/dashboard`
- `/student/my-courses`
- `/student/course/:id`
- `/student/my-progress`
- `/student/assignments`
- `/student/quiz` and `/student/quiz/:quizId`
- `/student/certificates`
- `/student/live-classes`
- `/student/community`
- `/student/messages`
- `/student/wishlist`
- `/student/profile`
- `/student/settings`

**Staff/instructor panel**
- `/staff/dashboard`
- `/staff/my-courses`
- `/staff/course-create`
- `/staff/course-edit/:id`
- `/staff/lessons`
- `/staff/students`
- `/staff/assignments`
- `/staff/quiz-management`
- `/staff/live-classes`
- `/staff/attendance`
- `/staff/community`
- `/staff/messages`
- `/staff/reviews`
- `/staff/reports`
- `/staff/profile`

Legacy `/instructor/*` routes redirect to the staff dashboard.

**Admin panel**
The active admin route table includes dashboard, users, verifications, courses, course create/edit, lessons, categories, enrollments, live classes, assignments, quizzes, certificates, community, reviews, reports/analytics and audit logs. Several imported admin pages are commented out of the active route table, including instructors, roles/permissions, memberships, subscriptions, payments, transactions, email marketing, notifications, coupons, CMS and settings.

**Route guard behavior:** `ProtectedRoute` waits while AuthContext initializes, redirects unauthenticated users to the landing page, and checks allowed roles. A role mismatch triggers logout and redirects to login. This is useful UX behavior but client-side state is user-controlled and cannot enforce data security.

### Authentication context

`AuthContext` owns the current user, normalized role, access token, authenticated/loading flags and login/logout/profile-update methods.

On app startup it clears legacy local storage, reads the access token from a cookie and calls the current-user API. A valid response repopulates the user and role; otherwise the local session is cleared. Login either receives a normal JWT session or a 2FA challenge. 2FA verification finalizes the session. Logout calls the backend when both access and refresh tokens are available, but clears the client UI state immediately.

### Axios/API service layer

`src/services/api.ts` centralizes the `/api/v1` base path, bearer-token attachment, public endpoint exceptions, 401 handling and many domain-specific API methods.

- Request interceptor reads the access token and sets `Authorization: Bearer ...`.
- Without a token, only a fixed set of login and password-reset paths is allowed.
- A 401 response triggers one refresh attempt using the refresh token; on success it updates cookies and retries the original request.
- A failed refresh expires the local session and dispatches a session-expired event.
- Helper methods normalize arrays, course records and enrollment records before returning them to pages.
- Many service methods catch errors and return a fallback value. Some methods support opting into thrown errors, but this is not universal.

**Recommendation:** introduce a consistent typed API error contract and make pages distinguish loading, true-empty, unauthorized, forbidden, validation and server-error states. Do not let a failed write appear successful simply because an API helper converted an exception into a default value.

### UI component organization

- `components/layout`: public/main and dashboard shell layouts.
- `components/auth`: protected route and auth-aware wrappers.
- `pages/public`: marketing/catalog/review/live-class discovery.
- `pages/auth`: sign-in and registration-related UX.
- `pages/student`: learner experience.
- `pages/staff`: staff/instructor operations and course authoring.
- `pages/admin`: administrative functions.
- `services`: HTTP and response normalization.
- `types`: shared API/UI interfaces.
- `utils`: cookie/session helpers, password validation, durations and media helpers.

A page typically loads data through a service method, stores it in React state, and renders role-specific cards, lists, forms, detail views and action controls. The route hierarchy selects the page and layout; AuthContext supplies identity; the API client supplies credentials and consistent endpoint handling.

---

## 8. Security assessment

This section is a source-code review, not a penetration test. Severity reflects potential impact and the evidence available in the repository.

### High priority

#### 8.1 JWT cookies are JavaScript-readable

The cookie utility uses `document.cookie` to create access, refresh, user and role cookies. It configures `SameSite=Lax` and conditionally `Secure` on HTTPS, but cannot set `HttpOnly` from browser JavaScript.

**Risk:** an XSS vulnerability could read and exfiltrate JWTs.

**Recommended fix:** have the backend set Secure, HttpOnly, SameSite cookies; implement CSRF tokens/validation on state-changing requests; or retain bearer tokens only with a carefully documented threat model, short access lifetime, refresh rotation/revocation and strong XSS controls.

#### 8.2 Verify every API object-ownership boundary

The role helpers and queryset mixin are positive building blocks, but a few endpoints may explicitly use `AllowAny`, and not every action necessarily uses `RoleQuerySetMixin`.

**Recommended fix:** audit list, retrieve, update, delete and custom actions separately. Add cross-user tests proving a student cannot view another learner's records, an instructor cannot edit another instructor's course, and staff cannot use an admin-only mutation.

#### 8.3 OTP lifecycle and abuse controls

The inspected 2FA email flow hashes an OTP for checking but also writes the plaintext OTP into the challenge model's `otp_code` field. Five-attempt limits are described in the existing audit, but a shared rate limiter is not evident from this review.

**Recommended fix:** remove plaintext OTP persistence; throttle by account and IP; enforce resend cooldown and atomic one-time consumption; invalidate sibling challenges; use generic anti-enumeration responses; monitor repeated failures.

#### 8.4 Sensitive uploaded files

The media handler explicitly protects verification and assignment-submission paths by requiring an active user and checking owner/instructor/admin relationships. Other media paths are served without the same private-file gate.

**Recommended fix:** classify every upload field; store sensitive files outside the public media namespace or use signed, short-lived downloads; validate file size, MIME and signatures; randomize storage keys; scan where appropriate.

### Medium priority

#### 8.5 Production transport and deployment configuration

Settings contain safe defaults for DEBUG/SECRET_KEY and a database SSL mode that prefers SSL for remote PostgreSQL. Still verify HTTPS redirect, secure session/CSRF cookies, HSTS, trusted proxy headers, allowed hosts, CORS and database TLS in production.

#### 8.6 CORS and CSRF

CORS is restricted to configured origins when DEBUG is false, and Django CSRF middleware is installed. Confirm the deployed origin list and CSRF strategy match the actual auth transport, especially if moving to HttpOnly cookies.

#### 8.7 Upload validation

The existing audit identifies filename-extension-based lesson upload category selection and limited visible size/MIME/signature validation. Apply an allowlist, size limit, server-side content inspection and private storage for confidential uploads.

#### 8.8 Zoom webhook security

Verify webhook signatures, timestamp tolerance, replay protection and idempotency. Keep webhook secrets outside source control and rotate credentials if they have ever been committed.

#### 8.9 Audit integrity and coverage

Selected actions write audit entries, but complete coverage, retention, immutability and export permissions are not established. Log role grants, account provisioning, verification decisions, grading, course publication, financial changes, file access and privileged configuration changes.

#### 8.10 Error handling and operational observability

Broad exception suppression can hide data integrity problems and outages. Use structured logs with request IDs, explicit error responses and monitored retries for non-critical side effects.

---

## 9. Performance and data design

1. **Normalize course content:** model course sections and lessons as relational tables with unique ordering and foreign keys. This supports independent permissions, concurrent edits, reporting and integrity checks.
2. **Bound aggregate work:** the staff dashboard serializes broad course querysets and loops over monthly periods. Use database aggregates, select/prefetch carefully, paginate client rosters and cache suitable dashboard summaries.
3. **Index access paths:** index enrollment student/course/date, progress learner/course/lesson, assignment ownership/due dates and frequently filtered status fields.
4. **Use atomic service operations:** enrollment, completion, grading and certificate issuance should be transactionally consistent.
5. **Move long tasks off request threads:** send credential emails, notifications, certificate PDFs and Zoom synchronization through a retryable background task system.
6. **Use idempotency:** prevent duplicate submissions, enrollment operations, webhook events and certificate generation.
7. **Paginate consistently:** do not return unbounded audit logs, messages, students, enrollments or analytics rows.
8. **Instrument query volume:** add performance tests for high-volume staff dashboards and course detail responses.

---

## 10. Testing strategy

### Backend tests

- Login, invalid credentials, 2FA success/failure/expiry/replay, backup code one-time use, refresh rotation and logout revocation.
- Every RBAC class for anonymous/student/instructor/staff/admin/superuser.
- Object ownership for retrieve/update/delete/custom actions.
- Course publish/edit rules and nested lesson ID handling.
- Enrollment uniqueness and payment-state boundaries.
- Lesson progress completion, certificate generation and retry behavior.
- Assignment file access by learner, assigned instructor and admin only.
- Quiz answer validation and submission ownership.
- Zoom signature/replay/idempotency behavior.
- Audit event coverage and permission-restricted export.
- Upload size/type/signature validation.

### Frontend tests

- Startup session restoration and expired-token handling.
- Login and 2FA challenge UX.
- Role-gated route navigation for each panel.
- Service-layer 401 refresh behavior.
- Loading/error/empty/success states.
- Student learning path from course enrollment through lesson completion and certificate display.
- Staff authoring, assignment grading and live-class scheduling.
- Admin user/verification and audit-log workflows.
- Build and lint checks in CI.

### API contract checks

Maintain an endpoint inventory with method, route, role, permission code, ownership rule and request/response schema. Generate OpenAPI from DRF and use generated TypeScript types where practical. A CI test should compare frontend endpoint usage with mounted backend routes so route drift is caught before deployment.

---

## 11. Known gaps and verification boundaries

| Area | What source review supports | What still needs verification |
|---|---|---|
| Backend stack | Django/DRF, SimpleJWT and PostgreSQL configuration | Exact deployed versions and production topology |
| Frontend stack | React/TypeScript/Vite/Router/Axios/Tailwind dependencies | Browser runtime and production build behavior |
| RBAC | Role resolver, permission classes and queryset mixin exist | Complete per-endpoint application and object-level coverage |
| Authentication | JWT, refresh rotation, blacklist configuration and 2FA code exist | Production migrations, delivery, throttling and session lifecycle |
| Private media | Verification/submission path checks are implemented | Every upload path and object-storage policy |
| Payments | App/service/UI references exist | Working models, route mounting, checkout, refunds and reconciliation |
| Live classes | Zoom settings, webhook and meeting routes exist | Signature/replay validation and production provider setup |
| Audit | Audit utilities and selected events exist | Coverage, immutability, retention and monitoring |
| Frontend roles | Student/staff/admin route groups exist | Exact consistency with backend role serializer values |
| Tests | Test modules are present in several apps | Full test suite results; this review did not run tests |

---

## 12. Recommended implementation order

### P0 — Before production exposure
1. Move authentication to HttpOnly Secure cookies with CSRF protection, or formally harden the bearer-token design.
2. Run an endpoint-by-endpoint RBAC and object-ownership test matrix.
3. Remove plaintext OTP persistence and add account/IP throttling, cooldowns and one-time atomic challenge consumption.
4. Restrict sensitive files to private storage and validate all uploads.
5. Verify production secrets, HTTPS, CORS, host, database TLS and webhook security.

### P1 — Correct feature and data consistency
1. Reconcile frontend services/pages with mounted backend APIs.
2. Implement or clearly disable payments, subscriptions, memberships and coupons end-to-end.
3. Normalize course sections/lessons and high-write JSON collections.
4. Replace swallowed exceptions with typed errors and observable failures.
5. Make enrollment/progress/certificate side effects transactional and retryable.

### P2 — Reliability and scale
1. Optimize dashboard aggregation and pagination.
2. Add OpenAPI and frontend/backend route contract checks.
3. Add structured logging, metrics, health/readiness endpoints and alerting.
4. Add CI tests for RBAC, ownership, core student learning, staff authoring and admin operations.
5. Document backup/restore, data retention, deployment migrations and secret rotation.

---

## 13. Local development

The repository README describes the following local workflow.

### Backend

```powershell
cd lms_backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

The backend API root is `http://localhost:8000/api/v1/`.

### Frontend

```powershell
cd lms_frontend
npm install
npm run dev
```

Vite's development server is typically available at `http://localhost:5173`, subject to local configuration.

### Build and lint

```bash
npm run build
npm run lint
```

Run backend tests from `lms_backend` with the Django test runner after configuring a disposable test database and the required environment variables.

---

## 14. Source navigation

Useful starting points in the repository:

- [Backend settings](../lms_backend/config/settings.py)
- [Backend root URLs](../lms_backend/config/urls.py)
- [Role permission implementation](../lms_backend/apps/roles_permissions/permissions.py)
- [Role queryset/audit mixins](../lms_backend/apps/roles_permissions/mixins.py)
- [Account views](../lms_backend/apps/accounts/views.py)
- [Authentication views](../lms_backend/apps/authentication/views.py)
- [Frontend routes](../lms_frontend/src/App.tsx)
- [Authentication context](../lms_frontend/src/context/AuthContext.tsx)
- [Protected route](../lms_frontend/src/components/auth/ProtectedRoute.tsx)
- [Axios API client](../lms_frontend/src/services/api.ts)
- [Cookie/session utilities](../lms_frontend/src/utils/cookies.ts)
- [Existing audit report](LMS_CODEBASE_AUDIT.md)

---

## 15. Conclusion

The LMS has a broad modular foundation and a clear three-panel frontend with a centralized API integration layer. Its strongest architectural pieces are the domain-separated Django apps, explicit role-resolution/permission helpers, JWT refresh rotation configuration, private checks for selected uploaded documents, and role-aware route organization.

The main risk is not absence of features but **inconsistent implementation depth across the feature surface**. Before treating the platform as production-ready, prioritize server-side ownership tests, token/OTP hardening, private upload controls, route-to-UI reconciliation, and observable transactional workflows. The presence of a frontend page or an app package alone should never be taken as proof that the corresponding backend capability is implemented and securely accessible.
