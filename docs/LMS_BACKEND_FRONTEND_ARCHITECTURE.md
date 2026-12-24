# LMS Backend and Frontend Architecture

**Reviewed:** 2026-12-23
**Scope:** Current repository source in `lms_backend/` and `lms_frontend/`. This is a code-based architecture map, not a deployment certification or a claim that every visible screen has a working API.

Use this alongside the [codebase audit](./LMS_CODEBASE_AUDIT.md). The audit tracks risks and follow-up work; this document explains the current system boundaries and principal data and request flows.

## 1. System at a glance

The repository is a single Django project and a React single-page application. Django REST Framework exposes the versioned API; PostgreSQL is the configured database. The Vite development server proxies API and media requests to Django. Django can serve the built SPA from `lms_frontend/dist` when that build exists.

```mermaid
flowchart LR
    Browser[Browser]
    Vite[Vite dev server :5173]
    Django[Django + DRF :8000]
    DB[(PostgreSQL)]
    Media[(Django media directory)]
    SMTP[SMTP or local mail server]
    Zoom[Zoom API and webhook]
    BuiltSPA[Built React SPA]

    Browser -->|UI in development| Vite
    Vite -->|/api and /media proxy| Django
    Browser -->|optional direct API| Django
    Django --> DB
    Django --> Media
    Django --> SMTP
    Django --> Zoom
    Django -->|root and SPA fallback| BuiltSPA
```

The serving arrangements above are derived from [Vite configuration](../lms_frontend/vite.config.ts) and [Django URL configuration](../lms_backend/config/urls.py). No production reverse-proxy, container, or orchestration configuration is defined by this diagram.

### Technology and entry points

| Area                              | Observed implementation                                                                                                                               |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend                           | Django 5.2, Django REST Framework, SimpleJWT with token blacklist support, CORS middleware                                                            |
| Backend configuration             | `lms_backend/config/settings.py`, `lms_backend/config/urls.py`                                                                                    |
| Backend application domains       | Eight installed apps: `accounts`, `authentication`, `roles_permissions`, `organizations`, `admin`, `staff`, `instructors`, `students` |
| Data store                        | PostgreSQL, configured using environment variables                                                                                                    |
| Frontend                          | React 19, TypeScript, React Router, Axios, Tailwind CSS 4, Vite                                                                                       |
| Frontend entry points             | `lms_frontend/src/main.tsx` → `src/App.tsx`                                                                                                      |
| API client and browser auth state | `lms_frontend/src/services/api.ts`, `src/context/AuthContext.tsx`                                                                                 |
| Local mail                        | SMTP settings or the repository's local mail-server command                                                                                           |
| External meeting provider         | Zoom API and webhook integration                                                                                                                      |

The root README now reflects the eight consolidated backend domains; use the installed-app list above and the active route table below as the source of truth for implementation details.

## 2. Backend architecture

### Domain responsibilities

Apps are consolidated by operational domain. Many endpoint modules are nested under these apps (for example, course and lesson APIs are implemented under `apps/instructors`).

| Installed app         | Main responsibilities and representative data                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `accounts`          | Custom `User`, shared user profile, admin profile, user/account management                                                      |
| `authentication`    | Cookie JWT login/refresh/logout, sessions, password reset, email verification, TOTP/email 2FA                                     |
| `roles_permissions` | Roles, permissions, role-permission assignments, and user-role assignments                                                        |
| `organizations`     | Organizations and organization membership                                                                                         |
| `instructors`       | Courses/categories, assignments/submissions, quizzes, certificates, live classes, participants, Zoom records, instructor profiles |
| `students`          | Student profiles/verification, enrollments, lesson progress, community posts, reviews, notifications                              |
| `staff`             | Staff profiles, attendance, conversations/messages, support tickets                                                               |
| `admin`             | Admin dashboard/analytics, audit/activity logs, CMS pages, email campaigns/templates                                              |

The `admin` app label is also the namespace for operator and platform-wide functionality; it is not the Django admin site. Django's built-in administration is separately mounted at `/django-admin/`.

### Request path

```mermaid
flowchart LR
    Client[React client or API consumer]
    URL[config.urls]
    DRF[DRF view or ViewSet]
    Auth[CookieJWTAuthentication]
    Perm[Permission and ownership checks]
    Serializer[Serializer validation and representation]
    Model[Django model and ORM]
    DB[(PostgreSQL)]

    Client --> URL --> DRF
    DRF --> Auth
    Auth --> Perm
    Perm --> Serializer
    Serializer --> Model --> DB
    DB --> Model --> Serializer --> DRF --> Client
```

`IsAuthenticatedOrReadOnly` is the configured default permission, not a substitute for resource-specific access control. Inspect the concrete viewset permission classes, queryset restrictions, and write handlers for any API whose authorization matters.

### Mounted API surface

The API is rooted at `/api/v1/`. The following prefixes are explicitly included in `config.urls`; router registrations beneath them provide resource routes.

| Prefix                                                                        | Main API area                                                                 |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `auth/`, `accounts/`                                                      | Login/session/security and users/profiles                                     |
| `roles-permissions/`, `organizations/`                                    | Role management and organization membership                                   |
| `admin-panel/`, `students/`, `staff/`, `instructors/`                 | Role-specific profiles, dashboards, student verification and staff operations |
| `courses/`, `lessons/`, `enrollments/`, `learning-progress/`          | Catalog, authoring, course study, enrollment, progress, wishlist/bookmarks    |
| `assignments/`, `quizzes/`, `certificates/`                             | Assessment, submissions/grading, certificate issue and verification           |
| `live-classes/`, `meetings/`, `attendance/`, `webhooks/zoom/`         | Live class lifecycle, meeting aliases, attendance and Zoom callbacks          |
| `community/`, `messaging/`, `reviews/`, `notifications/`              | Learner communication and engagement                                          |
| `email-marketing/`, `support/`, `cms/`, `analytics/`, `audit-logs/` | Operations and administration                                                 |

Additional root routes include the API discovery view, `/django-admin/`, `/media/...`, and the React SPA fallback. The API discovery response's `"status": "healthy"` is a static response field; it does not demonstrate database, email, or Zoom readiness.

#### Defined but not mounted

URL configurations exist for `payments`, `subscriptions`, `memberships`, and `coupons`, but `config.urls` does not include them under `/api/v1/`. The frontend service layer calls paths such as `/payments/orders/`, `/subscriptions/subscriptions/`, `/memberships/membership-plans/`, and `/coupons/coupons/`. Those calls have no matching route in the current root API configuration and should be treated as unavailable until the routes and underlying behavior are implemented and mounted.

Payment/order models and viewsets are not established in the current installed app models. An endpoint helper or an imported admin screen is not evidence that checkout, transactions, subscription billing, or refunds work.

### Core data relationships

The diagram shows selected relational links found in the Django models. It is intentionally not a complete schema. Course sections/lessons, course reviews/bookmarks/wishlist IDs, community comments, and assignment file collections include JSON/list fields rather than dedicated relational entities.

```mermaid
erDiagram
    USER ||--o| USER_PROFILE : has
    USER ||--o| STUDENT_PROFILE : has
    USER ||--o| STAFF_PROFILE : has
    USER ||--o| INSTRUCTOR_PROFILE : has
    USER ||--o{ USER_ROLE : receives
    ROLE ||--o{ USER_ROLE : assigned
    ROLE ||--o{ ROLE_PERMISSION : grants
    PERMISSION ||--o{ ROLE_PERMISSION : included

    COURSE_CATEGORY ||--o{ COURSE : classifies
    USER ||--o{ COURSE : instructs
    USER ||--o{ ENROLLMENT : enrolls
    COURSE ||--o{ ENROLLMENT : has
    USER ||--o{ LESSON_PROGRESS : tracks
    COURSE ||--o{ LESSON_PROGRESS : scopes

    COURSE ||--o{ ASSIGNMENT : contains
    USER ||--o{ ASSIGNMENT : creates
    ASSIGNMENT ||--o{ ASSIGNMENT_SUBMISSION : receives
    USER ||--o{ ASSIGNMENT_SUBMISSION : submits
    COURSE ||--o{ CERTIFICATE : awards
    USER ||--o{ CERTIFICATE : earns

    COURSE ||--o{ LIVE_CLASS : schedules
    USER ||--o{ LIVE_CLASS : hosts
    LIVE_CLASS ||--o{ LIVE_CLASS_PARTICIPANT : has
    LIVE_CLASS ||--o{ ZOOM_RECORDING : records
    USER ||--o{ COMMUNITY_POST : writes
    USER ||--o{ STUDENT_VERIFICATION : requests
    STUDENT_PROFILE ||--o{ STUDENT_NOTE : has
```

Important modeling details:

- `Course.sections` contains nested section/lesson content in JSON. `LessonProgress.lesson_id` is a numeric identifier and is not a foreign key to a lesson row.
- Enrollment enforces a unique `(student, course)` pair; progress enforces a unique `(student, lesson_id)` pair.
- Wishlist IDs and some other collections are stored on course JSON fields even though dedicated wishlist/bookmark API viewsets exist.
- The diagram's role/profile relations do not imply that every role is resolved identically in all permission checks; check `roles_permissions` and each view's authorization logic.

## 3. Authentication and request security

Current code uses backend-issued HttpOnly JWT cookies. It no longer stores access or refresh tokens in JavaScript-readable cookies or local storage.

```mermaid
sequenceDiagram
    participant UI as React app
    participant API as Django API
    participant Auth as Authentication views
    participant DB as PostgreSQL

    UI->>API: GET /api/v1/auth/csrf/
    API-->>UI: Set CSRF cookie
    UI->>Auth: POST /api/v1/auth/login/ + CSRF header
    Auth->>DB: Verify credentials and optional 2FA state
    alt 2FA required
        Auth-->>UI: Challenge token and delivery method
        UI->>Auth: POST /api/v1/auth/2fa/verify-login/
        Auth->>DB: Validate and consume challenge
    end
    Auth-->>UI: User response + HttpOnly access/refresh cookies
    UI->>API: Subsequent requests with cookies and CSRF on writes
    API->>DB: Authorize and execute request
```

Verified implementation details:

- `CookieJWTAuthentication` reads the configured `lms_access` cookie and enforces CSRF on state-changing authenticated requests.
- Login, 2FA completion, and refresh set backend-managed access and refresh cookies. Production defaults to secure cookies; local `DEBUG=True` defaults them to non-secure for HTTP development.
- The frontend sends credentialed requests and obtains a CSRF cookie before writes. User/session display data is held in React memory; the frontend's cookie helper does not expose auth token values to JavaScript.
- Refresh rotation and blacklist-after-rotation are configured. The backend exposes `/auth/refresh/`, but the current frontend Axios interceptor does not automatically retry a failed request through that endpoint.
- The frontend interceptor treats both HTTP 401 and 403 as session expiration. A 403 can represent a valid session lacking permission, so this behavior can log out a user on an authorization denial.
- `ProtectedRoute` enforces client-side navigation only. DRF permissions and resource ownership must remain the security boundary.

### Private media caveat

Verification and assignment-submission media are intended to be owner/instructor/admin restricted by `serve_media`. Its fallback cookie lookup currently uses the legacy name `zenler_access_token`, while authentication settings and login use `lms_access`. Since DRF cookie authentication does not run for this ordinary Django media view, verify authenticated document-preview/download behavior and reconcile the cookie lookup before relying on it.

## 4. Frontend architecture and navigation

The frontend is a browser SPA. `App.tsx` defines public, student, staff/instructor, and admin route groups. `MainLayout` is used for public-shell pages; authenticated workspaces use `DashboardLayout` and `ProtectedRoute`.

```mermaid
flowchart TD
    Browser[Browser URL]
    Router[BrowserRouter and AppRoutes]
    Public[Public shell: landing, catalog, course detail, live classes, reviews, login]
    Guard[ProtectedRoute: session loading and role gate]
    Student[Student workspace]
    Staff[Staff and instructor workspace]
    Admin[Admin workspace]
    API[Central API service]
    Backend[DRF API]

    Browser --> Router
    Router --> Public
    Router --> Guard
    Guard --> Student
    Guard --> Staff
    Guard --> Admin
    Public --> API
    Student --> API
    Staff --> API
    Admin --> API
    API --> Backend
```

### Active route map

| Route group      | Active path examples                                                                                                                                                                                                                                                                                                                                  | Purpose                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Public           | `/`, `/courses`, `/courses/:id`, `/live-classes`, `/reviews`, `/login`                                                                                                                                                                                                                                                                    | Marketing, catalog/detail, public class/review pages, sign-in |
| Student          | `/student/dashboard`, `/student/my-courses`, `/student/my-progress`, `/student/assignments`, `/student/quiz/:quizId`, `/student/certificates`, `/student/live-classes`, `/student/community`, `/student/messages`, `/student/wishlist`, `/student/profile`, `/student/settings`                                               | Learner experience                                            |
| Study player     | `/student/learning/:lesson_id`, `/learn/:courseId/lesson/:lessonId`                                                                                                                                                                                                                                                                               | Full-screen protected lesson player                           |
| Staff/instructor | `/staff/dashboard`, `/staff/my-courses`, `/staff/course-create`, `/staff/course-edit/:id`, `/staff/lessons`, `/staff/students`, `/staff/assignments`, `/staff/quiz-management`, `/staff/live-classes`, `/staff/attendance`, `/staff/community`, `/staff/messages`, `/staff/reviews`, `/staff/reports`, `/staff/profile` | Authoring and teaching operations                             |
| Admin            | `/admin/dashboard`, `/admin/users`, `/admin/verifications`, `/admin/courses`, `/admin/categories`, `/admin/enrollments`, `/admin/live-classes`, `/admin/assignments`, `/admin/quizzes`, `/admin/certificates`, `/admin/community`, `/admin/reviews`, `/admin/reports-analytics`, `/admin/audit-logs`                      | Platform administration                                       |

Additional route behavior:

- `/register` redirects to `/login`; the frontend `Register` page component is not routed.
- `/instructor` and `/instructor/*` redirect to `/staff/dashboard`.
- Some admin pages are imported but their routes are commented out, including payments, subscriptions, memberships, roles/permissions, CMS, settings, email marketing, notifications, and coupons. An imported component is not an active route.
- Public route definitions are not wrapped in `ProtectedRoute`; actual public data access depends on backend view permissions.

### Frontend service boundary

`src/services/api.ts` centralizes Axios configuration and methods grouped around identity, users, verification, courses, lessons, student learning, assessments, live classes, certificates, community, messaging, reviews, attendance, analytics, CMS, and administration. It also normalizes some response shapes.

The request client uses relative `/api/v1`, `withCredentials`, and a 30-second timeout. Vite proxies `/api` and `/media` to the local Django server. Many service methods catch request errors and return values such as `[]`, `null`, or `false`. A caller may therefore see a successful-looking empty state instead of the distinction between no data and an API/network failure.

## 5. Representative user journeys

### Learner study journey

```mermaid
flowchart LR
    Browse[Browse course catalog] --> Detail[Open course details]
    Detail --> Enroll[Create or receive enrollment]
    Enroll --> Player[Open lesson player]
    Player --> Progress[Save lesson progress]
    Progress --> Assessment[Submit quiz or assignment]
    Assessment --> Complete[Reach course completion]
    Complete --> Certificate[Claim or receive certificate]
```

The main data path is `Course → Enrollment → LessonProgress`, with assignment/quiz records and certificate records associated with course and learner. Completion side effects such as certificate generation should be checked in the corresponding service/view code; the diagram represents the product path, not a guarantee of transactional completion.

### Instructor content operations

```mermaid
flowchart LR
    Instructor[Staff or instructor] --> Course[Create or edit course]
    Course --> Sections[Manage nested sections and lessons]
    Course --> Class[Schedule live class]
    Course --> Assignment[Publish assignment or quiz]
    Learners[Enrolled learners] --> Work[Submit work and attend]
    Work --> Grade[Instructor grades or records attendance]
```

Course structure is currently partly JSON-backed, while assignments, submissions, live classes, and attendance use separate relational records.

## 6. Operational setup and configuration

For local development, the root README describes starting Vite on port `5173`, Django on port `8000`, and optionally the local mail server. Django reads environment variables from `lms_backend/.env` or the repository-root `.env`; `.env.example` contains configuration names and placeholder values.

Key configuration groups in `config/settings.py`:

- Database credentials, host, port, and PostgreSQL SSL mode.
- `DEBUG`, `SECRET_KEY`, `ALLOWED_HOSTS`, CORS allowed origins, and CSRF trusted origins.
- JWT lifetimes, cookie attributes, and request throttling rates.
- SMTP settings, `FRONTEND_URL`, and Zoom credentials/webhook secret.
- Static/media roots, HTTPS redirect, secure cookies, and HSTS.

Outside debug mode, settings reject missing/placeholder secret key or database password. Production operators still need to supply real secrets, trusted origins, TLS/proxy configuration, and external service configuration. Do not copy secret values into this document.

## 7. Integration gaps and engineering priorities

These are code-observed risks, not assumptions about production configuration:

1. **Route-to-client parity:** mount or remove the frontend calls for payments, subscriptions, memberships, and coupons; document unavailable features explicitly.
2. **Auth error semantics:** call refresh intentionally where required and distinguish invalid/expired sessions (401) from insufficient permissions (403) in the frontend.
3. **Private media authentication:** align the private media cookie name with configured auth cookies and test access for owner, instructor, admin, and unrelated user.
4. **Error visibility:** replace broad service-level empty fallbacks for critical reads/writes with typed errors and clear loading/error/empty UI states.
5. **Authorization guarantees:** add endpoint-level role and ownership tests; do not rely on React route checks.
6. **Content model integrity:** consider relational sections/lessons and collection tables where concurrent edits, constraints, or reporting require them.
7. **Operational readiness:** provide verified health/readiness checks, structured logs, backup/restore procedures, and monitoring for mail, Zoom callbacks, authentication, and background side effects.

## 8. Source map

| Topic                                                  | Main source                                                                                                                                                                                                                                        |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API mounting and SPA/media serving                     | [config/urls.py](../lms_backend/config/urls.py)                                                                                                                                                                                                     |
| Django apps, auth, database, CORS, deployment settings | [config/settings.py](../lms_backend/config/settings.py)                                                                                                                                                                                             |
| Authentication cookie and CSRF handling                | [cookie_auth.py](../lms_backend/apps/authentication/cookie_auth.py), [authentication.py](../lms_backend/apps/authentication/views/authentication.py)                                                                                                 |
| Backend domain models                                  | [accounts/models.py](../lms_backend/apps/accounts/models.py), [instructors/models.py](../lms_backend/apps/instructors/models.py), [students/models.py](../lms_backend/apps/students/models.py), [staff/models.py](../lms_backend/apps/staff/models.py) |
| Frontend route table                                   | [App.tsx](../lms_frontend/src/App.tsx)                                                                                                                                                                                                              |
| Frontend API service                                   | [api.ts](../lms_frontend/src/services/api.ts)                                                                                                                                                                                                       |
| Frontend auth state and guard                          | [AuthContext.tsx](../lms_frontend/src/context/AuthContext.tsx), [ProtectedRoute.tsx](../lms_frontend/src/components/auth/ProtectedRoute.tsx)                                                                                                         |
| Local API/media proxy                                  | [vite.config.ts](../lms_frontend/vite.config.ts)                                                                                                                                                                                                    |
