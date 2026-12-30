# Admin workflow audit

**Repository:** Moneykrishnaeducation/LMS  
**Branch reviewed:** `feature/eight-app-backend-restructure`  
**Audit type:** static function/workflow and frontend-to-backend integration review  
**Status:** findings are source-derived; runtime behaviour is not verified.

## 1. Audit method and boundaries

Reviewed the admin route registry, admin view modules, serializers, role permissions, shared authentication/configuration, admin frontend route index, admin API adapter and admin page modules. The review follows each feature from its UI entry point through API adapter/URL, view/action, serializer/model operation and resulting state.

This is not a penetration test. A workflow marked **implemented in source** means a corresponding implementation was found, not that it passed an execution test. Where a frontend action is present but the backend contract is not confirmed, it is marked **integration risk**.

## 2. Admin application inventory

Frontend areas:
- Dashboard and analytics: `dashboard/AdminDashboard.tsx`, `dashboard/AdminReportsAnalytics.tsx`.
- Users and onboarding: `users/AdminUsers.tsx`, `AdminSignupRequests.tsx`, `AdminVerifications.tsx`.
- Learning management: `learning/AdminCategories.tsx`, `AdminCourses.tsx`, `AdminEnrollments.tsx`.
- Assessments: `assessments/AdminAssignments.tsx`, `AdminQuizzes.tsx`, `AdminCertificates.tsx`.
- Engagement: `engagement/AdminLiveClasses.tsx`, `AdminStudentQueries.tsx`, `AdminCommunity.tsx`, `AdminReviews.tsx`.
- Governance: `governance/AdminAuditLogs.tsx`, `AdminRolesPermissions.tsx`, `AdminCMS.tsx`, `AdminEmailLogs.tsx`, `AdminEmailMarketing.tsx`, `AdminNotifications.tsx`, `AdminReferrals.tsx`, `AdminSettings.tsx`.
- Commerce: `commerce/AdminCoupons.tsx`, `AdminMemberships.tsx`, `AdminPayments.tsx`, `AdminSubscriptions.tsx`, `AdminTransactions.tsx`.
- Workspace: `AdminWorkspaces.tsx`.

Backend modules and callable workflows:
- `admin/views/api.py`: generic admin model viewsets, course/enrollment/course-staff CRUD, upload, quiz/live-session/certificate/email-template actions, user CRUD and dashboard aggregation.
- `admin/views/governance_engagement.py`: audit-log list/stats/export, review CRUD/approve/reject/respond, community post CRUD/upvote/reply, certificate issue/sync/claim/verify.
- `admin/views/quiz_questions.py`: quiz serialization, document extraction/parsing, question persistence, parse/upload/batch-save/template/attempt actions.
- `admin/views/signup_requests.py`: public signup intake, invitation email, account password setup, admin/staff signup-request review and resend.
- `admin/views/zoom.py`: Zoom token/API integration, meeting create/end, status/start/end/join actions and webhook.
- `admin/serializers/api.py`: user, category, course, section, lesson, enrollment, quiz, assessment, live session, referral, assignment, certificate, query, email and student-facing representations.
- `admin/permissions/roles.py`: role predicates and owner/admin object permission.
- `config/auth_views.py`: cookie login/refresh/logout, current-user and avatar, registration.

## 3. Function and workflow review

### 3.1 Authentication, user lifecycle and role management

**Workflow:** login/register → cookie session → current-user hydration → admin user list/detail → create/update/activate/deactivate/delete → role-aware UI.

Backend functions reviewed:
- `resolve_user_role`, `serialize_user_payload`, `_set_auth_cookies`, `_clear_auth_cookies`.
- `CookieLoginView.post`, `CookieRefreshView.post`, `CookieLogoutView.post`.
- `CurrentUserMeView` and `CurrentUserAvatarView`.
- `AccountRegisterView.post`.
- `UserViewSet.perform_create` and admin user viewset methods.
- `UserSerializer.to_representation`, `normalizeAdminUser`, `normalizeBackendRole`.

**Checks / risks**
- Role normalization has a precedence rule: superuser/admin first, then staff, otherwise student. Confirm this is the intended source of truth when `is_staff` and explicit role disagree.
- Verify role changes are only possible to authorized administrators and cannot grant superuser privileges through serializer mass assignment.
- Confirm user deletion semantics against related enrollments, submissions, audit records and certificates; document whether deletion is hard delete, protected delete or cascade.
- The frontend's 2FA login/status/setup/enable/disable methods reference paths not registered in the inspected backend URL configuration. These flows are not established as functional.
- `CookieRefreshView` catches `InvalidToken` but the inspected import list imports `TokenError` and not `InvalidToken`. Invalid refresh validation can therefore raise `NameError` while evaluating the exception tuple. **Confirmed source defect.**
- Test refresh rotation, concurrent 401s, CSRF, cookie domain/path/samesite and logout blacklist behaviour.

### 3.2 Dashboard and analytics

**Workflow:** dashboard page → dashboard data adapter → `/api/admin/dashboard/` → `dashboard(request)` → aggregate users/courses/enrollments/progress/revenue/activity → charts and KPI cards.

Backend helpers:
- `_format_time_ago`
- `_calc_growth`
- `_build_activity_dataset`
- `dashboard`

**Checks / risks**
- Trace every KPI to its database source and define date boundaries/time zone.
- Verify counts use distinct IDs where joins can multiply rows.
- Confirm revenue is backed by payment/transaction records and not inferred from enrolment counts.
- Validate empty periods, missing timestamps, zero denominators and large data volumes.
- Compare dashboard totals with list endpoints under the same filters; avoid contradictory totals caused by pagination or client-side recomputation.
- Ensure the admin-only permission is enforced at the endpoint, not just by route visibility.

### 3.3 Categories, courses, sections and lessons

**Workflow:** category CRUD → course create/edit → sections/curriculum sync → lesson/video upload → course status/approval → enrollment and student delivery.

Backend:
- `CourseViewSet`, `CourseEnrollmentViewSet`, `CourseStaffViewSet`.
- `CourseSerializer.validate`, `_unique_slug`, `_sync_sections`, `create`, `update`, `to_representation`.
- `LessonSerializer.validate` and `to_representation`.
- `AdminFileUploadView.post`.

**Checks / risks**
- Course update and section synchronization must be atomic. A partial failure must not leave orphaned or duplicated sections.
- Validate course ownership/staff assignment changes and ensure an admin can assign only valid staff.
- Verify slug uniqueness under concurrent creates.
- Verify lesson/video URLs are validated against allowed schemes and trusted storage/hosts; reject unsafe external URLs.
- Confirm file size/type limits, generated filenames, storage ACLs and authorization on retrieval.
- Confirm deleting a category/course/section has explicit dependency behaviour and cannot silently remove student progress or issued certificates.
- Verify course approval/status transitions are explicit and invalid transitions are rejected server-side.

### 3.4 Enrollments and learner records

**Workflow:** admin enrollment list → create/update/cancel enrollment → student course access → progress/assessment/certificate effects.

Backend:
- `CourseEnrollmentViewSet.perform_create`.
- `CourseEnrollmentSerializer.validate_student` and `to_representation`.
- Enrollment and student serializers.

**Checks / risks**
- Enforce uniqueness or idempotency for student-course enrollment.
- Validate student role, course availability, enrollment status and who is permitted to enrol.
- Define whether cancellation revokes lesson/quiz/live-session access immediately.
- Check whether progress and certificate records remain after cancellation and how re-enrolment is treated.
- Avoid relying on client-side status labels as authoritative.

### 3.5 Quizzes and question bank

**Workflow:** quiz CRUD → add/import questions → parse file → preview → batch save/replace → student attempt → admin attempts review.

Backend functions:
- `serialize_quiz_with_questions`
- `_extract_lines_from_file`
- `parse_quiz_document` and nested `finalize_current`
- `save_quiz_questions`
- `build_sample_template_response`
- `QuizQuestionsActionMixin.parse_document`
- `upload_questions`
- `batch_save_questions`
- `sample_template`
- `attempts`
- `QuizViewSet`

**Checks / risks**
- Treat uploaded question files as untrusted input; cap size, validate type and reject malformed/oversized documents.
- Validate question type, option count, correct-answer references, points, order and required fields before writing.
- Batch replacement should be transactional and clearly distinguish append from replace.
- Ensure answer keys/correct flags are never exposed in student quiz serializers before submission.
- Confirm attempts endpoint is admin-only and paginated; protect answer-level data.
- Validate time limits, retry rules, pass marks and quiz availability on the server during submission.

### 3.6 Assignments, grading and certificates

**Workflow:** assignment creation → student submission → staff/admin grading → grade publication → course completion → certificate issuance/claim/verification.

Backend:
- Assignment/submission/grade model viewsets and serializers.
- `issue_certificate_for_completed_course`
- `sync_student_certificates`
- `CertificateActionMixin.claim`
- `CertificateActionMixin.verify`
- `CertificateViewSet` and certificate serializers.

**Checks / risks**
- Ensure grade writes are scoped to the assignment/course and authorized grader.
- Prevent duplicate grades and invalid score values; define resubmission/regrade behaviour.
- Validate uploaded submission files and private download permissions.
- Certificate issuance should be idempotent and based on authoritative completion/grade rules.
- Certificate verification must disclose only intended public fields and resist guessing/enumeration of codes.
- Ensure certificate templates cannot inject unsafe HTML or remote resources into generated output.

### 3.7 Live classes and Zoom

**Workflow:** create/edit session → optional Zoom meeting creation → schedule/publish → start/end → join → webhook update → attendance/recording reconciliation.

Backend functions:
- `is_zoom_configured`
- `get_zoom_access_token`
- `_zoom_api_request`
- `create_zoom_meeting_for_session`
- `end_zoom_meeting`
- `ZoomLiveSessionActionMixin.zoom_status`, `start`, `end`, `join`
- `ZoomWebhookView.post`
- `LiveSessionViewSet.perform_create`

**Checks / risks**
- Do not expose Zoom credentials or host tokens to the browser.
- Verify webhook signature/authentication and replay protection.
- Make meeting creation/end idempotent and handle remote API timeouts.
- Restrict start/end/join by role, course assignment, host and session state.
- Validate start/end chronology and prevent joining cancelled/completed sessions.
- Confirm student join links are only returned to eligible enrolled users.
- Attendance should reconcile with provider events and not trust client-submitted attendance.

### 3.8 Reviews, community and queries

**Workflow:** student review/post/query → moderation or staff response → public visibility and audit trail.

Backend:
- `CourseReviewSerializer` getters and `CourseReviewViewSet.get_queryset`, `perform_create`, `approve`, `reject`, `respond`.
- `CommunityPostSerializer`, `CommunityCommentSerializer`.
- `CommunityPostViewSet.get_queryset`, `perform_create`, `upvote`, `reply`.

**Confirmed risk:** `CourseReviewViewSet` is a ModelViewSet with authenticated access and an unrestricted queryset in the inspected source. The serializer's student field is read-only, but that does not prevent another authenticated user from updating/deleting an existing review. Split student ownership operations from admin moderation and enforce object permissions/queryset filtering.

**Further checks**
- Ensure only enrolled students can review a course and define one-review-per-student/course rules.
- Ensure approve/reject actions are admin-only and record moderator/time/reason.
- Make upvotes idempotent per user; prevent duplicate votes and unauthorized removal.
- Validate reply ownership and moderation/deletion rules.
- Ensure private student queries are visible only to the student, assigned staff and authorized admin.

### 3.9 Signup requests, invitations and email

**Workflow:** public signup request → validation/deduplication → admin review → invitation email → password setup → active account; staff review path is separate.

Backend:
- `_build_account_invitation_email`
- `_send_and_log_email`
- `PublicSignupRequestSerializer.validate_email`, `validate_phone_number`, `validate_message`
- `PublicSignupRequestView.post`
- `SignupAccountSetPasswordView.post`
- `SignupRequestReviewSerializer`
- `BaseSignupRequestReviewViewSet.get_queryset`, `partial_update`
- `AdminSignupRequestViewSet._send_setup_invitation`, `resend_invitation`
- `StaffSignupRequestViewSet`

**Checks / risks**
- Public intake requires throttling, abuse protection and generic responses that do not disclose existing accounts.
- Invitation tokens must be random, single-use, expiring, purpose-bound and stored hashed where feasible.
- Resend should invalidate previous tokens and rate-limit sends.
- Password setup must verify token state and account/request linkage.
- Email delivery failure must not leave the request in a misleading completed state.
- Verify staff reviewers cannot approve requests beyond their delegated scope.

### 3.10 Audit logs, email logs, referrals, CMS, notifications, commerce and settings

These frontend modules exist, but a complete end-to-end backend contract was not established for every UI action in this pass. Do not infer implementation from page presence alone.

Backend workflows inspected:
- Audit: `AuditLogViewSet.get_queryset`, `list`, `stats`, `export_csv`.
- Email templates: `EmailTemplateViewSet.send`; email log/template serializers.
- Referrals/rewards and other generic model viewsets are registered in admin router.
- Admin upload endpoint and dashboard data are implemented.

**Checks / risks**
- Audit log access/export must be admin-only, filtered, paginated and redact credentials/PII.
- `UserApiAuditMiddleware` currently captures exception messages and tracebacks, and its sensitive-key list is incomplete. Do not store raw secrets in audit payloads.
- `_get_client_ip` trusts the first `X-Forwarded-For` value without checking trusted proxy configuration.
- Email sending needs template escaping, recipient validation, rate limits, delivery status and failure visibility.
- Verify referral reward calculations are server-authoritative, idempotent and resistant to self-referral/collusion.
- Verify payment/subscription/coupon UI actions have matching provider-backed endpoints and signed webhook processing. No payment-provider workflow was established from the reviewed admin view modules.
- CMS/notification/settings actions require explicit permission and audit coverage.

## 4. Admin API route inventory

Routes registered by `admin/urls.py`:
`users`, `signup-requests`, `categories`, `courses`, `course-staff`, `sections`, `videos`, `lessons`, `enrollments`, `course-progress`, `lesson-progress`, `quizzes`, `quiz-questions`, `quiz-options`, `quiz-attempts`, `quiz-answers`, `games`, `game-sessions`, `live-sessions`, `live-registrations`, `live-attendance`, `referral-codes`, `referrals`, `referral-rewards`, `reward-transactions`, `assignments`, `submissions`, `grades`, `certificate-templates`, `certificates`, `request-types`, `requests`, `request-history`, `student-queries`, `query-replies`, `email-templates`, `email-logs`, `audit-logs`, `reviews`, `community`, plus `dashboard/` and `upload/`.

Generic viewsets are generated by `admin_viewset(model, serializer)`. Each route still requires individual permission, serializer, state-transition and related-object validation review; generic CRUD registration is not evidence of safe workflow semantics.

## 5. Prioritized admin findings

| ID | Severity | Finding | Required verification/fix |
|---|---|---|---|
| ADM-01 | Critical | Missing `InvalidToken` import in refresh exception tuple | Import correct exception and test invalid/expired refresh |
| ADM-02 | High | Review queryset/update/delete lacks owner/moderator separation | Split permissions/querysets and add object-level tests |
| ADM-03 | High | 2FA frontend calls are not registered in inspected backend URL config | Implement full 2FA contract or remove unsupported UI |
| ADM-04 | High | Generic admin CRUD endpoints need per-model permission and relationship validation | Build endpoint permission matrix and API tests |
| ADM-05 | High | Admin upload security/validation needs explicit tests | Validate type/size/storage/access and malicious payloads |
| ADM-06 | High | Zoom webhook authenticity and idempotency need verification | Signature validation, replay protection and tests |
| ADM-07 | Medium | Audit middleware records tracebacks and incompletely sanitizes secrets | Redact by schema, avoid traceback payloads, trust proxy config |
| ADM-08 | Medium | Dashboard metric definitions and aggregation consistency need validation | Define metric contracts and compare with list endpoints |
| ADM-09 | Medium | Payment/subscription/coupon frontend-to-backend contract not established | Map provider APIs/webhooks and failure states |
| ADM-10 | Medium | Certificate issuance and referral rewards require idempotency checks | Add transaction and duplicate-event tests |

## 6. Required test scenarios

1. Admin-only endpoints reject student and staff identities.
2. Staff cannot gain admin access by changing role fields in payloads.
3. Course create/update with duplicate slug, invalid category, invalid staff and malformed sections.
4. Section replacement failure rolls back without data loss.
5. Question import with malformed file, invalid answer references, oversized file and duplicate requests.
6. Student serializers never reveal answer keys.
7. Review owner cannot be changed; another student cannot update/delete; moderator actions are separately authorized.
8. Certificate issue/sync is idempotent and verification does not leak private student data.
9. Zoom webhook invalid signature/replay is rejected; meeting actions enforce state transitions.
10. Signup duplicate, invitation expiry, resend invalidation and email failure paths.
11. Audit exports redact secrets and enforce admin authorization.
12. Dashboard metrics match authoritative database queries.

## 7. Completion status

- Source files and function entry points: inventoried above.
- Frontend page coverage: all admin page modules listed in Section 2.
- Backend route coverage: admin router list in Section 4.
- Static findings: recorded above.
- Automated tests, browser workflows, database-backed integration tests and production configuration: **not executed**.
- No application code was modified as part of this audit document.
