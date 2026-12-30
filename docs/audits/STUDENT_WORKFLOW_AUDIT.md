# Student workflow audit

**Repository:** Moneykrishnaeducation/LMS  
**Branch reviewed:** `feature/eight-app-backend-restructure`  
**Audit type:** static function/workflow and frontend-to-backend integration review  
**Status:** source-derived findings; runtime behaviour not verified.

## 1. Audit method and boundaries

Reviewed student URL registration, student view functions/viewsets, serializers, shared authentication and permissions, student frontend page inventory and shared API service. Workflows are traced from student UI to endpoint, view/action, serializer and model operation. This is not a runtime or penetration test.

## 2. Student application inventory

Frontend pages:
- Dashboard: `StudentDashboard.tsx`.
- Courses and learning: `MyCourses.tsx`, `StudentCourseDetail.tsx`, `StudentLearningPlayer.tsx`, `CoursePlayer.tsx`.
- Progress and reporting: `MyProgress.tsx`, `StudentReports.tsx`.
- Assessment: `StudentQuiz.tsx`, `QuizView.tsx`, `StudentAssignments.tsx`.
- Live sessions: `StudentLiveClasses.tsx`.
- Communication: `StudentMessages.tsx`, `StudentCommunity.tsx`, `StudentReviews.tsx`, `StudentCourseRequests.tsx`.
- Certificates and rewards: `StudentCertificates.tsx`, `CertificatesView.tsx`, `StudentRewards.tsx`.
- Profile and account: `StudentProfile.tsx`, `StudentSettings.tsx`.
- Commerce: `StudentPayments.tsx`, `StudentSubscriptions.tsx`, `StudentWishlist.tsx`.

Backend:
- `student/views/handlers.py`: `enrolled_course_ids`, profile, catalog, enrollment, lessons, progress, quizzes, attempts, assignments, submissions, certificates, live sessions, referrals, rewards, queries, dashboard and quiz submission.
- `student/serializers/api.py`: profile, enrollment, progress, assignment, submission, certificate, live session, query, referral, reward and quiz-attempt serializers.
- `student/urls.py`: student API routes.
- Shared: role permissions, certificate mixin, review/community viewsets, cookie auth and shared frontend API service.

## 3. Function-by-function workflow review

### 3.1 Authentication, session restore and profile

**Workflow:** login → cookie issuance → current-user hydration → session refresh/revalidation → profile/settings update → logout.

Backend:
- `CookieLoginView.post`
- `CookieRefreshView.post`
- `CookieLogoutView.post`
- `CurrentUserMeView`
- `CurrentUserAvatarView`
- `AccountRegisterView.post`
- `CookieJWTAuthentication.authenticate`
- `StudentProfileSerializer)

Frontend:
- `api.login`, `finalizeJwtSession`, `getCurrentUser`, `logout`
- Axios request/response interceptors and `AuthContext` revalidation.

**Confirmed source defect:** `CookieRefreshView` references `InvalidToken` in its exception tuple without importing it. Invalid/expired refresh token handling may raise a server error.

**Integration concern:** frontend methods for 2FA login verification, resend, status, setup, enable and disable reference endpoints not registered in the inspected backend URL configuration. Students should not be shown a working security feature unless its backend workflow is implemented and tested.

**Checks / risks**
- Verify CSRF token acquisition and state-changing request handling.
- Verify refresh token rotation and blacklist behaviour under concurrent requests.
- Ensure logout clears cookies and revokes refresh token.
- Profile updates must not permit changing role, verification status, staff/superuser flags or other protected fields.
- Avatar upload needs file type/size validation and private storage policy.
- Network/server failures must not be interpreted as invalid credentials or automatic logout.

### 3.2 Course discovery, enrollment and course detail

**Workflow:** course catalog → course detail → enrollment eligibility → enrollment record → course access.

Backend:
- `enrolled_course_ids(user)`
- `CourseCatalogView.get_queryset`
- `EnrollmentViewSet.get_queryset`
- `EnrollmentSerializer.get_progress_percentage`
- `CourseViewSet` is not the student write endpoint; student enrollment is handled by student routes.

**Checks / risks**
- Catalog visibility and enrollment availability must be separate. A visible course is not necessarily enrollable.
- Student enrollment queryset must only return the current student's records.
- Verify enrollment creation cannot set another student ID or privileged status.
- Verify duplicate enrollment is idempotent and course access begins only after an eligible enrollment state.
- Confirm cancellation/expiry revokes access consistently.
- Verify course detail returns only published/approved content and does not expose unpublished course material.
- The frontend may include catalog or wishlist interactions; each must map to a supported backend endpoint rather than local-only state.

### 3.3 Lessons, learning player and progress

**Workflow:** enrolled course → lesson list/detail → media playback → lesson completion/progress update → dashboard/progress report.

Backend:
- `LessonViewSet.get_queryset`
- `ProgressViewSet.get_queryset`
- `perform_create`, `perform_update`
- `accessible_lesson_ids`
- `toggle`
- `StudentLessonSerializer)
- `dashboard` and nested `_effective_seconds`.

**Checks / risks**
- Lesson access must be restricted to enrolled course IDs and published content.
- Validate lesson/course relationship on progress writes; do not trust client-supplied student or course IDs.
- Progress should be monotonic or have explicitly defined rewind/reset behaviour.
- Completion must use server-side rules; do not accept arbitrary 100% progress from the client.
- Validate watch-time, seek events and duplicate requests to avoid inflated progress.
- Ensure lesson video URLs do not expose private storage or unrestricted provider assets.
- Dashboard progress and course-level progress should use the same authoritative calculation as the learning player.
- Verify progress toggle semantics under repeated/concurrent requests.

### 3.4 Quizzes and quiz attempts

**Workflow:** available quiz list → quiz details/questions/options → attempt → answer submission → score/result → progress/completion.

Backend:
- `QuizView.get_queryset`
- `QuizAttemptViewSet.get_queryset`, `perform_create`
- `QuizAttemptSerializer.validate_answers`, `create`
- `submit_quiz(request, quiz_id)`
- `StudentQuizSerializer.get_questions`
- `StudentQuizQuestionSerializer.get_options).

**Checks / risks**
- Student quiz list must be restricted to enrolled/published course content.
- Student question serialization must omit correct-answer markers and scoring internals.
- Validate quiz availability, time window, attempt count and enrollment at submission time.
- Validate answer IDs belong to the submitted quiz and question; reject answers for other quizzes.
- Calculate score server-side; never trust client-provided score, pass state or completion.
- Prevent replay/duplicate submissions and define autosave/reconnect behaviour.
- Ensure attempt detail belongs to current student and cannot be accessed by guessing IDs.
- Validate unanswered questions and multi-select answer semantics.

### 3.5 Assignments and submissions

**Workflow:** assignment list/detail → upload/submit → view submission state → feedback/grade → resubmission if allowed.

Backend:
- `AssignmentView.get_queryset`
- `SubmissionViewSet.get_queryset`
- `perform_create`, `perform_update`
- `AssignmentSerializer`, `SubmissionSerializer).

**Checks / risks**
- Assignment visibility must follow enrollment and publication rules.
- Submission must be tied to the authenticated student and correct assignment/course.
- Prevent submission updates to another student's record.
- Validate file type, size, content and storage access; do not trust filename extensions alone.
- Enforce deadline/late submission and resubmission policy on server.
- Do not allow student updates to staff grade, feedback, review status or publication fields.
- Ensure submission status is derived from server workflow rather than client-controlled.

### 3.6 Certificates

**Workflow:** course completion → certificate issue/sync → student certificate list → claim/download → public verification.

Backend:
- `CertificateViewSet.get_queryset`
- Shared `CertificateActionMixin.claim`, `verify`
- `issue_certificate_for_completed_course`
- `sync_student_certificates`
- `CertificateSerializer) getters for student/course/status/template.

**Checks / risks**
- Student list must be scoped to current student.
- Certificate issue must be based on authoritative completion and assessment requirements.
- Claim must not allow a student to claim another student's certificate.
- Issuance/sync must be idempotent.
- Public verification should reveal minimal fields and use non-enumerable codes.
- Download URLs must be signed/controlled and not expose other student records.
- Define revocation/reissue rules when course completion or grade is corrected.

### 3.7 Live classes

**Workflow:** enrolled student views upcoming/live sessions → registers/joins → attendance tracked → session ends.

Backend:
- `LiveSessionView.get_queryset`
- Shared Zoom `join` action and Zoom webhook.
- `LiveSessionSerializer).

**Checks / risks**
- Only eligible enrolled students should see session join links.
- Exclude cancelled/completed sessions from joinable sessions.
- Validate session time/status server-side and account for time zones.
- Do not expose host controls or host tokens to students.
- Prevent join link leakage across courses.
- Attendance should be provider-confirmed or server-authoritative.
- Test expired meeting, meeting not started, ended meeting and Zoom outage states.

### 3.8 Queries and messaging

**Workflow:** student creates course query → staff assigned/responds → student reads thread and status.

Backend:
- `QueryViewSet.get_queryset`
- `perform_create`
- `QuerySerializer`
- Staff reply action and `QueryReply` serialization.

**Checks / risks**
- Query list/detail must be scoped to current student.
- Student must not set another student, staff assignee, moderator status or privileged state.
- Query course must be one the student is enrolled in.
- Student must not edit another user's query or staff reply.
- Validate message size/content and prevent unsafe rich text/HTML.
- Ensure reply visibility is restricted to the query participants and authorized admin.
- Verify unread/read state and notification behaviour are consistent.

### 3.9 Community and reviews

**Workflow:** student creates post/review → replies/upvotes → staff/admin moderation → visibility.

Backend:
- Shared `CommunityPostViewSet.get_queryset`, `perform_create`, `upvote`, `reply`.
- Shared `CourseReviewViewSet.get_queryset`, `perform_create`, `approve`, `reject`, `respond`.
- Community/review serializers.

**Confirmed risk:** review viewset uses an unrestricted authenticated queryset and general ModelViewSet mutation operations. Read-only student serializer ownership does not prevent a different authenticated user from updating/deleting another student's review. Student-facing review access must be owner-scoped and moderation separated.

**Checks / risks**
- Review creation should require eligible enrollment and enforce duplicate policy.
- Students can only update/delete their own review within allowed state.
- Student cannot approve/reject/respond as moderator.
- Community post edit/delete must be author-scoped.
- Upvotes must be unique per user/post and safe under concurrent requests.
- Validate reply ownership and moderation visibility.
- Sanitize rendered user content and prevent stored XSS.

### 3.10 Referrals and rewards

**Workflow:** student gets referral code → shares code → referred user signs up/enrols → eligibility checked → reward transaction issued → reward history displayed.

Backend:
- `ReferralViewSet.get_queryset`
- `RewardView.get_queryset`
- Referral/reward serializers and shared model viewsets in admin.

**Checks / risks**
- Referral codes must be tied to authenticated student and not be editable to another owner.
- Enforce self-referral prevention and duplicate referral rules.
- Reward eligibility/calculation must be server-authoritative.
- Reward issuance must be idempotent and protected against repeated webhook or signup events.
- Students must not query other students' referrals or reward transactions.
- Define reversal behaviour for refunds/cancellations/fraud.

### 3.11 Dashboard, reports and progress analytics

**Workflow:** dashboard/report pages → student dashboard endpoint → enrollment/progress/quiz/assignment/certificate aggregation → charts and summaries.

Backend:
- `dashboard(request)`
- Nested `_effective_seconds`.

**Checks / risks**
- Every aggregate must be filtered by authenticated student and their eligible enrollments.
- Confirm no global progress rows, other students or unassigned courses can enter the aggregation.
- Define consistent progress denominator and completed-course rules.
- Handle no enrollments, deleted lessons, missing timestamps and zero-duration content.
- Reports should reconcile with course detail and learning player values.
- Avoid exposing internal IDs or private staff notes in student report payloads.

### 3.12 Payments, subscriptions and wishlist

Frontend pages exist:
- `StudentPayments.tsx`
- `StudentSubscriptions.tsx`
- `StudentWishlist.tsx`

The reviewed student backend URL registry does not expose dedicated payments, subscriptions or wishlist viewsets. This is an **integration gap to verify**, not proof that no external route exists anywhere in the application.

**Required checks**
- Identify exact endpoints used by each page and verify they are registered.
- Payment status must be derived from trusted provider webhook/API confirmation, not client redirects.
- Verify transaction ownership and prevent cross-user invoice/payment access.
- Subscription cancellation/renewal and entitlement expiry must be server-authoritative.
- Wishlist persistence must be per-user and enforce course visibility.
- Do not display mock/local-only success for a payment operation.

## 4. Student API route inventory

Registered in `student/urls.py`:
- `dashboard/`
- `profile/`
- `courses/`
- `quizzes/`
- `quizzes/<quiz_id>/submit/`
- `assignments/`
- `live-sessions/`
- `rewards/`
- Router: `enrollments/`, `lessons/`, `progress/`, `quiz-attempts/`, `submissions/`, `certificates/`, `referrals/`, `queries/`, `reviews/`, `community/`.

## 5. Prioritized student findings

| ID | Severity | Finding | Required action |
|---|---|---|---|
| STD-01 | Critical | Refresh error handler references unimported `InvalidToken` | Fix import and add expired/invalid token tests |
| STD-02 | High | Review queryset permits cross-user mutation through shared ModelViewSet | Owner-scoped student querysets and separate moderation |
| STD-03 | High | Student 2FA methods reference unregistered backend routes | Implement complete contract or remove unsupported UI |
| STD-04 | High | Student payments/subscriptions/wishlist pages lack confirmed route contracts | Trace exact calls and verify server persistence |
| STD-05 | High | Quiz answer secrecy and server-side scoring need explicit tests | Test serializer redaction and tampered submissions |
| STD-06 | High | Progress and completion must be protected from client manipulation | Validate lesson access, watch-time and completion server-side |
| STD-07 | High | Certificate claim/verification needs ownership and enumeration controls | Scope claims and minimize public verification payload |
| STD-08 | High | Live-session join links need enrollment/state checks | Enforce eligibility and session lifecycle |
| STD-09 | Medium | Assignment submission upload and resubmission controls need tests | Validate files, deadlines, ownership and status fields |
| STD-10 | Medium | Referral/reward idempotency and self-referral rules need verification | Server-authoritative transaction workflow |
| STD-11 | Medium | Query/community content and ownership require tests | Scope participants, sanitize content and enforce unique votes |
| STD-12 | Medium | Dashboard/report metrics need consistent definitions | Reconcile all progress and completion aggregates |

## 6. Required test scenarios

1. Student A cannot retrieve/update/delete Student B's enrollment, progress, attempt, submission, certificate, referral, query or review.
2. Student cannot change role, account status, verification status or another user's profile.
3. Student cannot access lesson/quiz/assignment for a course without eligible enrollment.
4. Student quiz payload cannot include correct-answer flags or scoring metadata.
5. Tampered quiz answers, score, pass state and quiz ID are rejected or recomputed server-side.
6. Progress updates for another student's lesson or an unassigned course are rejected.
7. Progress cannot be completed by a single forged percentage request.
8. Assignment submission cannot change grade/feedback/status and cannot overwrite another student's file.
9. Certificate claim is owner-scoped and repeated claim is idempotent.
10. Public certificate verification does not disclose private user data and resists code enumeration.
11. Student cannot join an unregistered, cancelled, completed or unrelated live session.
12. Query creation enforces enrolled course; replies are visible only to participants.
13. Community post/review mutation is owner-scoped; moderation endpoints reject student roles.
14. Referral self-use and duplicate reward events do not issue multiple rewards.
15. Payment success cannot be forged by client-side redirect or request payload.
16. Dashboard totals reconcile with the student's actual course records.

## 7. Completion status

- Student frontend page inventory: Section 2.
- Student backend function inventory: Section 2 and 3.
- Registered student endpoints: Section 4.
- Static findings: Section 5.
- Automated tests, browser workflows, provider integrations and database-backed execution: **not run**.
- No application code was modified as part of this audit document.
