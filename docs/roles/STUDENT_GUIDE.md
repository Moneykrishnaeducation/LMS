# LMS Student Guide

**Project:** LMS  
**Branch:** `feature/eight-app-backend-restructure`  
**Backend:** Django + Django REST Framework  
**API base:** `/api/v1/`

## 1. Welcome to the LMS

The Student account is the learner's personal space for accessing approved courses, watching available lessons, tracking progress, attempting quizzes, submitting assignments, joining permitted live sessions, checking certificates and managing learning-related requests.

Student data is private to the signed-in student unless an authorized Staff or Admin member needs it for an assigned operational task.

## 2. Sign-in and account security

- Sign in through the LMS login screen/API.
- Authentication uses secure HttpOnly cookies; the browser application should not expose token values.
- Sign out when using a shared computer.
- Never share your password, OTP, login session or private course links.
- If access is denied, contact Staff/Admin rather than trying to access another student's URL.

The backend provides session and authentication routes under `/api/v1/auth/`. The current user's role and permissions can be resolved through `GET /api/v1/roles-permissions/me/`.

## 3. Student profile

The Student can view and update permitted personal profile fields through the existing student profile API:

- `/api/v1/students/student-profiles/`

Student self-service updates are owner-scoped. The following fields are protected from student self-editing:

- Student code / student identifier.
- Linked login user identity.
- Account email and account status.
- Registration source.

Contact/profile details that are exposed as editable by the API may be updated by the student. If a protected account field needs correction, submit a request to the authorized Admin team.

## 4. Finding and requesting a course

Browse the published course catalogue through:

- `/api/v1/courses/courses/`

When a course requires approval or enrollment, submit a course access request:

- `POST /api/v1/admin-operations/course-requests/`
- `GET /api/v1/admin-operations/course-requests/`

You can view your own requests and their current status. You cannot view another student's requests.

Possible workflow states include pending review, approved, rejected or needs information. If Staff requests more information, provide the requested details through the process communicated by the LMS team.

When a request is approved, the backend creates or reactivates your existing course Enrollment. Approval is what enables access to protected course content; submitting a request alone does not grant access.

## 5. Learning and lesson access

Existing learning routes include:

- `/api/v1/enrollments/`
- `/api/v1/learning-progress/`
- `/api/v1/lessons/sections/`
- `/api/v1/lessons/lessons/`

Access depends on course approval, enrollment and lesson settings:

- Published free courses may allow learning without a separate enrollment.
- Protected course lessons require an active enrollment.
- A lesson explicitly marked as a preview may be available before enrollment.
- Unpublished lessons and unapproved courses are not available for normal student learning.

Protected lesson video, attachment and resource URLs are redacted from learner-facing API responses when the student is not entitled to access them. Do not share course links or attempt to bypass course access.

## 6. Learning progress

Use the learning progress area to track completed lessons and course progress. The backend validates course and lesson access before accepting progress updates. Progress for unapproved courses or inaccessible/unpublished lessons is rejected.

If progress appears incorrect, report the course, lesson and approximate completion time to Staff. Do not create duplicate progress entries or attempt to modify another student's progress.

## 7. Quizzes

- `/api/v1/quizzes/`

Students can view published quizzes available to them and submit attempts when they have the required course access. Learner responses do not expose answer keys or explanations intended for assessment review.

After submission, the result may include stars awarded when an active Admin-configured quiz reward rule applies. A reward depends on the quiz's configured pass threshold and minimum percentage. Not every quiz necessarily offers stars.

## 8. Assignments

- `/api/v1/assignments/`

Use the assignment area to view available tasks and submit work according to the instructions and deadlines shown by the LMS. You can view your own submissions and permitted feedback. Do not upload another student's work or share private submission links.

## 9. Live classes and attendance

- `/api/v1/live-classes/live-classes/`
- `/api/v1/meetings/`
- `/api/v1/attendance/`

Join only sessions available to your account and course. Meeting links and recordings are subject to session settings and provider availability. A scheduled batch session does not necessarily mean that a provider meeting link has already been created.

If a meeting link is missing or does not work, contact the assigned Staff member.

## 10. Stars and reward tiers

Your star balance and history are available through:

- `GET /api/v1/admin-operations/students/stars/`

Stars may be credited for approved Staff awards, qualifying quiz results or rewarded referrals. The backend records star activity in a transaction ledger; the displayed balance is derived from those transactions.

Reward tier information is available through:

- `/api/v1/admin-operations/reward-tiers/` (read access as exposed to the Student role)
- Student reward/tier status in the student dashboard/reward response.

Premium tier thresholds and benefits are configured by Admin. A premium tier is based on the configured star threshold; it is not a payment balance or a cash wallet. Review the published benefit information before assuming a particular benefit is active.

## 11. Referrals

Students can create and track their own referral records:

- `/api/v1/admin-operations/referrals/`

Use the referral code or link supplied by the LMS workflow when inviting someone. Self-referrals are not accepted. Referral status changes depend on the referred person's registration and the Admin review/reward workflow.

Stars are credited only after the referral meets the configured conditions and is marked as rewarded by an authorized operator. Creating a referral does not immediately award stars.

## 12. Official email account request

Students can submit and view their own official mailbox request through:

- `/api/v1/admin-operations/email-provisioning-requests/`

The request is reviewed by an authorized Staff/Admin operator. Submitting it does not instantly create an email account. The provider-side mailbox must be created separately by the authorized operator.

## 13. Support and notifications

- `/api/v1/support/`
- `/api/v1/notifications/`

Use support to ask questions or report course access, learning, assignment or live-session issues. Check notifications for updates to course requests, star rewards and other LMS activity.

Never include your password, OTP, session token or full payment-card details in a support ticket.

## 14. Student privacy and permitted access

You may access your own profile, course requests, learning progress, quiz attempts, assignment submissions, referral records, star history, mailbox requests and certificates as allowed by the API.

You may not:
- Open another student's profile, progress, submissions or certificates.
- Edit your student code, login identity or protected account fields.
- Access protected lessons without enrollment or an eligible preview/free-course rule.
- Change quiz results or reward balances.
- Access Staff/Admin dashboards or administrative records.

The backend enforces permissions and ownership. Hiding a page or button in the frontend is not the security mechanism.

## 15. Student learning checklist

- [ ] Sign in using your own account.
- [ ] Check your profile details.
- [ ] Browse the available courses.
- [ ] Submit a course access request when required.
- [ ] Wait for approval before opening protected lessons.
- [ ] Watch lessons and keep learning progress updated.
- [ ] Complete quizzes and assignments before their deadlines.
- [ ] Join permitted live sessions.
- [ ] Review certificates, notifications and support responses.
- [ ] Check your star balance, referral status and reward tier details.
- [ ] Sign out on shared devices.

## 16. Important notes

- Course access requests are not the same as course approval or enrollment.
- Star rewards depend on configured rules and approval; stars are not cash.
- Premium tier thresholds and benefits may change through Admin configuration.
- Official mailbox creation is a separate provider-side operation.
- Some external video and meeting services depend on provider availability.
