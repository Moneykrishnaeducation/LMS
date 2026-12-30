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


---

## 8. Re-audit addendum — source rechecked on 2026-12-30

This addendum supersedes conflicting statements in the earlier sections where the current source inspection below provides more precise evidence. The review is still static; no requests were executed against a running deployment.

### 8.1 Current route and permission topology

The current admin router registers the following resource viewsets: users, signup-requests, categories, courses, course-staff, sections, videos, lessons, enrollments, course-progress, lesson-progress, quizzes, quiz-questions, quiz-options, quiz-attempts, quiz-answers, games, game-sessions, live-sessions, live-registrations, live-attendance, referral-codes, referrals, referral-rewards, reward-transactions, assignments, submissions, grades, certificate-templates, certificates, request-types, requests, request-history, student-queries, query-replies, email-templates, email-logs, audit-logs, reviews and community. The router also exposes dashboard and upload endpoints.

Permission classes observed:
- `AdminModelViewSet` requires both `IsAuthenticated` and `IsAdminRole`; generic CRUD viewsets inherit this.
- `IsAdminRole` accepts active superusers or users whose effective role resolves to admin. Effective-role resolution prioritizes superuser/admin, then staff, then student.
- `AdminFileUploadView` uses a separate `IsAdminOrStaffUser` permission. This endpoint is therefore not admin-only, even though it is registered under the admin URL namespace.
- Signup request review has separate admin and admin/staff viewsets.
- Audit logs are read-only and admin-only.
- Reviews and community are shared authenticated endpoints with additional object-level checks; they are not simply admin-only endpoints.

**Role-model risk:** the codebase has multiple role signals (`role`, `is_staff`, `is_superuser`). The permission helper and frontend normalizer do not use identical precedence/normalization rules for every possible value. Establish one canonical effective-role policy and test contradictory combinations (for example explicit student plus `is_staff=True`, explicit admin plus staff flag, inactive superuser).

### 8.2 Detailed generic resource workflow

The generic factory `admin_viewset(model, serializer)` creates a ModelViewSet with `model.objects.all()`, ordering by descending ID where no ordering exists, and the supplied serializer. This means each generated resource inherits list/retrieve/create/update/partial-update/delete unless its model/serializer or router behaviour narrows that contract. The generic resources are not individually customized for state transitions.

| Resource | Serializer class | Workflow-specific audit focus |
|---|---|---|
| categories | CourseCategorySerializer | slug uniqueness, active/inactive transitions, delete impact on courses |
| sections | CourseSectionSerializer | course relation validity, position uniqueness/order, destructive replacement |
| videos | VideoAssetSerializer | storage URL validation, access control, orphan cleanup |
| lessons | LessonSerializer | content URL/type consistency, section/course consistency |
| course-progress | StudentCourseProgressSerializer | admin edits must not corrupt completion/certificate state |
| lesson-progress | LessonProgressSerializer | progress values and student/lesson ownership consistency |
| quiz-questions | QuizQuestionSerializer | question belongs to selected quiz; type/points/position constraints |
| quiz-options | QuizOptionSerializer | option belongs to question; correct-answer flag protected from unintended changes |
| quiz-attempts | QuizAttemptSerializer | attempt identity/status/score must remain internally consistent |
| quiz-answers | QuizAnswerSerializer | answer must reference a question in the attempt's quiz |
| games | GameSerializer | active flag and URL validation |
| game-sessions | GameSessionSerializer | score, duration and result data are authoritative and not client-forgeable |
| live-registrations | LiveSessionRegistrationSerializer | unique session/student registration and student role |
| live-attendance | LiveSessionAttendanceSerializer | attendance provenance and duration consistency |
| referral-codes | ReferralCodeSerializer | code uniqueness, ownership and active-state constraints |
| referrals | ReferralSerializer | referrer/code/referred-user linkage and legal state transitions |
| referral-rewards | ReferralRewardSerializer | issue/reversal idempotency and amount/points validation |
| reward-transactions | RewardTransactionSerializer | immutable ledger semantics and balanced reversals |
| assignments | AssignmentSerializer | course/lesson relation, max score, publication state |
| submissions | AssignmentSubmissionSerializer | assignment/student relation and resubmission policy |
| grades | AssignmentGradeSerializer | score cannot exceed assignment max; graded_by provenance |
| requests | RequestSerializer | status transition, requester/assignee validity |
| request-history | RequestStatusHistorySerializer | append-only history and actor provenance |
| student-queries | StudentQuerySerializer | student/course/assignee linkage and internal visibility |
| query-replies | QueryReplySerializer | author/query linkage and internal-note visibility |
| email-templates | EmailTemplateSerializer | HTML safety, sender/audience restrictions |
| email-logs | EmailLogSerializer | log immutability and sensitive body/error retention |

The table is a risk review of the generic CRUD contract, not a claim that every listed defect is present. For all these endpoints, serializer fields and model constraints need to be tested together. In particular, using `fields="__all__"` or a generic model serializer can expose writable relationship/state fields unless explicitly made read-only or validated.

### 8.3 User and course workflows

**Users**
- `UserSerializer` is used by the admin user viewset; its representation method adds normalized user data.
- Verify which fields are writable in the current serializer Meta declaration. Role, staff/superuser flags, password, verification flags and account ownership must not be mass-assignable from ordinary admin form payloads without explicit policy.
- User deletion/deactivation needs defined effects for course history, payments, audit logs, certificates, referrals and authored content.
- Frontend `normalizeBackendRole` maps admin/super_admin/superuser to admin, instructor to instructor, staff/is_staff to staff, otherwise student. Backend role permission logic has a different set of recognized role values. Test role round-trips and ensure an instructor cannot silently be downgraded or treated as a student.

**Courses**
- `CourseViewSet.perform_create` sets `created_by` to the authenticated administrator.
- `CourseSerializer.validate` checks course-level input; `_unique_slug` derives a unique slug; `_sync_sections` creates section/lesson structures.
- `create` and `update` are decorated with `transaction.atomic`.
- **Destructive update risk:** when a list of sections is supplied to update, the serializer deletes all existing sections before recreating them. The transaction protects against partial failure, but deletion can still cascade into lesson-linked data depending on model foreign-key rules. Existing section/lesson IDs, progress, assignments and other references may be lost or invalidated. Replace this with stable-ID reconciliation or explicitly document and confirm destructive replacement semantics.
- The representation rebuilds nested sections/lessons and computes approved-review rating aggregates. This may produce N+1 query/performance costs across large course lists; profile with realistic catalog size.

**Enrollments**
- `CourseEnrollmentViewSet.perform_create` records `enrolled_by`.
- `CourseEnrollmentSerializer.validate_student` rejects staff/admin/superuser identities. It does not, by itself, prove course availability, enrollment uniqueness, payment eligibility or valid status transitions.
- Verify duplicate enrollment handling, cancellation/reactivation, progress preservation and certificate eligibility.

### 8.4 Upload and content handling

`AdminFileUploadView.post`:
1. Reads the multipart `file` field.
2. Selects a media folder/type from filename extension allowlists.
3. Applies a 100 MB limit to videos/archives and 25 MB to other accepted types.
4. Sanitizes the base filename and appends a random suffix.
5. Saves via Django's default storage and returns absolute and relative media URLs.

Confirmed design limitations requiring remediation or explicit deployment controls:
- Extension-only validation does not inspect MIME/content signatures. A renamed executable or malformed document can pass the extension check.
- No image decoding, archive extraction safety, malware scanning or document sanitization is performed here.
- Upload storage visibility and retrieval authorization are not established by this endpoint. A returned public media URL may expose student or course material if storage is public.
- The endpoint is admin/staff accessible, so its intended use and staff authorization scope should be documented and tested.
- Upload failure handling, storage quota, cleanup and orphaned-file lifecycle are not visible in this view.
- The original filename is returned to the client; ensure it is displayed as data and never treated as trusted markup.

### 8.5 Quiz import and attempt review

Function inventory and workflow:
- `serialize_quiz_with_questions`: builds a quiz plus ordered question/option representation.
- `_extract_lines_from_file`: extracts text from supported uploaded formats.
- `parse_quiz_document`: parses extracted lines into question structures; nested `finalize_current` closes the current parsed question.
- `save_quiz_questions`: persists parsed question structures and supports replacement mode.
- `build_sample_template_response`: returns a downloadable sample template.
- `QuizQuestionsActionMixin.parse_document`: validates presence of an uploaded file and returns a parsed preview.
- `upload_questions`: parses and saves an uploaded question document for a quiz.
- `batch_save_questions`: persists a client-supplied question batch.
- `sample_template`: serves the template.
- `attempts`: builds an attempt summary for the selected quiz.

Required checks:
- Enforce upload size and content-type limits at the quiz import endpoint itself; do not assume the general media upload endpoint protects it.
- Parser must handle malformed documents, empty content, very large content, ambiguous answer markers and unsupported question types without excessive memory or CPU.
- Validate every question/option relationship, correct-answer reference, marks, ordering and question type before any write.
- Confirm replacement mode is atomic and cannot delete all existing questions when parsing returns an empty/partial set.
- Verify attempt review is paginated or bounded, and does not leak answer data to non-admin routes.
- Verify scoring and attempt state are computed server-side, not trusted from client-supplied fields.

### 8.6 Reviews and community — correction to earlier finding

The current `CourseReviewViewSet` source includes `_ensure_owner_or_mod`, and both update and destroy call it. The earlier statement that update/delete were unrestricted is therefore **not supported by the current source and is withdrawn**.

Current workflow:
- `get_queryset` builds the review queryset with course/student relations and supports query filtering.
- `perform_create` binds the review to the request user.
- `_ensure_owner_or_mod` permits the review owner or moderator role.
- `perform_update` and `perform_destroy` enforce that check.
- `approve`, `reject` and `respond` are explicit actions restricted to admin/staff.
- The serializer marks student and response metadata read-only.

Remaining checks: confirm staff moderation scope is intended, prevent a review owner from changing moderation-only fields through normal update, validate one review per enrollment/course, and ensure review visibility rules are consistent across student/staff/admin endpoints.

Community workflow:
- `CommunityPostViewSet` uses authenticated access.
- `perform_create` binds author to the request user.
- `_ensure_author_or_mod` protects update/delete.
- `upvote` and `reply` are custom actions; test duplicate upvotes, counter consistency and comment moderation.
- `CommunityCommentSerializer` exposes read-only comment data in the inspected definition. Verify how comment creation is persisted by the reply action and whether internal moderation/deletion exists.
- Confirm that course-scoped posts are visible only to eligible participants and that moderation fields such as pinning cannot be changed by ordinary authors.

### 8.7 Audit logs and email delivery

Audit:
- `AuditLogViewSet` is read-only and admin-only.
- `get_queryset` supports role/module/action/method/user/search filters.
- `list` supports an `all=true` mode capped at 500 rows.
- `stats` returns aggregate metrics; `export_csv` streams CSV output.
- Confirm pagination, CSV formula-injection neutralization, PII policy and retention. Serializer `fields="__all__"` means payload/user-agent/IP data is included in authorized admin responses; verify least-privilege policy.

Email:
- `EmailTemplateViewSet.send` derives recipients from a selected audience or custom email list, sends one message per recipient and records sent/failed `EmailLog` rows.
- It accepts HTML template content as an alternative body. Verify template editing is restricted to trusted admins and that HTML is sanitized or deliberately trusted.
- Recipient validation currently filters by presence of `@`; this is not full address validation.
- The action returns per-recipient error strings (up to ten), which can expose SMTP/provider details. Return sanitized error codes/messages and keep diagnostic detail server-side.
- Sending is synchronous and loops over recipients. Large campaigns can exceed request timeouts and create partial-send ambiguity. Move bulk delivery to a queue with campaign identity, retry policy, idempotency and progress reporting.
- Verify consent/unsubscribe/suppression handling, recipient caps, rate limits and duplicate campaign prevention.

### 8.8 Signup and invitation lifecycle

Functions reviewed:
- `_build_account_invitation_email` builds invitation copy and setup URL.
- `_send_and_log_email` sends and records email status.
- `PublicSignupRequestSerializer.validate_email`, `validate_phone_number`, `validate_message` validate public intake.
- `PublicSignupRequestView.post` creates/handles public signup intake and notification.
- `SignupAccountSetPasswordView.post` validates the setup token and password before account activation/setup.
- `SignupRequestReviewSerializer` controls review fields.
- `BaseSignupRequestReviewViewSet.get_queryset` filters review records; `partial_update` handles review status/provisioning/invitation workflow.
- `AdminSignupRequestViewSet._send_setup_invitation` and `resend_invitation` implement admin resend.
- `StaffSignupRequestViewSet` exposes the staff review path with admin/staff permission.

Test token expiry, one-time use, resend invalidation, role escalation, repeated approval, duplicate requests, concurrent review, email failure and password policy. Public intake needs throttling and abuse protection. Verify staff approval is limited to the requested role types and cannot provision admin accounts.

### 8.9 Zoom meeting and webhook lifecycle

Functions reviewed:
- `is_zoom_configured` checks configuration presence.
- `get_zoom_access_token` obtains provider access credentials.
- `_zoom_api_request` performs provider API calls.
- `create_zoom_meeting_for_session` creates/associates a meeting.
- `end_zoom_meeting` ends the provider meeting.
- `ZoomLiveSessionActionMixin.zoom_status`, `start`, `end`, `join` expose session actions.
- `ZoomWebhookView.post` handles Zoom webhook verification and signed-event validation before processing events.

The earlier blanket webhook-authentication concern should be narrowed: signature validation code is present. Remaining verification is operational: secret/token configuration, timestamp tolerance, replay handling, event idempotency, event-to-session matching, and tests for invalid signatures and repeated events. `LiveSessionViewSet.perform_create` attempts automatic meeting creation when configured; its broad exception swallowing means the admin may receive a successful session response even when provider meeting creation failed. Persist and surface provider provisioning status/error rather than silently ignoring it.

### 8.10 Dashboard and frontend adapter reliability

Frontend adapter functions inventoried:
- `extractArray`, `fetchAllPages`
- `normalizeBackendRole`, `normalizeAdminUser`, `normalizeAdminCategory`
- `courseStatusToApproval`, `approvalToCourseStatus`
- `normalizeAdminCourse`, `normalizeAdminEnrollment`, `normalizeAdminQuiz`, `normalizeAdminAssignment`, `normalizeAdminSubmission`, `normalizeAdminLiveSession`, `normalizeAdminCertificate`
- `buildAdminDashboardData`

Adapter risks:
- `fetchAllPages` caps collection traversal at a configurable maximum (default 10); callers using lower caps intentionally or unintentionally receive partial datasets.
- It catches page-fetch errors for later pages and returns partial results without an explicit partial-data indicator. UI can present incomplete counts as complete.
- `buildAdminDashboardData` independently fetches several collections and catches failures into empty datasets. A failed endpoint can therefore look like a legitimate zero count. Expose per-source loading/error/partial state.
- Normalizers use fallbacks and status mapping. Test round-trip semantics so values such as archived/rejected/review/draft do not silently collapse into a different business state.
- Avoid client-side totals derived from truncated collections when backend count metadata is available.

The admin page barrel currently exports Dashboard, Reports Analytics, Users, Verifications, Courses, Categories, Enrollments, Assignments, Quizzes, Certificates, Live Classes, Community, Reviews, Audit Logs, Roles/Permissions, Settings, CMS, Email Marketing and Notifications. `AdminWorkspaces` exports the Users, Courses, Assessments, Engagement and Governance workspace hubs. Commerce page modules remain in the source tree, but the barrel comment says they are pending backend models/routes; their existence alone does not establish a connected admin workflow.

### 8.11 Updated finding register

| ID | Severity | Finding / status | Required action |
|---|---|---|---|
| ADM-R01 | Critical | Refresh handler references `InvalidToken` without confirmed import in current source | Fix import and add invalid/expired-token regression tests |
| ADM-R02 | High | Generic admin CRUD serializers expose broad model fields and generic writable relations | Define explicit writable/read-only fields and per-resource validation |
| ADM-R03 | High | Course section update deletes and recreates all sections | Reconcile by stable IDs or require explicit destructive confirmation |
| ADM-R04 | High | Upload checks extension/size, not file content or malware | MIME/signature validation, scanning, private storage and retrieval ACL |
| ADM-R05 | High | Quiz import parser/action hardening and transactional replacement need tests | Bound inputs, validate full batch and add rollback tests |
| ADM-R06 | High | Admin/staff upload permission is broader than AdminModelViewSet | Confirm intended staff capability and constrain staff scope |
| ADM-R07 | High | Synchronous bulk email and raw provider errors in response | Queue delivery, sanitize errors, add consent/rate/idempotency controls |
| ADM-R08 | High | Zoom provisioning failure is swallowed during session create | Persist provisioning status and surface actionable failure |
| ADM-R09 | High | Adapter silently converts page/API failures to empty or partial data | Surface partial/error state; avoid false zero metrics |
| ADM-R10 | Medium | Effective role logic differs across backend and frontend normalizers | Centralize role contract and add contradictory-flag tests |
| ADM-R11 | Medium | Audit CSV/fields need formula-injection, PII and retention checks | Sanitize exports and enforce data-retention policy |
| ADM-R12 | Medium | Review ownership protection exists; moderation-field and visibility policy still needs validation | Add owner/moderator matrix tests; do not treat prior unrestricted finding as current |
| ADM-R13 | Medium | Zoom webhook signature code exists; replay/idempotency still unverified | Test timestamp/replay/event duplication |
| ADM-R14 | Medium | Dashboard adapter caps pages and suppresses source errors | Mark partial data and prefer backend aggregate contracts |
| ADM-R15 | Medium | Commerce modules are present but not exported in current admin page barrel | Confirm intended product scope and implement API-backed workflows only when approved |

### 8.12 Test matrix by workflow

| Workflow | Positive path | Negative / boundary paths |
|---|---|---|
| Admin access | active admin can access admin resources | anonymous, student, staff, inactive admin, contradictory role flags |
| User management | create/update/deactivate supported user | privilege escalation, invalid role, duplicate email, delete with dependants |
| Course management | create/edit/publish course and curriculum | duplicate slug, invalid staff/category, section replacement with progress |
| Enrollment | enroll valid student | staff/admin user, duplicate, inactive course, invalid status, concurrent request |
| Upload | accepted file stored and URL returned | renamed executable, spoofed MIME, oversized/empty file, malicious archive, storage failure |
| Quiz import | preview then persist valid questions | malformed/oversized file, no questions, invalid correct option, repeated batch |
| Grading | valid grade saved and visible | negative/over-max score, wrong assignment, duplicate grade, unauthorized grader |
| Certificate | eligible student gets one certificate | incomplete course, duplicate claim, revoke/reissue, guessed verification code |
| Review/community | owner edits own content; moderator moderates | other owner, student changes moderation fields, duplicate vote, hidden course access |
| Email | campaign accepted and logged | invalid audience, injection payload, provider outage, duplicate request, large audience |
| Signup | approved request receives setup invite | expired/reused token, resend race, staff role escalation, email outage |
| Zoom | session meeting created and lifecycle actions work | invalid transition, provider timeout, invalid/replayed webhook, missing config |
| Audit | authorized filtered export | non-admin, CSV formula payload, PII exposure, very large export |
| Dashboard | complete consistent metrics | one endpoint fails, page cap reached, zero period, duplicate joins |

### 8.13 Scope and confidence

Source inspected for this re-audit: admin router, role permissions, admin API view module, governance/engagement views, quiz-question actions, signup-request views, Zoom integration, admin serializers, admin API adapter, admin page barrel, current admin workflow audit and admin model definitions relevant to the workflows above.

Not executed: Django checks, migrations, unit/API tests, frontend typecheck/build, browser interaction, database query profiling, deployed storage checks, Zoom/email provider calls, production environment verification or authorization penetration tests. Findings labelled as risks require the stated test or deployment evidence before being treated as confirmed runtime vulnerabilities.


---

## 9. Re-audit addendum — 2026-12-30

**Audited ref:** `feature/eight-app-backend-restructure`  
**Audited commit:** `320b3713880668c256743039b0db09c895ddb01b`  
**Previous audit baseline:** `306d5242c1c2a1c80bec779135bec9ad29faa8fa`

This addendum records findings from the latest code update. It does not replace the earlier workflow inventory and risk analysis.

### 9.1 Confirmed regression: user-account logic was added to CourseViewSet

The latest change in `lms_backend/admin/views/api.py` adds `perform_create`, `perform_update` and `perform_destroy` implementations to both `CourseViewSet` and `UserViewSet`. The implementations are account-management logic, but the first copy is attached to `CourseViewSet`.

Evidence:
- `CourseViewSet` uses `CourseSerializer` and is registered as the `courses` route in `lms_backend/admin/urls.py`.
- The `Course` model in `lms_backend/admin/models/lms.py` has `created_by`, but no `is_staff`, `is_superuser` or `role` fields.
- `CourseSerializer` is a model serializer for `Course`.

Impact:
- **Create:** when `is_staff` is absent from course input (the normal case), `perform_create` passes `is_staff=False` to `serializer.save()`. DRF passes this as an extra model creation kwarg; the Course model does not accept it. Course creation is therefore expected to fail with a model-constructor `TypeError`.
- **Update:** `perform_update` evaluates `target.is_superuser` for a Course instance. The attribute does not exist, so course updates are expected to fail with `AttributeError`.
- **Delete:** `perform_destroy` also evaluates `instance.is_superuser`, so course deletion is expected to fail with `AttributeError`.

**ADM-NEW-01 — Critical — Confirmed source-level regression.** Remove the account privilege methods from `CourseViewSet`; retain course-specific behavior only. Add API regression tests for course create, update and delete before considering the issue resolved.

### 9.2 User management: staff-role consistency and privilege policy

The updated `UserViewSet` blocks a non-superuser from explicitly setting `is_superuser=True`, and blocks non-superusers from modifying or deleting an existing superuser. It also prevents self-deletion. These are useful controls, but they do not establish a complete role policy.

Evidence:
- `UserSerializer.Meta` excludes password, groups and user permissions, but otherwise exposes model fields, including `role`, `is_staff` and `is_superuser`.
- `UserViewSet.perform_create` derives `is_staff` from role only when the request does not supply `is_staff`.
- `perform_update` derives `is_staff` from role only when role is supplied and `is_staff` is omitted.
- `IsRole._effective_role` treats explicit `role="staff"` or `is_staff=True` as staff, while explicit `role="admin"` or `is_superuser=True` is admin.
- The separate `AccountRegisterView` explicitly permits an admin actor to provision admin and staff accounts and sets both Django flags according to the requested role.

Risks and policy questions:
- A payload can set `role="student"` with `is_staff=True`. The user then resolves to the staff role in `IsRole`, despite the stored explicit role saying student.
- A payload can set a role and a contradictory explicit `is_staff` value. The current methods preserve the caller-supplied flag rather than enforcing one canonical mapping.
- The code permits admin actors to set `role="admin"` while keeping `is_superuser=False`; this still grants admin API access because `IsRole` treats explicit admin role as admin. The separate account-registration flow also allows admin actors to create admin accounts, so whether this is a defect depends on the intended delegation policy. It must be documented and tested, not assumed.

**ADM-NEW-02 — High — Confirmed role-invariant gap; authorization impact depends on intended policy.** Define one canonical role transition policy and enforce it server-side. Do not accept contradictory role/flag combinations. Decide explicitly whether a non-superuser admin may create, promote, modify or deactivate another admin, and whether superuser creation is restricted to superusers. Add a matrix covering role, `is_staff`, `is_superuser`, actor role and target role for create/update/delete.

### 9.3 Previous finding status update

- **ADM-R01 (refresh handler import):** the current `lms_backend/config/auth_views.py` imports `InvalidToken` and `TokenError` from SimpleJWT. The earlier missing-import concern is no longer present in the inspected current source. Keep regression coverage for invalid/expired refresh tokens; do not retain this as an active confirmed defect.
- **ADM-R03 through ADM-R15:** remain open as audit risks or verification requirements from the prior register unless separately closed with code and test evidence.
- **ADM-R02:** remains an active broad-serializer review item. The new user-management methods do not narrow the writable fields in `UserSerializer`.

### 9.4 Verification limits

This re-audit is a static source inspection of the current GitHub branch. Django tests, API requests, migrations, frontend build/typecheck and browser workflows were not executed in this environment. The CourseViewSet failures follow directly from the inspected model/serializer/view contracts, but should still be reproduced in automated API tests. No application code was changed as part of this audit addendum.
