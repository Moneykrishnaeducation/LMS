# Admin Section Re-Audit — V3

**Audit date:** 2026-12-30  
**Branch:** `feature/eight-app-backend-restructure`  
**Audited HEAD:** `06b5e8567fc34a8713979807766607efaf382d90`  
**Compared with:** `124dddfc32ca389187310866319bfda85787cb5b`

> **Scope note:** Migration files were excluded from this review. No migration file was inspected, assessed, or included in the findings.

## 1. Executive summary

The latest changes address several items from V2. The course curriculum update now reconciles sections and lessons by ID instead of deleting the entire curriculum before rebuilding it. Quiz imports have file-size and question-count limits, CSV audit export now neutralizes formula-leading values, and the email send endpoint validates audiences and caps recipient counts. New tests cover curriculum ID preservation and CSV formula injection. GitHub Actions for the audited commit completed successfully.

However, some changes are partial. Curriculum synchronization still treats the submitted section/lesson arrays as the desired complete state and deletes existing records omitted from those arrays. The email send operation is still synchronous. Generic all-field serializers remain. Zoom provisioning errors are still swallowed. Review/community routes have admin/staff permission handling, but their querysets are not scoped to assigned courses for staff.

**Assessment:** meaningful progress; the highest-priority remaining risks are curriculum omission/deletion semantics, serializer write exposure, staff data scoping, Zoom failure visibility, and synchronous email delivery.

## 2. Improvements since V2

| Area | Evidence in current source | Assessment |
|---|---|---|
| Curriculum update integrity | `CourseSerializer._sync_sections()` matches existing sections and lessons by submitted IDs and updates them in place. | **Improved substantially.** Existing IDs are preserved when supplied. |
| Curriculum regression test | Added `test_course_curriculum_update_preserves_section_and_lesson_ids`. | **Improved.** Directly covers ID preservation. |
| Quiz document upload | Parse and upload endpoints enforce a 5 MB file limit and a maximum question count. Unexpected parsing/upload exceptions now return generic error messages. | **Improved.** Reduces resource abuse and information leakage. |
| Quiz replacement safety | Existing transactional save and empty replacement protection remain. | **Retained.** Needs broader payload validation. |
| Audit CSV export | Export applies a safe prefix to values beginning with `=`, `+`, `-`, `@`, tab or carriage return. | **Improved.** Formula injection test added. |
| Email audience validation | Send endpoint rejects unknown audience values rather than implicitly treating them as a broad audience. | **Improved.** |
| Email recipient cap | Audience query and final recipient list are capped at 500 recipients. | **Improved.** Limits a single request's recipient volume. |
| Review/community route permissions | Shared review/community viewsets select admin-only permissions for admin paths and admin/staff permissions for staff paths. | **Improved.** Role gate is explicit at route level. |
| Test coverage | Added curriculum ID-preservation and audit CSV formula-injection tests. | **Improved.** |
| CI verification | GitHub Actions run for `06b5e8567fc34a8713979807766607efaf382d90` completed with conclusion **success**. | **Verified CI pass.** This confirms the configured workflow passed, not production integration behavior. |

## 3. Remaining issues

### ADM-V3-01 — High — Curriculum sync still deletes omitted records

**File:** `lms_backend/admin/serializers/api.py`  
**Method:** `CourseSerializer._sync_sections()`

The new ID-based reconciliation is safer than delete-and-recreate. However, after processing the submitted sections, the method deletes every existing section whose ID was not included. Within each retained section, it also deletes every existing lesson whose ID was not included in that section's submitted lesson list.

**Risk:** a partial update containing only changed sections or lessons can still delete omitted curriculum records. This is particularly dangerous if the frontend sends partial nested data or omits hidden/unloaded lessons. Related learning progress, submissions, quiz relationships, or reporting references may be affected depending on model deletion rules.

**Recommended action:**
- Define whether a supplied `sections` array means full replacement or partial patch.
- Prefer explicit delete operations or a documented `replace_sections=true` flag for destructive synchronization.
- Preserve omitted records during partial updates.
- Validate that submitted section and lesson IDs belong to the course/section being edited.
- Add tests for partial payloads, explicit deletion, cross-course IDs, linked progress and rollback.

### ADM-V3-02 — High — Generic serializers still expose all model fields

**File:** `lms_backend/admin/serializers/api.py`

The `serializer_for()` factory still creates serializers using `fields = "__all__"`. It remains in use for multiple admin resources, including categories, video assets, progress, quiz questions/options/attempts/answers, games, live sessions, referrals, rewards, requests, query replies, email logs and signup requests.

**Risk:** model fields intended to be server-managed, immutable, derived or protected can remain writable. The exact impact depends on each model and its relationships.

**Recommended action:**
- Replace broad generated write serializers with explicit field allowlists.
- Mark ownership, timestamps, computed values, moderation state and provider-managed fields read-only.
- Add object-level validation for foreign keys and cross-resource assignments.
- Test attempts to modify protected fields on every resource.

### ADM-V3-03 — High — Staff review and community querysets are not course-scoped

**File:** `lms_backend/admin/views/governance_engagement.py`

The shared review and community viewsets now apply admin/staff permission classes based on the request path. However:
- `CourseReviewViewSet.get_queryset()` allows staff to see the full review queryset.
- `CommunityPostViewSet.get_queryset()` returns all community posts.
- The staff permission check does not itself restrict records to the staff member's assigned courses.

**Risk:** staff may view or moderate reviews and community posts outside their assigned course scope. A role gate is not equivalent to object-level data scoping.

**Recommended action:**
- For staff paths, filter reviews/posts by assigned course IDs.
- Define whether general community posts without a course are visible to all staff or admins only.
- Restrict approve/reject/respond and delete/update actions to the same course scope.
- Add cross-course staff access-denial tests.

### ADM-V3-04 — High — Zoom provisioning failures remain silent

**File:** `lms_backend/admin/views/api.py`  
**Class:** `LiveSessionViewSet.perform_create()`

The method still catches all exceptions from `create_zoom_meeting_for_session()` and ignores them.

**Risk:** a session can be saved successfully even when Zoom meeting creation fails, with no durable failure state or actionable feedback.

**Recommended action:**
- Persist provisioning state and sanitized provider error code.
- Return a clear pending/failed status to the admin UI.
- Add retry/reconciliation support.
- Test provider timeout, invalid credentials, malformed provider response and retry behavior.

### ADM-V3-05 — High — Email campaigns remain synchronous

**File:** `lms_backend/admin/views/api.py`  
**Action:** `EmailTemplateViewSet.send()`

Audience validation and a 500-recipient cap are useful improvements, but the endpoint still sends messages in a loop within the HTTP request.

**Risk:** a slow SMTP provider or large audience can cause request timeouts and partial delivery. A retry by the caller may resend messages already delivered. The endpoint still returns provider exception text in its response/log path.

**Recommended action:**
- Move sending to a background job/queue.
- Create a campaign/job record with recipient-level status.
- Add idempotency and safe retry semantics.
- Sanitize provider errors before returning or storing them.
- Define unsubscribe/suppression and consent rules.

### ADM-V3-06 — High — User serializer creator metadata remains writable

**File:** `lms_backend/admin/serializers/api.py`

`UserSerializer.created_by` is still declared as a writable related field. User creation overwrites it with the authenticated actor, but update does not explicitly make it immutable.

**Risk:** a caller may be able to reassign account creator metadata through update, undermining audit attribution and ownership semantics.

**Recommended action:** declare `created_by` read-only and add tests proving it cannot be changed on create or update. Review the full user field allowlist and role transition matrix at the same time.

### ADM-V3-07 — Medium/High — Quiz batch-save endpoint needs schema and count bounds

**File:** `lms_backend/admin/views/quiz_questions.py`

The file upload path now checks file size and parsed question count. The JSON `batch-save-questions` action still accepts a request-provided list without an equivalent explicit maximum question count, option count, or text-length validation at the action boundary.

**Risk:** a large or malformed JSON payload can consume database and request resources. Type errors in nested values may produce inconsistent validation responses.

**Recommended action:** apply the same limits to batch-save as document upload, validate every question/option structure before writing, and test invalid types, excessive nested items, oversized strings and all-or-nothing rollback.

### ADM-V3-08 — Medium — CSV protection does not address audit middleware privacy gaps

**File:** `lms_backend/config/middleware.py`

CSV export formula neutralization is improved. The middleware still trusts the first `X-Forwarded-For` value when `USE_X_FORWARDED_HOST` is enabled, and its redaction depends on a fixed set of key names. Exception messages and response error payloads may contain sensitive values not covered by that list.

**Recommended action:**
- Only accept forwarded client IP data from configured trusted proxies.
- Expand nested payload/query/error redaction tests.
- Avoid storing raw exception messages unless sanitized.
- Define retention and access controls for audit payloads.

### ADM-V3-09 — Medium — Review moderation fields need explicit owner restrictions

**File:** `lms_backend/admin/views/governance_engagement.py`

Review ownership checks are present, and moderation actions are role-gated. The review serializer still exposes all model fields with a limited read-only list. Confirm that a review owner cannot modify moderation fields such as approval state or staff response through ordinary update endpoints.

**Recommended action:** explicitly allowlist student-editable review fields and add tests for attempts to set `is_approved`, `responded_by` and `response` through student update requests.

### ADM-V3-10 — Medium — Community upvotes are not idempotent

**File:** `lms_backend/admin/views/governance_engagement.py`

The `upvote` action increments a numeric counter on every request. There is no per-user vote record or duplicate-vote protection in the action.

**Risk:** repeated requests can inflate counts, including accidental double-clicks or automated requests.

**Recommended action:** use a per-user vote relation with a uniqueness constraint, or implement an equivalent idempotent vote operation. Add repeated-request and concurrent-request tests.

## 4. Recommended priority order

1. Fix partial curriculum update semantics and cross-course ID validation.
2. Replace generic all-field serializers with explicit writable field allowlists.
3. Scope staff review/community access to assigned courses.
4. Make Zoom provisioning failures visible and retryable.
5. Move email delivery to a background campaign workflow.
6. Make user creator metadata immutable and complete account transition tests.
7. Apply strict validation limits to quiz batch-save.
8. Harden audit middleware privacy and trusted-proxy handling.
9. Restrict student review update fields and make community upvotes idempotent.

## 5. Verification and exclusions

### Files reviewed
- `lms_backend/admin/serializers/api.py`
- `lms_backend/admin/views/api.py`
- `lms_backend/admin/views/governance_engagement.py`
- `lms_backend/admin/views/quiz_questions.py`
- `lms_backend/admin/views/signup_requests.py`
- `lms_backend/admin/views/zoom.py`
- `lms_backend/admin/permissions/roles.py`
- `lms_backend/admin/tests.py`
- `lms_backend/admin/urls.py`
- `lms_backend/config/middleware.py`
- `.github/workflows/backend-tests.yml`

### CI
The GitHub Actions workflow for the audited HEAD completed successfully:
- Commit: `06b5e8567fc34a8713979807766607efaf382d90`
- Result: **success**
- Run: https://github.com/Moneykrishnaeducation/LMS/actions/runs/52758383041

This is evidence that the configured CI workflow passed. It does not replace browser-based admin workflow checks, external Zoom/SMTP integration tests, production database verification, or security testing.

### Explicit exclusion
Migration files were excluded from the review as requested. No conclusion about migration correctness or migration state is made in this report.

## 6. Final assessment

**Fixed or materially improved:** curriculum ID-preserving reconciliation, quiz upload limits and sanitized unexpected errors, email audience validation and recipient cap, audit CSV formula-injection mitigation, review/community route role gates, and CI regression coverage.

**Still requiring work:** partial curriculum deletion semantics, generic serializer write exposure, staff course scoping, silent Zoom failures, synchronous email campaigns, writable creator metadata, quiz batch payload bounds, audit middleware privacy, review moderation field restrictions and idempotent community voting.
