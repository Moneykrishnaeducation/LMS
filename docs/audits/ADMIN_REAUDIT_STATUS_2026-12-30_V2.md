# Admin Section Re-Audit — Improvements and Remaining Work

**Audit date:** 2026-12-30  
**Repository:** `Moneykrishnaeducation/LMS`  
**Branch:** `feature/eight-app-backend-restructure`  
**Audited HEAD:** `124dddfc32ca389187310866319bfda85787cb5b`  
**Comparison baseline:** `e9bc8f86c0222456ef367a0251751a0b4c72a9e5`

## 1. Executive summary

The latest admin changes address the most urgent defect from the previous audit: **the user-account privilege methods have been removed from `CourseViewSet`**. The admin test suite now includes a course CRUD flow and additional role/access regression cases. The backend CI workflow also now checks that model changes have corresponding committed migrations instead of generating migration files as part of the test job.

The re-audit still identifies important data-integrity, authorization, and operational risks. In particular, course curriculum updates still delete and recreate sections, generic serializers expose broad model fields, Zoom provisioning failures are swallowed, and email campaigns remain synchronous.

**Overall assessment:** the critical course CRUD source-level defect is fixed and regression coverage is materially better. Admin workflows are not yet fully hardened. This is a static source review; the current GitHub Actions run was still **in progress** when checked, so test success is not claimed.

## 2. What has improved since the previous audit

| Area | New evidence in current source | Status |
|---|---|---|
| Course CRUD | `CourseViewSet` now only sets `created_by` during creation. The unrelated `is_superuser` / `is_staff` account checks are no longer present in the course viewset. | **Improved — previous critical defect removed.** |
| Course CRUD regression coverage | `AdminWorkflowAuditTests.test_course_crud_flow` now exercises create, retrieve, partial update, and delete through the admin API. | **Improved — important regression coverage added.** |
| Role consistency | `test_user_role_invariants_and_transition_matrix` checks that a student role combined with `is_staff=True` is normalized to non-staff, and that a non-superuser admin cannot promote a student to admin. | **Improved — targeted cases added; matrix remains incomplete.** |
| Anonymous/inactive access | `test_anonymous_and_inactive_rejected_across_admin_routes` checks representative user, course, enrollment, audit-log and dashboard routes. | **Improved — representative coverage added; not every route/action.** |
| Admin access regression | The existing test continues to verify that student and staff accounts are denied access to the admin user endpoint. | **Improved — retain and broaden.** |
| Refresh-token handling | Invalid refresh-cookie behavior remains covered by a dedicated 401 test. | **Retained — more lifecycle cases are needed.** |
| Upload rejection | Disallowed file-extension rejection remains covered. | **Retained — does not prove content-level safety.** |
| Zoom webhook | Bad signature rejection and valid signature acceptance remain covered. | **Retained — replay and timestamp-freshness cases remain absent.** |
| Review moderation | Ownership denial and admin rejection are covered. | **Retained — role and field-level cases remain absent.** |
| Certificate issuance | Repeated issuance is checked for idempotency. | **Retained — concurrency and eligibility cases remain absent.** |
| Audit redaction | Password and API-key redaction are tested. | **Retained — broader sensitive-data locations remain untested.** |
| CI workflow | The workflow uses PostgreSQL 16 and runs Django checks, migration consistency checking, database setup and backend tests. | **Improved — current run must finish successfully before treating tests as passed.** |

### Course CRUD finding

The previous report identified account-privilege code in `CourseViewSet` that was incompatible with the `Course` model. That code is no longer present in the current class. The new CRUD test directly targets the affected API flow. This item should therefore be marked **fixed in source**, pending a successful CI result.

## 3. Issues that still need improvement

### ADM-01 — High — Course curriculum update can delete and recreate linked records

**File:** `lms_backend/admin/serializers/api.py`  
**Class:** `CourseSerializer.update()`

When the request includes a `sections` list, the current update path calls `course.sections.all().delete()` and then recreates sections and lessons from the submitted payload.

**Risk:** existing section/lesson IDs change. Related progress, quiz, assignment, reporting, or other references may be deleted, orphaned, or otherwise affected depending on model relationships and deletion rules. A partial curriculum payload can also unintentionally replace the entire curriculum.

**Recommended action:**
- Reconcile sections and lessons by stable IDs.
- Treat omitted sections separately from an explicit delete request.
- Validate the full payload before writing.
- Keep the operation atomic.
- Add tests for retained IDs, deleted items, linked progress/submissions, partial payloads and rollback.

### ADM-02 — High — Generic admin serializers expose all model fields

**Files:** `lms_backend/admin/serializers/api.py`, `lms_backend/admin/views/api.py`

The `serializer_for()` factory generates serializers with `fields = "__all__"`. Several admin resources use these generated serializers, including course categories, video assets, progress, quiz questions/options/attempts/answers, games, live-session records, referrals, rewards, requests, query replies, email logs and signup requests.

**Risk:** model fields that should be server-managed or immutable can become writable through generic CRUD endpoints. The exact exposure depends on each model's fields and relations.

**Recommended action:**
- Replace generic all-field writes with explicit serializer field lists.
- Mark ownership, computed values, timestamps, moderation decisions and provider-managed fields read-only where appropriate.
- Add per-resource validation and authorization tests.
- Review writable foreign keys to prevent reassignment across unrelated records.

### ADM-03 — High — User serializer still exposes broad account fields

**Files:** `lms_backend/admin/serializers/api.py`, `lms_backend/admin/views/api.py`

The user serializer excludes password, groups and user permissions, but otherwise exposes model fields. The viewset normalizes `is_staff` from the effective role during create/update and blocks non-superuser promotion to admin/superuser.

**Remaining risks:**
- `created_by` is declared writable in the serializer, although creation overwrites it with the current actor.
- The update path does not explicitly make `created_by` immutable.
- The tests cover selected role combinations, not the full actor/target transition matrix.
- Account deactivation, reactivation, role downgrade, superuser downgrade, and attempts to modify protected account metadata need explicit policy tests.

**Recommended action:** make `created_by` read-only, explicitly allowlist editable account fields, and test each actor role against student/staff/admin/superuser targets.

### ADM-04 — High — Zoom provisioning errors are silently ignored

**File:** `lms_backend/admin/views/api.py`  
**Class:** `LiveSessionViewSet.perform_create()`

The method catches every exception from `create_zoom_meeting_for_session()` and discards it. The Zoom start action in `lms_backend/admin/views/zoom.py` also catches provisioning errors without returning a clear failure state.

**Risk:** an admin can receive a successful session response while no Zoom meeting was created. The session can appear scheduled/live without a valid meeting link.

**Recommended action:**
- Persist a provisioning state such as pending, succeeded or failed.
- Return a clear, sanitized status to the admin UI.
- Add retry/reconciliation support.
- Add tests for missing credentials, provider timeout, invalid provider response and retry behavior.

### ADM-05 — High — Email campaign sending is synchronous and exposes provider errors

**File:** `lms_backend/admin/views/api.py`  
**Action:** `EmailTemplateViewSet.send()`

The endpoint loops through recipients and sends each email within the HTTP request. It returns up to ten raw exception messages to the caller and stores provider exception text in failed email logs.

**Risk:** large audiences can cause long-running requests/timeouts. Provider exception strings may contain operational details. There is no clear campaign-level idempotency or retry workflow in this endpoint.

**Recommended action:**
- Queue campaign delivery and return a campaign/job identifier.
- Add recipient limits, idempotency and retry tracking.
- Sanitize API responses and stored error details.
- Define suppression/unsubscribe and consent handling.
- Validate audience values explicitly rather than treating unknown values as an implicit broad audience.

### ADM-06 — High — Quiz document import needs input bounds and safe error handling

**File:** `lms_backend/admin/views/quiz_questions.py`

Question persistence is wrapped in a transaction and rejects empty replacement lists, which is a useful safeguard. However, the parse/upload endpoints do not show a clear file-size or question-count bound. Several exception responses include raw exception text.

**Risk:** oversized or malformed files can consume resources, and provider/library/internal error details can be exposed to the caller. Batch payloads also need strict schema and length validation.

**Recommended action:**
- Enforce file size, question count, option count and text-length limits.
- Validate the entire parsed/batch payload before changing existing questions.
- Return stable, sanitized error codes/messages.
- Add malformed DOCX/TXT, oversized input, invalid option, duplicate option, protected-answer replacement and rollback tests.

### ADM-07 — Medium/High — Audit logging needs broader privacy and export hardening

**Files:** `lms_backend/config/middleware.py`, `lms_backend/admin/views/governance_engagement.py`

The middleware redacts configured sensitive dictionary keys and truncates large strings. The current test checks password and API-key fields. The CSV export writes user-controlled fields directly through `csv.writer`.

**Remaining risks:**
- Sensitive values under unrecognized key names or nested structures may not be redacted.
- Query parameters and error payloads need broader redaction tests.
- CSV spreadsheet formula injection should be considered for fields beginning with formula characters.
- Forwarded client IP handling should be tied to a verified trusted-proxy configuration.
- PII retention and access policy should be explicit.

**Recommended action:** expand redaction coverage, neutralize spreadsheet formula-leading values in CSV exports, verify trusted-proxy behavior, and define retention/access controls.

### ADM-08 — Medium — Admin route authorization tests are not comprehensive

**Files:** `lms_backend/admin/urls.py`, `lms_backend/admin/tests.py`

The expanded tests cover representative routes, but the admin router exposes many resource endpoints and custom actions.

**Recommended action:** parameterize anonymous, student, staff, admin and superuser access tests across every admin resource and custom action. Include object-level ownership and cross-resource foreign-key tampering cases where relevant.

### ADM-09 — Medium — Dashboard aggregation needs consistency tests

**File:** `lms_backend/admin/views/api.py`

Dashboard counts derive student/staff/admin totals from a mixture of `role`, `is_staff` and `is_superuser` filters. This can diverge from the effective-role logic if legacy or inconsistent account records exist.

**Recommended action:** centralize role semantics and add fixtures for contradictory/legacy role flags. Verify dashboard totals reconcile with the user list filters and defined account policy.

### ADM-10 — Medium — Signup and invitation lifecycle needs stronger regression coverage

**File:** `lms_backend/admin/views/signup_requests.py`

The current implementation includes approval and invitation resend flows, and resend is limited to approved requests. The workflow still needs explicit coverage for invitation expiry, token replay, repeated resend, already-configured accounts, duplicate/concurrent approval, and email-provider failure.

**Recommended action:** add lifecycle tests and ensure invitation state transitions are auditable and safe under concurrent requests.

## 4. Recommended fix order

1. **Protect curriculum data:** replace delete/recreate section updates with stable-ID reconciliation.
2. **Restrict serializer writes:** remove broad all-field write access from generic admin resources.
3. **Complete account policy:** make creator metadata immutable and cover the role transition matrix.
4. **Make Zoom provisioning observable:** persist failures and support safe retries.
5. **Move email campaigns to a job workflow:** sanitize errors and add idempotency/suppression.
6. **Harden quiz imports:** enforce size/schema bounds and sanitized failures.
7. **Harden audit exports and privacy:** CSV formula protection, redaction tests, proxy and retention controls.
8. **Expand route and dashboard tests:** cover all admin resources and role consistency.

## 5. Verification status and scope

### Source reviewed
- `lms_backend/admin/views/api.py`
- `lms_backend/admin/serializers/api.py`
- `lms_backend/admin/permissions/roles.py`
- `lms_backend/admin/views/governance_engagement.py`
- `lms_backend/admin/views/quiz_questions.py`
- `lms_backend/admin/views/signup_requests.py`
- `lms_backend/admin/views/zoom.py`
- `lms_backend/admin/tests.py`
- `lms_backend/admin/urls.py`
- `lms_backend/config/middleware.py`
- `.github/workflows/backend-tests.yml`

**Migration files were excluded from this audit.** No migration file was inspected or assessed.

### Runtime verification
- The GitHub Actions run for audited HEAD `124dddfc32ca389187310866319bfda85787cb5b` was **in progress** when checked.
- No local Django test run, browser-based admin workflow, frontend build, external Zoom/email integration test, or production database test was performed.
- Tests present in the repository are evidence of added coverage, not evidence that the tests have passed.

**Conclusion:** the previous CourseViewSet defect is fixed in the current source and is now covered by a course CRUD regression test. The next highest-priority work is curriculum update integrity and explicit serializer write permissions.
