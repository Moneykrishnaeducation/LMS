# Role-Based Backend Architecture

## Architecture decision

The LMS uses one authentication identity: `apps.accounts.User` (`AUTH_USER_MODEL = "accounts.User"`). Role-specific profile records extend that identity; they do not create separate login tables, passwords, JWT subjects, or authentication flows.

## Role ownership

| Responsibility | Django app | Model |
|---|---|---|
| Shared identity and login | `accounts` | `User` |
| Shared contact/profile information | `accounts` | `UserProfile` |
| Administrator-specific metadata | `accounts` | `AdminProfile` |
| Staff employment metadata | `staff` | `StaffProfile` |
| Instructor professional metadata | `instructors` | `InstructorProfile` |
| Student learning metadata | `students` | `StudentProfile` |
| Role assignments and granular permissions | `roles_permissions` | `Role`, `UserRole`, `Permission`, `RolePermission` |

Domain apps such as courses, enrollments, assignments, quizzes, attendance, certificates, and live classes remain shared business domains. They should not be duplicated into one app per role.

## Profile provisioning

`apps.accounts.role_profiles.ensure_role_profile` provisions the profile associated with a role and is safe to call repeatedly. Account registration and authorized role changes use this service. Existing accounts can be backfilled with the idempotent script `apps/accounts/backfill_role_profiles.py`.

The backfill respects active, non-expired `UserRole` assignments. Legacy accounts without a role assignment should fall back to existing Django flags (superuser -> admin, staff -> support staff, otherwise student).

## API and compatibility

- The existing shared User model, primary keys, JWT identity, and current API paths remain unchanged.
- Role profile tables are additive; existing student and staff profile records are retained.
- InstructorProfile is intentionally excluded from the instructors app's automatic generic viewset registration. It must only be exposed through a purpose-built, permission-checked endpoint.
- Do not expose profile model fields through generic `fields = "__all__"` endpoints.

## Migration and rollout

Before deployment, generate and inspect migrations in the backend environment:

```powershell
python manage.py makemigrations accounts instructors
python manage.py migrate --plan
python manage.py migrate
python manage.py shell < apps/accounts/backfill_role_profiles.py
python manage.py check
python manage.py test apps.accounts
```

Important: the repository currently lacks committed initial migrations for several legacy apps. Do not run generated initial migrations blindly against an existing production database. First compare the generated migration operations with the live schema and migration history, establish a baseline for existing tables, and ensure the two new profile tables are created exactly once. Back up the database before any production migration. The rollout is additive: it does not replace `accounts.User`, rename existing tables, or delete legacy profiles. Keep the change on `fix/backend-hardening` until CI and API compatibility checks pass.
