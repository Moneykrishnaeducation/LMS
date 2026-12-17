# Role-Based Backend Restructure Plan

## Decision

The backend's application-facing source layout will be organized around four operational roles:

- `apps/admin/`
- `apps/staff/`
- `apps/instructors/`
- `apps/students/`

Shared identity and cross-role infrastructure remain separate:

- `apps/accounts/` — the single `accounts.User` identity model and account/profile services.
- `apps/authentication/` — login, JWT, OTP, password reset, and authentication endpoints.
- `apps/roles_permissions/` — role assignments, permission policies, and authorization helpers.
- `apps/organizations/` — tenant/organization ownership and shared organization configuration.
- `config/` — Django settings, URL composition, ASGI/WSGI, middleware, and deployment configuration.

Each role package will have one `models.py`, one `serializers.py`, one `views.py`, and one `urls.py`. Feature models and API operations will be grouped by business ownership, not duplicated by role. A role may access another role's resources through permissions and scoped APIs.

## Feature ownership

| Role/package | Owned capabilities |
|---|---|
| Admin | platform configuration, user/role administration, organization administration, course/category approval, finance operations, coupons, memberships/subscriptions, CMS, analytics, audit logs, support administration, email campaigns, platform notifications |
| Staff | learner support and case handling, learner administration, enrollment operations, attendance administration, live-class operations, moderation, operational reporting |
| Instructors | course authoring, lessons, assignments, quizzes, grading, live-class teaching, learner progress review, instructor-facing messaging and reviews |
| Students | learner profile, course discovery/enrollment, learning progress, assignment submissions, quiz attempts, certificates, community participation, learner messaging, course reviews |
| Shared | identity, authentication, role/permission rules, organizations, notification delivery primitives, audit/event utilities |

Ownership is not exclusive access. For example, instructors author courses, admins approve them, and students enroll in published courses. Those are one shared course domain with role-scoped actions, not three copies of a Course model.

## Target source layout

```text
lms_backend/
├── config/
│   ├── settings.py
│   ├── urls.py
│   ├── asgi.py
│   ├── wsgi.py
│   └── middleware.py
├── apps/
│   ├── accounts/
│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── views.py
│   │   └── urls.py
│   ├── authentication/
│   ├── roles_permissions/
│   ├── organizations/
│   ├── admin/
│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── views.py
│   │   └── urls.py
│   ├── staff/
│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── views.py
│   │   └── urls.py
│   ├── instructors/
│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── views.py
│   │   └── urls.py
│   └── students/
│       ├── models.py
│       ├── serializers.py
│       ├── views.py
│       └── urls.py
└── manage.py
```

## Safe migration sequence

The existing repository currently has separate Django domain apps. Removing those directories immediately would break imports, URL routing, model registration, admin registration, and foreign-key references. Therefore the migration is deliberately staged:

1. Inventory every model, serializer, view, URL, signal, task, admin registration, and import in the current domain apps.
2. Assign every model to exactly one owning role or shared package. Record the current `db_table`, foreign-key targets, constraints, indexes, and public API route.
3. Move code into the role packages while preserving existing database table names and public API paths. Keep compatibility imports during the transition so frontend calls and internal imports continue to work.
4. Add tests for model registration, role access, API route parity, and representative workflows across all four roles.
5. Reconcile Django app labels and migration history on a disposable copy of the existing database. Never create duplicate tables or apply a schema-changing migration to production without a backup and a reviewed migration plan.
6. Remove legacy domain packages only after all imports, URL includes, model references, admin registrations, and tests have moved.
7. Run the full backend test suite and frontend API compatibility checks before updating the pull request.

## Non-negotiable compatibility requirements

- Keep one shared `accounts.User` model. Role-specific profiles remain one-to-one extensions of that identity.
- Do not duplicate a domain model simply because multiple roles use it.
- Preserve existing database tables and records; avoid table renames and destructive migrations.
- Preserve existing `/api/v1/` routes and request/response contracts unless a separately versioned API change is approved.
- Keep all work on `fix/backend-hardening`. Do not merge to `main` or deploy without explicit approval.

## Current implementation status

This document establishes the approved target architecture and ownership map. The repository still contains its legacy domain app packages; they must not be deleted until the staged migration above has moved their code and passed compatibility checks. The initial role-profile layer and shared-user provisioning work remain in place.
