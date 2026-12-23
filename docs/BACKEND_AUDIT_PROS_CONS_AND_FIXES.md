# LMS Backend Audit: Detailed Pros, Cons, and Remediation Plan

**Date:** 2026-12-23  
**Scope:** `lms_backend` (Django 5.2 / DRF / SimpleJWT / PostgreSQL)  
**Baseline:** [docs/LMS_CODEBASE_AUDIT.md](LMS_CODEBASE_AUDIT.md)  

---

## 1. Executive Summary & Verification Results

The backend has been consolidated from 23 legacy apps into 7 domain apps (`accounts`, `admin`, `authentication`, `organizations`, `roles_permissions`, `staff`, `students`) and migrated to `HttpOnly` JWT cookies via `CookieJWTAuthentication`.

### Observed Checks & Test Run
- `python manage.py check`: **Passed** (`0` issues).
- `python manage.py test` (default discovery): **Failed** with `ImportError` because both `apps/students/tests.py` (a stale pre-consolidation file) and the `apps/students/tests/` package exist.
- `python manage.py test apps.accounts apps.authentication apps.roles_permissions apps.organizations apps.admin apps.staff apps.students.tests`: **72 passed, 1 failed** (`test_totp_authenticator_two_factor_flow` in `apps/authentication/tests/test_authentication.py` expects `'access'` in the JSON body, whereas `TwoFactorVerifyLoginView` now sets `HttpOnly` cookies).

---

## 2. Architecture: Overall Pros & Cons

### Pros (Strengths)
1. **Single Unified Identity (`accounts.User`):** One user table and one JWT/cookie auth flow across Student, Staff, and Admin panels (`lms_backend/docs/ROLE_BASED_BACKEND_ARCHITECTURE.md`), avoiding split login tables and duplicate credential stores.
2. **HttpOnly Cookie JWT + CSRF Enforcement:** `CookieJWTAuthentication` (`apps/authentication/cookie_auth.py`) reads the access token from an `HttpOnly` cookie (`AUTH_COOKIE_ACCESS_NAME`, default `lms_access`) and enforces DRF `SessionAuthentication().enforce_csrf(request)` on unsafe methods (`POST`/`PUT`/`PATCH`/`DELETE`), mitigating XSS token theft.
3. **Hardened Production Defaults in `config/settings.py`:** `DEBUG` defaults to `False`, non-placeholder `SECRET_KEY` and `DB_PASSWORD` are enforced via `ImproperlyConfigured` when `DEBUG=False`, HSTS and `SECURE_SSL_REDIRECT` are enabled by default in non-debug mode, and SimpleJWT refresh rotation + token blacklisting are active.
4. **Scoped Rate Limiting & Strong Password Validation:** Login (`10/minute`), password reset (`5/hour`), and OTP verification (`10/minute`) use `ScopedRateThrottle`, and `AUTH_PASSWORD_VALIDATORS` includes `StrongPasswordValidator`.
5. **Hashed OTPs & Challenge Attempt Caps:** `ForgotPasswordSendOTPView` and `TwoFactorVerifyLoginView` hash OTPs with `make_password` / `check_password`, cap 2FA attempts at `5`, invalidate sibling unused challenges, and return anti-enumeration responses on password reset.
6. **Zoom & Email Integrations:** Server-to-Server OAuth, `LiveClass` lifecycle tracking, and in-process email delivery counters (`config/email_metrics.py`) are implemented.

### Cons (Weaknesses & Risks)
1. **Over-broad Dynamic ViewSet Registration:** `cms_urls.py`, `email_marketing_urls.py`, and `organizations_urls.py` use `inspect.getmembers(models, inspect.isclass)` to auto-register every model in their app's `models.py` with generic serializers (`fields = '__all__'`) and permissive read rules.
2. **Inconsistent Permission & Ownership Boundaries:** Several endpoints mix `IsAccountManager` (which includes non-admin staff) with admin-only operations, or bypass `get_queryset()` scoping on custom actions.
3. **Denormalized JSON Storage for Core LMS Data:** `Course.sections` (sections + lessons), `Course.reviews`, `Course.wishlist_user_ids`, `Course.bookmarks`, `Quiz.questions`, `Quiz.attempts`, and `Conversation.messages` are stored as JSON blobs, forcing full-table Python scans and preventing DB-level foreign keys, indexing, and safe concurrent updates.
4. **Incomplete Media & Upload Hardening:** `serve_media` checks the wrong cookie name for private files, and avatar/lesson file uploaders lack extension allowlists, MIME/magic-byte validation, and size limits.
5. **Consolidation Leftovers:** Duplicate/stale files (`apps/students/tests.py`, legacy `*_admin.py` / `emails.py` wrappers, empty `payments.py` / `subscriptions.py` stubs) remain in the tree, and one leftover `tests.py` breaks default `manage.py test` discovery.

---

## 3. Detailed Findings, Fixes, and Trade-Offs

### Finding 1 [Critical]: Unauthenticated Read Exposure via Dynamic CMS & Organization ViewSets

- **Where:**
  - `lms_backend/apps/admin/views/cms.py` (lines 13–28) & `cms_urls.py` (lines 9–16)
  - `lms_backend/apps/admin/views/email_marketing_urls.py` (lines 9–16)
  - `lms_backend/apps/organizations/views/organizations.py` (lines 13–28) & `organizations_urls.py` (lines 9–16)
- **Issue:** `apps/admin/models.py` contains `UserActivityLog`, `DailyAnalytics`, `AuditLog`, `WebsitePage`, `BlogPost`, `WebsiteMenu`, `EmailCampaign`, and `EmailTemplate`. Because `cms_urls.py` iterates over *all* models in `apps.admin.models` and binds them to `cms.py` ViewSets (`permission_classes = [IsAdminOrReadOnly]`, where `allow_anonymous_read = True`), unauthenticated visitors can `GET /api/v1/cms/audit-logs/`, `/api/v1/cms/user-activity-logs/`, `/api/v1/cms/email-campaigns/`, etc. Similarly, `organizations_urls.py` exposes `OrganizationUserViewSet` with `IsAdminOrReadOnly`, making user-to-organization memberships publicly readable.
- **How to Fix:**
  1. Replace the `inspect.getmembers` loop in `cms.py` / `cms_urls.py` with explicit registration for CMS models only: `WebsitePage`, `BlogPost`, `WebsiteMenu`.
  2. Replace the `inspect.getmembers` loop in `email_marketing.py` / `email_marketing_urls.py` with explicit registration for `EmailCampaign` and `EmailTemplate` only.
  3. In `organizations.py`, set `OrganizationUserViewSet.permission_classes = [IsStaffOrAdmin]` (or `IsAdmin`) instead of `IsAdminOrReadOnly`, and keep `IsAdminOrReadOnly` only on `OrganizationViewSet` if public org directory listing is intentional.
- **Fix Pros & Cons:**
  - **Pros:** Immediately closes unauthenticated data leaks of audit logs, user activity, email campaigns, and org memberships; removes accidental exposure of future models added to `models.py`.
  - **Cons:** Any frontend code that accidentally relied on `/api/v1/cms/...` for non-CMS models or unauthenticated `/api/v1/organizations/organization-users/` will now receive `404` or `401/403` and must use the dedicated endpoints (`/api/v1/audit-logs/`, etc.).

---

### Finding 2 [High]: Private Media Access Check Uses Stale Cookie Name

- **Where:** `lms_backend/config/urls.py`, `_can_access_private_media` (lines 49–69)
- **Issue:** `serve_media` is a plain Django view (not a DRF `APIView`), so `request.user` is `AnonymousUser` for JWT-cookie clients. `_can_access_private_media` falls back to `request.COOKIES.get('zenler_access_token')`, which no longer matches `settings.AUTH_COOKIE_ACCESS_NAME` (`'lms_access'`). Authenticated learners and instructors get `404` when previewing their own KYC verifications (`verifications/`) or assignment submissions (`assignments/submissions/`).
- **How to Fix:**
  - Use `request.COOKIES.get(settings.AUTH_COOKIE_ACCESS_NAME)` (or call `CookieJWTAuthentication().authenticate(request)` directly without mutating `request.META['HTTP_AUTHORIZATION']`).
- **Fix Pros & Cons:**
  - **Pros:** Restores private media previews for authorized owners/instructors/admins while keeping `verifications/` and `assignments/submissions/` blocked for unauthorized users.
  - **Cons:** Passing the JWT cookie directly in `serve_media` means media endpoints still rely on Django's file-serving path; for high-traffic production, moving private media to signed object-storage URLs (S3/GCS) or `X-Accel-Redirect` is recommended.

---

### Finding 3 [High]: Staff Can Deactivate or Delete Admin/Superuser Accounts & Edit Any User Profile

- **Where:**
  - `lms_backend/apps/accounts/views/accounts.py`: `UserViewSet` (lines 173–283) and `UserProfileViewSet` (lines 296–300)
- **Issue:**
  - `UserViewSet.toggle_active` and `UserViewSet.destroy` use `IsAccountManager`, which includes `STAFF_ONLY_ROLE_CODES` (`staff`, `support_staff`, `content_manager`, `manager`). Only self-deletion is blocked, so a staff user can deactivate or delete an `admin`/`superuser` account.
  - `UserViewSet.create` uses `UserSerializer` (which lacks `create()`) instead of `UserRegistrationSerializer`.
  - `UserProfileViewSet` uses `RoleQuerySetMixin` + `permissions.IsAuthenticated`, allowing any staff user to `PATCH`/`DELETE` any user's `UserProfile` (including admins'), and allowing students to `POST` arbitrary `UserProfile` records without forcing `user=self.request.user`.
- **How to Fix:**
  1. In `UserViewSet.toggle_active` and `UserViewSet.destroy`, reject with `403 Forbidden` if `is_admin_user(target_user)` and `not is_admin_user(request.user)` (and optionally prevent `toggle_active` on self).
  2. Set `get_serializer_class()` on `UserViewSet` to return `UserRegistrationSerializer` when `self.action == 'create'`, or restrict `create` to `RegisterView`.
  3. In `UserProfileViewSet`, restrict writes (`update`, `partial_update`, `destroy`) to the profile owner or `IsAdmin` (and prevent staff from editing admin profiles), and override `perform_create` to bind `user=self.request.user` (or disallow `POST` since `UserProfile` is 1:1 and auto-created).
- **Fix Pros & Cons:**
  - **Pros:** Enforces proper privilege hierarchy (staff cannot lock out or delete admins) and prevents unauthorized profile tampering.
  - **Cons:** Support staff who previously edited admin profiles will need an admin to perform those changes.

---

### Finding 4 [High]: Zoom Webhook Accepts Unverified Requests When Secret Is Unset

- **Where:** `lms_backend/apps/staff/views/live_classes.py`, `ZoomWebhookView.post` (lines 1149–1154)
- **Issue:** Signature verification runs only `if zoom_service.webhook_secret_token:`. If `ZOOM_WEBHOOK_SECRET_TOKEN` is blank, any unauthenticated caller can `POST` forged `meeting.started`, `meeting.ended`, or `meeting.participant_joined` events to alter `LiveClass` status and inject `LiveClassParticipant` attendance records.
- **How to Fix:**
  - Require `zoom_service.webhook_secret_token` whenever `not settings.DEBUG` (return `503 Service Unavailable` or `401 Unauthorized` if unconfigured), and always verify `x-zm-request-timestamp` + `x-zm-signature` (plus reject stale timestamps, e.g., > 5 minutes old, to prevent replay).
- **Fix Pros & Cons:**
  - **Pros:** Prevents unauthenticated attendance spoofing and live-class state manipulation in production.
  - **Cons:** Local/staging webhook testing without `ZOOM_WEBHOOK_SECRET_TOKEN` will only work when `DEBUG=True` (unless a test token is configured).

---

### Finding 5 [High]: Overscoped `EnrollmentViewSet.reactivate` & Writable `UserActivityLogViewSet`

- **Where:**
  - `lms_backend/apps/students/views/enrollments.py`, `EnrollmentViewSet.reactivate` (lines 204–212)
  - `lms_backend/apps/admin/views/analytics.py`, `UserActivityLogViewSet` (lines 43–47)
- **Issue:**
  - `reset_progress` and `revoke` use `self.get_queryset().filter(pk=pk).first()`, which scopes instructors to their own courses, whereas `reactivate` uses `Enrollment.objects.filter(pk=pk).first()`, allowing any staff/instructor to reactivate enrollments in courses they do not own.
  - `UserActivityLogViewSet` is a writable `ModelViewSet` with `permissions.IsAuthenticated`, allowing students to `POST`/`PATCH`/`DELETE` their own activity logs and staff to modify/delete any user's logs.
- **How to Fix:**
  1. Change `EnrollmentViewSet.reactivate` to use `self.get_queryset().filter(pk=pk).first()` (or `self.get_object()`).
  2. Change `UserActivityLogViewSet` to `viewsets.ReadOnlyModelViewSet` (or restrict `create`/`update`/`destroy` to `IsAdmin`).
- **Fix Pros & Cons:**
  - **Pros:** Consistent instructor object-level scoping across all enrollment actions; preserves integrity of user activity logs.
  - **Cons:** None for legitimate workflows (activity logs should be server-generated, not user-edited).

---

### Finding 6 [Medium]: Unvalidated File Uploads (Avatars & Lesson Files)

- **Where:**
  - `lms_backend/apps/accounts/views/accounts.py`, `_handle_avatar_file` (lines 70–79)
  - `lms_backend/apps/staff/views/lessons.py`, `FileUploadView.post` (lines 115–148)
- **Issue:**
  - `_handle_avatar_file` accepts any file extension (including `.svg` which can execute inline JS, or `.html`/`.exe`) and has no file size limit or Pillow image verification.
  - `FileUploadView` categorizes by filename extension without an allowlist, size cap, or MIME/magic-byte check—unknown extensions still save into `uploads/documents/`.
- **How to Fix:**
  1. For avatars: enforce max size (e.g., 5 MB), allowlist `{'.jpg', '.jpeg', '.png', '.webp'}` (exclude `.svg`), and verify image integrity with `Pillow` (`Image.open(...).verify()`).
  2. For lesson uploads: enforce a strict extension allowlist, per-type size caps, and `Content-Disposition: attachment` for non-media downloads in `serve_media`.
- **Fix Pros & Cons:**
  - **Pros:** Blocks stored XSS via `.svg`/`.html` uploads and prevents disk exhaustion from oversized uploads.
  - **Cons:** Legitimate `.svg` avatars or unlisted file extensions will be rejected until explicitly added to the allowlist.

---

### Finding 7 [Medium]: Password Validators Bypassed on Registration & Plaintext OTP/TOTP Fields

- **Where:**
  - `lms_backend/apps/accounts/serializers/accounts.py`, `UserRegistrationSerializer.validate` (lines 139–144)
  - `lms_backend/apps/students/views/students.py`, `StudentProfileViewSet.create_student` (lines 121–122)
  - `lms_backend/apps/authentication/models.py` (`PasswordResetToken.otp_code` line 46, `TwoFactorChallenge.otp_code` line 105, `TwoFactorSetting.totp_secret` line 72)
- **Issue:**
  - User creation paths check only `len(password) < 8`, skipping `AUTH_PASSWORD_VALIDATORS` (`CommonPasswordValidator`, `NumericPasswordValidator`, `StrongPasswordValidator`).
  - `otp_code` columns still exist on the models (though views now write `''`), and `totp_secret` is stored in plaintext.
- **How to Fix:**
  1. Call `django.contrib.auth.password_validation.validate_password(password)` in both `UserRegistrationSerializer.validate` and `StudentProfileViewSet.create_student`.
  2. Drop `otp_code` columns via a migration after verifying no code reads them, and consider encrypting `totp_secret` at rest (e.g., Fernet key from environment).
- **Fix Pros & Cons:**
  - **Pros:** Consistent password strength across provisioning and password-reset flows; eliminates residual plaintext OTP columns and protects TOTP seeds at rest.
  - **Cons:** Dropping columns requires a coordinated DB migration; encrypting `totp_secret` requires key management/rotation planning.

---

### Finding 8 [Medium]: Test Discovery Broken & 1 Failing Auth Test

- **Where:**
  - `lms_backend/apps/students/tests.py` (stale file) vs `lms_backend/apps/students/tests/` (active test package)
  - `lms_backend/apps/authentication/tests/test_authentication.py` (line 360)
- **Issue:**
  - Running `python manage.py test` fails immediately on `apps/students/tests.py` vs `apps/students/tests/`.
  - `test_totp_authenticator_two_factor_flow` still asserts `'access' in verify_res.data`, failing after the cookie-auth migration.
- **How to Fix:**
  1. Delete `apps/students/tests.py` (after confirming any needed cases are covered in `apps/students/tests/test_students.py`).
  2. Update `test_totp_authenticator_two_factor_flow` to assert `settings.AUTH_COOKIE_ACCESS_NAME in verify_res.cookies` and `settings.AUTH_COOKIE_REFRESH_NAME in verify_res.cookies`.
- **Fix Pros & Cons:**
  - **Pros:** Restores `python manage.py test` as a single-command CI gate with 100% passing baseline.
  - **Cons:** None.

---

### Finding 9 [Low–Medium]: Settings Duplication & Denormalized JSON Collections

- **Where:**
  - `lms_backend/config/settings.py` (lines 267–269 vs 286–287: duplicate `CSRF_COOKIE_SECURE` and `CSRF_COOKIE_HTTPONLY`)
  - `apps/staff/models.py` (`Course.sections`, `Course.reviews`, `Course.wishlist_user_ids`, `Course.bookmarks`, `Quiz.questions`, `Quiz.attempts`, `Conversation.messages`)
- **Issue:** Duplicate CSRF settings can confuse operators; JSON-embedded collections force full-table Python scans (`Course.objects.all().only('id', 'sections')`, etc.) and lack relational integrity.
- **How to Fix:**
  - Clean up the duplicate `CSRF_COOKIE_*` assignments in `config/settings.py`.
  - Plan a staged relational migration for `CourseSection`/`CourseLesson`, `CourseReview`, `CourseWishlist`, `QuizQuestion`/`QuizAttempt`, and `Message` as catalog size grows.
- **Fix Pros & Cons:**
  - **Pros:** Clearer configuration; relational tables enable indexed queries, atomic updates, and per-record permissions.
  - **Cons:** JSON-to-relational migration requires data backfill scripts and coordinated serializer/frontend updates, so it is best tackled after the immediate security and test fixes.

---

## 4. Prioritized Action Checklist

| Priority | Item | Effort |
|---|---|---|
| **P0** | Lock down `cms.py`/`cms_urls.py`, `email_marketing_urls.py`, and `OrganizationUserViewSet` | Small |
| **P0** | Fix `AUTH_COOKIE_ACCESS_NAME` in `config/urls.py` `_can_access_private_media` | Small |
| **P0** | Prevent staff from deactivating/deleting admins in `UserViewSet` & scope `UserProfileViewSet` | Small |
| **P0** | Require `ZOOM_WEBHOOK_SECRET_TOKEN` in `ZoomWebhookView` outside `DEBUG` | Small |
| **P1** | Fix `EnrollmentViewSet.reactivate` queryset scope & make `UserActivityLogViewSet` read-only | Small |
| **P1** | Remove stale `apps/students/tests.py` & fix `test_totp_authenticator_two_factor_flow` | Small |
| **P1** | Add allowlist/size/Pillow validation to `_handle_avatar_file` & `FileUploadView` | Medium |
| **P2** | Enforce `validate_password` on provisioning, drop `otp_code` columns, dedupe `settings.py` | Medium |
| **P3** | Normalize JSON fields (`sections`, `reviews`, `wishlist`, `quizzes`, `messages`) to tables | Large |
