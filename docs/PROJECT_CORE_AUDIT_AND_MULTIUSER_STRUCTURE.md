# LMS Project Core Audit, Multi-User Improvements & Recommended Folder Structure

**Date:** 2026-12-23  
**Scope:** Full repository core (`lms_backend`, `lms_frontend`, root configuration, and multi-user interaction architecture)  
**Related Reports:** [LMS_CODEBASE_AUDIT.md](LMS_CODEBASE_AUDIT.md) · [BACKEND_AUDIT_PROS_CONS_AND_FIXES.md](BACKEND_AUDIT_PROS_CONS_AND_FIXES.md)

---

## 1. Current Project Core Overview

| Layer | Technology | Current State |
|---|---|---|
| **Backend (`lms_backend`)** | Django 5.2, DRF 3.18, SimpleJWT 5.5, PostgreSQL | Consolidated into 7 apps (`accounts`, `admin`, `authentication`, `organizations`, `roles_permissions`, `staff`, `students`); `HttpOnly` cookie JWT + CSRF; 76 tests passing (`manage.py check` clean). |
| **Frontend (`lms_frontend`)** | React 19, TypeScript, Vite 8, Tailwind v4, React Router 7, Axios | Role-grouped pages (`public`, `auth`, `student`, `staff`, `admin`) behind `AuthContext` + `ProtectedRoute`; single 2,448-line `src/services/api.ts`. |
| **Real-Time / Async** | WSGI (`wsgi.py`), `asgi.py` (unused for WS), `threading.Lock` email metrics | No WebSocket/SSE layer; no background worker queue (Celery/RQ); synchronous SMTP and certificate/notification side effects. |

---

## 2. Core Audit: Pros & Cons for Multi-User Interaction

### What Works Well (Pros)
1. **Single Identity & Role Consolidation:** One `accounts.User` table with `Role`/`UserRole`/`Permission` RBAC (`apps/roles_permissions`) cleanly supports users switching or holding Student, Staff, and Admin capabilities without separate auth tables.
2. **Cookie-Based Auth + CSRF:** `CookieJWTAuthentication` + `SessionAuthentication().enforce_csrf(request)` protects browser sessions against XSS token exfiltration.
3. **Clear Role-Separated UI Routing:** `lms_frontend/src/App.tsx` separates `/student/*`, `/staff/*`, `/admin/*`, and public routes with `ProtectedRoute` guards.
4. **Zoom & Email Integration Foundations:** Live class lifecycle, participant tracking (`LiveClassParticipant`), and webhook logging (`ZoomWebhookLog`) are already modeled.

### Core Weaknesses & Multi-User Bottlenecks (Cons)

#### A. Concurrency & Lost-Update Race Conditions (Critical for Multi-User)
- **Denormalized JSON Read-Modify-Write:** `Course.sections`, `Course.reviews`, `Course.wishlist_user_ids`, `Course.bookmarks`, `Quiz.questions`, `Quiz.attempts`, `CommunityPost.comments`, and `Conversation.messages` are mutated in Python by reading a JSON list, appending/editing, and calling `.save()`.
- **Multi-user impact:** When two students submit a quiz, upvote/comment on a community post, toggle a wishlist, or send messages in the same `Conversation` concurrently, **the second write silently overwrites the first** (no `select_for_update()` row locking or relational rows).

#### B. No Real-Time Transport Layer
- **Messaging, Notifications, Live Classes, and Community** rely solely on manual refresh or REST calls.
- **Multi-user impact:** Students and staff in `StudentMessages` / `StaffMessages`, live-class lobbies, or `Notification` feeds do not see live updates, typing/read receipts, or instant announcements.

#### C. Multi-Tenant / Organization Isolation Gap
- `Organization` and `OrganizationUser` exist in `apps/organizations`, but core domain models (`Course`, `Enrollment`, `LiveClass`, `SupportTicket`, `AuditLog`) have no `organization` foreign key or tenant query scoping.
- **Multi-user impact:** Multiple institutes/organizations cannot safely coexist on one deployment without seeing each other's courses or users.

#### D. Single-Process State & Synchronous Side Effects
- `config/email_metrics.py` stores counters in process memory (`threading.Lock`), which diverges across multiple WSGI/ASGI workers.
- Account provisioning emails, enrollment emails, certificate generation, and broadcast notifications run inline during HTTP requests, risking timeouts under concurrent load.

#### E. Frontend Monolith & Dead/Duplicate Files
- `lms_frontend/src/services/api.ts` is **2,448 lines** in a single file, coupling all roles, types, and endpoints.
- **Duplicate/stale files in `lms_frontend/src/`:**
  - `pages/student/`: `CoursePlayer.tsx` vs `StudentLearningPlayer.tsx`; `QuizView.tsx` vs `StudentQuiz.tsx`; `CertificatesView.tsx` vs `StudentCertificates.tsx`; `StudentPayments.tsx` & `StudentSubscriptions.tsx` (no backend endpoints).
  - `pages/staff/`: `CourseBuilder.tsx` / `CourseManager.tsx` / `InstructorDashboard.tsx` / `LiveClassScheduler.tsx` / `AssignmentGrading.tsx` alongside `Staff*` equivalents.
  - `pages/admin/`: `UserManagement.tsx` / `CourseApprovals.tsx` / `FinancialsView.tsx` / `SystemSettings.tsx` alongside `Admin*` equivalents, plus stray `src/image.png` and `src/pages/admin/image.png`.
- **Root & Backend Leftovers:** Root contains `scaffold_apps.py`, `RESTRUCTURE_NOTES.md`, `powershell.cmd`, and duplicate `requirements.txt`. Backend apps still contain legacy compatibility wrappers (`*_admin.py`, `emails.py` vs `*__emails.py`, empty `payments.py`/`subscriptions.py` stubs).

---

## 3. Core Improvements Roadmap

### Phase 1: Safe Multi-User Concurrency & Session Reliability
1. **Atomic Row Locking / Normalization:**
   - Short-term: Wrap JSON list mutations (`Quiz.attempts`, `Conversation.messages`, `CommunityPost.comments`, `Course.wishlist_user_ids`, `Course.reviews`) in `transaction.atomic()` with `select_for_update()`.
   - Medium-term: Normalize `Conversation`/`Message`, `CourseSection`/`CourseLesson`, `CourseReview`, `CourseWishlist`, and `QuizQuestion`/`QuizAttempt` into relational tables with proper foreign keys and indexes.
2. **Single-Flight Token Refresh on Frontend:**
   - Deduplicate concurrent `401` refresh calls in Axios (`refreshPromise` lock) so parallel dashboard requests do not race and trigger refresh-token reuse revocation.

### Phase 2: Real-Time Multi-User Interaction
1. **Enable ASGI + Django Channels (`apps/realtime`):**
   - Route `/ws/chat/<conversation_id>/`, `/ws/notifications/`, and `/ws/live-classes/<id>/` via `config/asgi.py` backed by Redis Channel Layer.
   - Authenticate WebSocket handshakes using the `HttpOnly` `lms_access` cookie.
2. **Background Task Queue (Celery / Dramatiq + Redis):**
   - Move bulk `broadcast_notification`, SMTP email dispatch, Zoom participant sync, and PDF certificate generation out of HTTP request handlers.

### Phase 3: Multi-Organization (Tenant) Scoping & Cleanup
1. **Tenant Scoping:** Add optional `organization` FK to `Course`, `LiveClass`, `SupportTicket`, and `UserRole`, plus a shared `TenantQuerySetMixin` in `apps/core/`.
2. **Codebase Hygiene:** Remove duplicate frontend pages and stray images, split `src/services/api.ts` into domain modules, archive/remove `scaffold_apps.py` and `RESTRUCTURE_NOTES.md`, and remove unused `payments.py`/`subscriptions.py` stubs (or implement them behind feature flags).

---

## 4. Recommended Project Folder Structure (Multi-User Ready)

```text
LMS/
├── docs/                                  # Architecture, audit, and API docs
├── infra/                                 # Docker, Nginx, CI/CD, Redis/Postgres configs
├── lms_backend/
│   ├── config/
│   │   ├── settings/                      # base.py, dev.py, prod.py (split from single settings.py)
│   │   ├── asgi.py                        # HTTP + WebSocket (Channels) entrypoint
│   │   ├── wsgi.py
│   │   ├── urls.py
│   │   └── celery.py                      # Async worker entrypoint
│   ├── apps/
│   │   ├── core/                          # Shared base models, pagination, upload validators, tenant mixins
│   │   ├── realtime/                      # WebSocket consumers (chat, notifications, live-class presence)
│   │   ├── accounts/                      # User, UserProfile, AdminProfile, provisioning services
│   │   ├── authentication/                # CookieJWTAuthentication, 2FA, password reset, sessions
│   │   ├── roles_permissions/             # Role, Permission, UserRole, RBAC mixins & permissions
│   │   ├── organizations/                 # Organizations, memberships, tenant isolation
│   │   ├── admin/                         # Analytics, AuditLog, CMS, Email Marketing
│   │   ├── staff/                         # Courses, Lessons, Quizzes, Assignments, LiveClasses, Attendance, Messaging, Support
│   │   │   ├── models/                    # Split large models.py by domain
│   │   │   ├── serializers/
│   │   │   ├── views/
│   │   │   ├── services/                  # Business logic (zoom_service, certificates, grading)
│   │   │   ├── tasks.py                   # Async tasks (Zoom sync, bulk emails)
│   │   │   └── tests/
│   │   └── students/                      # Enrollments, LessonProgress, Community, Reviews, Notifications, Verifications
│   │       ├── models/
│   │       ├── serializers/
│   │       ├── views/
│   │       ├── services/
│   │       ├── tasks.py
│   │       └── tests/
│   └── templates/emails/
└── lms_frontend/
    └── src/
        ├── app/                           # App.tsx, router.tsx, providers (AuthProvider, RealtimeProvider)
        ├── services/
        │   ├── http.ts                    # Axios instance + single-flight cookie refresh + typed errors
        │   ├── auth.api.ts
        │   ├── courses.api.ts
        │   ├── enrollments.api.ts
        │   ├── assessments.api.ts         # Quizzes & assignments
        │   ├── messaging.api.ts           # REST + WebSocket client helpers
        │   ├── liveClasses.api.ts
        │   ├── notifications.api.ts
        │   └── admin.api.ts
        ├── hooks/                         # useAuth, useWebSocket, useNotifications, usePagination
        ├── components/
        │   ├── common/                    # Modals, tables, error/empty states, file preview
        │   ├── layout/                    # MainLayout, DashboardLayout, Navbar, Sidebar
        │   ├── chat/                      # Shared multi-user messaging thread & composer
        │   ├── notifications/             # Live notification bell & feed
        │   └── course/                    # CourseCard, CurriculumAccordion, MediaUploader
        ├── pages/
        │   ├── public/                    # Landing, Catalog, CourseDetail, LiveClasses, Reviews
        │   ├── auth/                      # Login, 2FA, ForgotPassword
        │   ├── student/                   # Active student screens only (duplicates removed)
        │   ├── staff/                     # Active staff screens only (duplicates removed)
        │   └── admin/                     # Active admin screens only (duplicates removed)
        ├── types/                         # Split by domain (auth.ts, course.ts, messaging.ts, admin.ts)
        └── utils/                         # cookies.ts, duration.ts, validation.ts
```

---

## 5. Prioritized Implementation Checklist

| Priority | Action | Impact on Multi-User Interaction |
|---|---|---|
| **P0** | Wrap JSON list mutations (`Quiz.attempts`, `Conversation.messages`, `CommunityPost.comments`, `Course.reviews`, `Course.wishlist_user_ids`) in `transaction.atomic()` + `select_for_update()` | Prevents lost updates under concurrent users |
| **P0** | Add single-flight refresh lock in `lms_frontend/src/services/http.ts` | Prevents concurrent 401s from revoking active sessions |
| **P1** | Split `lms_frontend/src/services/api.ts` into domain modules & remove duplicate/dead pages | Eliminates merge conflicts and stale API callers |
| **P1** | Add Celery/Redis for emails, notifications, and certificate generation | Keeps multi-user requests fast and non-blocking |
| **P2** | Add Django Channels (`apps/realtime`) for chat, notifications, and live-class updates | Enables true real-time multi-user collaboration |
| **P2** | Normalize `Conversation`/`Message`, `CourseSection`/`Lesson`, and `QuizQuestion`/`Attempt` | Enables indexed queries, per-item permissions, and scale |
| **P3** | Add `organization` tenant scoping across domain models | Supports multi-institute / multi-tenant deployments |
