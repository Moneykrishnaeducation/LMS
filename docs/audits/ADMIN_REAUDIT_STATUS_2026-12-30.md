# Admin Section Re-Audit — Improvement Status and Remaining Work

**Audit date:** 2026-12-30  
**Repository:** `Moneykrishnaeducation/LMS`  
**Branch:** `feature/eight-app-backend-restructure`  
**Audited HEAD:** `e9bc8f86c0222456ef367a0251751a0b4c72a9e5`  
**Previous audit commit:** `2625b95ebb64ebc9377cc11cd18c6ce16f8d810a`

## 1. Executive summary

The latest update adds a focused admin workflow API test class and a GitHub Actions backend test workflow. This is a meaningful improvement in regression-test coverage and CI automation.

However, the previous critical course-management regression is **still present** in the current source. The account privilege methods remain inside `CourseViewSet`, even though that viewset uses `CourseSerializer` and the `Course` model has no account privilege fields. Course create, update and delete therefore remain expected to fail.

The latest commit message refers to tracking an `lms_admin 0003` migration, but the current repository tree contains only `0001_initial.py` and `0002_emaillog_body_text.py` under `lms_backend/admin/migrations/`. Verify whether the migration was intentionally omitted, generated elsewhere, or the commit message is stale.

**Overall assessment:** test coverage and CI setup have improved; core admin CRUD and role-policy defects still require correction. This is a static source review. CI execution results and runtime test results were not available to this audit.

## 2. What has improved

| Area | Current evidence | Assessment |
|---|---|---|
| Admin endpoint access tests | `AdminWorkflowAuditTests.test_admin_endpoints_reject_student_and_staff` checks student and staff are denied access to `/api/admin/users/`. | Improved; extend to anonymous and inactive users and every admin route family. |
| Refresh-token regression test | `test_invalid_refresh_returns_401` checks invalid refresh cookie returns 401. | Improved; add expired, revoked, missing-cookie, rotation and CSRF cases. |
| User privilege protection | `test_non_superuser_cannot_grant_superuser_or_self_delete` checks a non-superuser admin cannot grant superuser or delete itself. | Improved but incomplete; it does not test contradictory role/flag payloads or other admin-target transitions. |
| Upload validation test | `test_upload_rejects_disallowed_extension` checks an HTML upload is rejected. | Improved; extension-only validation does not establish file-content safety. |
| Zoom webhook signature test | `test_zoom_webhook_signature_validation` checks a bad signature is rejected and a correctly signed request is accepted. | Improved; timestamp freshness, replay and duplicate-event handling remain untested. |
| Review ownership and moderation | `test_review_ownership_and_moderation` checks another student cannot edit a review and admin can reject it. | Improved; add owner update/delete, staff moderation, field tampering and visibility cases. |
| Certificate issuance | `test_certificate_issuance_is_idempotent` calls the issuance service twice and checks only one certificate exists. | Improved; add concurrency, eligibility and revoked/reissued cases. |
| Audit redaction | `test_audit_middleware_redacts_secrets` checks password and API key redaction in an audit payload. | Improved; add nested values, query parameters, headers, multipart and exception payloads. |
| Backend CI | `.github/workflows/backend-tests.yml` runs Django check, migration generation, migrate and test commands against PostgreSQL. | Improved automation; migration-generation strategy needs review (see §5). |

These are test cases present in source. Their passing status is not confirmed in this audit.

## 3. Critical issues still present

### ADM-NEW-01 — Critical — CourseViewSet still contains user-account privilege logic

**File:** `lms_backend/admin/views/api.py`  
**Class:** `CourseViewSet`

The current class still defines:
- `perform_create()` that reads role/superuser data and passes `is_staff` to `serializer.save()`;
- `perform_update()` that reads `target.is_superuser`;
- `perform_destroy()` that reads `instance.is_superuser`.

But:
- `CourseViewSet.serializer_class` is `CourseSerializer`;
- `CourseSerializer.Meta.model` is `Course`;
- the `Course` model has no `is_staff`, `is_superuser` or `role` fields.

**Expected impact:**
- Course create passes an unsupported `is_staff` keyword to the Course model when that field is not in request data.
- Course update accesses a missing `Course.is_superuser` attribute.
- Course delete accesses a missing `Course.is_superuser` attribute.

**Required fix:** remove all account-privilege logic from `CourseViewSet`. Keep account-protection behavior only in `UserViewSet`. Add explicit API tests for course create, retrieve, update, partial update and delete.

**Important:** the new test class does not include course CRUD tests, so it currently does not protect against this regression.

### ADM-NEW-02 — High — Role and Django privilege flags can disagree

**Files:** `lms_backend/admin/views/api.py`, `lms_backend/admin/serializers/api.py`, `lms_backend/admin/permissions/roles.py`

`UserSerializer` excludes password, groups and user permissions but otherwise exposes model fields, including `role`, `is_staff` and `is_superuser`. `UserViewSet` derives `is_staff` from role only when the request does not explicitly provide it. The effective-role resolver treats `is_staff=True` as staff even when `role="student"`.

**Required fix:** enforce a single server-side role mapping. Reject or normalize contradictory combinations. Define whether a non-superuser admin may create/promote/deactivate another admin. Add a role-transition matrix test for actor role, target role, `role`, `is_staff` and `is_superuser`.

## 4. Other admin workflow improvements still required

| Priority | Area | Current issue / gap | Recommended action |
|---|---|---|---|
| High | Course curriculum update | `CourseSerializer.update()` deletes all existing sections when a `sections` list is supplied, then recreates sections and lessons. This can invalidate linked records or lose stable IDs. | Reconcile sections/lessons by ID; use explicit deletion semantics and transactional tests. |
| High | Generic admin serializers | `serializer_for()` uses `fields="__all__"` for many admin resources. | Replace with explicit writable/read-only fields and per-resource validation; protect server-managed ownership, status and audit fields. |
| High | Upload security | Upload endpoint validates extension and size, but does not validate actual file signature/content or scan files. | Add content inspection, malware scanning, storage access controls and safe download policy. |
| High | Zoom meeting provisioning | `LiveSessionViewSet.perform_create()` catches and suppresses all exceptions from Zoom meeting creation. | Persist provisioning state and safe error detail; expose failure to admin UI and add provider-failure tests. |
| High | Email campaigns | Sending is synchronous, one message per recipient, and response may include provider exception text. | Queue campaigns, sanitize client errors, add idempotency, recipient caps, suppression/unsubscribe and retry tracking. |
| High | Quiz import | Parsing and batch replacement need malformed/oversized input, empty replacement, atomic rollback and duplicate submission tests. | Bound inputs; validate full batch before writes; make replacement atomic and reject unintended empty replacement. |
| High | Signup lifecycle | Invitation expiry, one-time use, resend invalidation, concurrent approval and staff role boundaries require regression coverage. | Add token lifecycle and authorization tests. |
| Medium | Audit log | Current redaction test covers only password and API key request fields. Middleware also captures query/error payloads and client IP. | Expand redaction tests; verify proxy trust, PII minimization, retention and CSV formula-injection defenses. |
| Medium | Dashboard | Dashboard counts and frontend adapter can conceal partial source failures or use role filters that differ from effective-role rules. | Add aggregate consistency tests and explicit partial/error states in the adapter. |
| Medium | Admin route authorization | New access test checks only `/api/admin/users/`. | Parameterize access tests across every registered admin resource and custom action. |
| Medium | Migration integrity | CI currently runs `makemigrations --noinput` before migration application. | Prefer committed migrations and a `makemigrations --check --dry-run` gate; do not silently create migration files during CI. |

## 5. CI and migration review

**Workflow:** `.github/workflows/backend-tests.yml`

Positive:
- Uses PostgreSQL 16 rather than relying only on SQLite.
- Runs Django system checks.
- Applies migrations before running tests.
- Runs the backend test suite on pushes to the feature branch and pull requests.

Needs improvement:
1. The workflow currently runs `python manage.py makemigrations --noinput`. This can generate migrations in the CI workspace rather than requiring schema changes to be committed and reviewed.
2. Add `python manage.py makemigrations --check --dry-run` to fail when model changes have no committed migration.
3. Keep migration generation as a developer action; commit the resulting migration file.
4. Add a separate migration deployment/check stage where appropriate.
5. Confirm the latest commit's stated `lms_admin 0003` migration is actually present. The inspected branch tree currently lists only `0001_initial.py` and `0002_emaillog_body_text.py` in the admin migration directory.
6. Inspect the GitHub Actions run for this exact HEAD before marking any test as passed.

## 6. Test coverage added vs. missing

### Added in current source
- Admin endpoint denies student/staff.
- Invalid refresh token returns 401.
- Non-superuser cannot grant superuser or self-delete.
- Disallowed upload extension is rejected.
- Zoom signature validation.
- Review ownership and admin moderation.
- Certificate issuance idempotency.
- Audit payload secret redaction.

### Still missing or insufficient
- Course CRUD regression tests (urgent).
- User create/update/delete role-transition matrix.
- Anonymous and inactive account access to admin endpoints.
- Admin route/action permission coverage.
- Course sections and lesson reconciliation / cascade behavior.
- Upload MIME spoofing, file signature, size boundary and storage failure.
- Quiz import malformed file, large file, empty batch, invalid options and rollback.
- Email campaign audience authorization, large audience, duplicate sends, provider outage and error sanitization.
- Signup invitation expiry, replay, resend and concurrent approval.
- Zoom timestamp tolerance, replay protection, duplicate event and provisioning failure.
- Audit nested-secret redaction, query-string secrets and CSV formula injection.
- Dashboard aggregation and frontend adapter partial-failure behavior.

## 7. Recommended fix order

1. **Fix CourseViewSet immediately** and add course CRUD API tests.
2. **Enforce role invariants** in UserSerializer/UserViewSet and test the actor/target transition matrix.
3. **Replace broad generic serializer writes** with explicit field policies for high-impact resources.
4. **Protect curriculum integrity** by reconciling sections and lessons rather than deleting/recreating them.
5. **Make external workflows observable and resilient**: Zoom provisioning, email campaigns and signup invitations.
6. **Harden uploads and quiz imports** with content validation, size limits, atomicity and adversarial tests.
7. **Improve audit and dashboard reliability** with privacy-safe logs and explicit partial-data states.
8. **Tighten CI migration policy** and verify the actual GitHub Actions run.

## 8. Scope and confidence

Reviewed current branch source for:
- `lms_backend/admin/views/api.py`
- `lms_backend/admin/serializers/api.py`
- `lms_backend/admin/permissions/roles.py`
- `lms_backend/admin/models/lms.py`
- `lms_backend/admin/tests.py`
- `lms_backend/config/middleware.py`
- `lms_backend/config/auth_views.py`
- `lms_backend/admin/migrations/`
- `.github/workflows/backend-tests.yml`
- admin route registration and related audit documentation.

No local Django test run, migration run, frontend build, browser workflow or production integration test was executed. Do not interpret the presence of a test as evidence that it passes. The CourseViewSet issue is a source-level contract mismatch and should be treated as an active defect until fixed and covered by passing API tests.
