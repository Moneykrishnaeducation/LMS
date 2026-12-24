# LMS Staff Guide

**Project:** LMS  
**Branch:** `feature/eight-app-backend-restructure`  
**Backend:** Django + Django REST Framework  
**API base:** `/api/v1/`

## 1. Purpose of the Staff role

Staff members support students and deliver learning activities for the courses, batches and tasks assigned to them. Staff access is scoped: being Staff does not grant system-wide access to every student, course or administrative record.

The backend uses the existing Staff account and profile structure. Staff workflows extend the existing course, lesson, quiz, assignment, live-class, support, notification and student domains.

## 2. Sign-in and access

1. Obtain a CSRF cookie through `GET /api/v1/auth/csrf/` when using cookie-based writes.
2. Sign in through `POST /api/v1/auth/login/`.
3. Send browser credentials with API requests.
4. Include the CSRF cookie value in `X-CSRFToken` for POST, PATCH, PUT and DELETE.
5. Load the current role and permission list from `GET /api/v1/roles-permissions/me/`.
6. Sign out through `POST /api/v1/auth/logout/`.

JWTs are held in HttpOnly cookies. Do not copy tokens into browser storage or share credentials. A 403 is a permission denial, not necessarily an expired login.

## 3. Staff dashboard

The Staff dashboard is available through:

- `GET /api/v1/admin-operations/dashboard/`

The response is scoped to Staff assignments and permitted operational records. Depending on assigned work and permissions, dashboard metrics include:

- Students and active learning activity within the Staff member's scope.
- Courses assigned to the Staff member.
- Average learning progress for the permitted student/course scope.
- Pending course-access requests awaiting review.
- Pending KYC, referral and assignment work where the Staff member has access.
- Upcoming live sessions.
- Assigned support tickets.
- Unread notifications.

Counts are server-derived. Do not calculate access rights from dashboard values or assume that a zero count means the user has no records outside their scope.

## 4. Student monitoring

Staff can monitor students connected to their assigned courses or other permitted work.

Relevant existing route groups include:

- `/api/v1/students/student-profiles/`
- `/api/v1/enrollments/`
- `/api/v1/learning-progress/`
- `/api/v1/assignments/`
- `/api/v1/quizzes/`
- `/api/v1/attendance/`
- `/api/v1/notifications/`

Use search, filters and pagination rather than downloading the entire student directory. Do not attempt to view or edit a student outside the Staff member's permitted scope.

## 5. Course access requests

Students can request access to published courses. Staff with the relevant permission can review those requests.

Endpoints:

- `GET /api/v1/admin-operations/course-requests/`
- `POST /api/v1/admin-operations/course-requests/{id}/review/`

A review should include a supported decision and notes where required. The workflow supports approval, rejection and requests for more information.

When a request is approved, the backend creates or reactivates the student's existing Enrollment record. This is the source of course entitlement; do not manually create a duplicate enrollment for the same request.

Required permission codes:

- `course_requests.read`
- `course_requests.review`

## 6. Course and lesson delivery

Staff can work with courses and lessons only when the relevant course is assigned to them and the required permissions are granted.

Existing route groups:

- `/api/v1/courses/courses/`
- `/api/v1/lessons/sections/`
- `/api/v1/lessons/lessons/`
- `/api/v1/courses/upload/`
- `/api/v1/lessons/upload/`

Course sections and lessons currently live in the `Course.sections` JSON structure. Follow the existing API serializer contract; do not assume lessons are independent database records in every workflow.

Staff should:
- Keep lesson titles, descriptions, order and published state accurate.
- Use the approved upload endpoint for lesson resources.
- Confirm course assignment before editing content.
- Avoid sharing protected video or attachment URLs outside the LMS.
- Escalate course publication, archive or global category changes if the Staff role does not have those permissions.

## 7. Quiz creation and monitoring

Staff can read and monitor quizzes and manage quizzes/questions for courses they teach or are actively assigned to, subject to permissions.

- `/api/v1/quizzes/`

Relevant permissions include:

- `quizzes.read`
- `quizzes.manage`

Students should see only published quizzes that they are entitled to attempt. Do not share answer keys, explanations or another student's attempt data.

Quiz star rewards are configured by Admin. After a student submits a qualifying passing attempt, the backend applies the active reward rule and records the reward in the star ledger. Staff should not manually promise or duplicate an automated quiz reward.

## 8. Assignments and progress

- `/api/v1/assignments/`
- `/api/v1/learning-progress/`
- `/api/v1/certificates/`

Staff can monitor submissions, review and grade permitted assignments, and track student progress for assigned courses. Progress updates are subject to course approval and lesson publication/access rules. Certificate issuance and changes remain permission-controlled.

## 9. Live sessions and attendance

- `/api/v1/live-classes/live-classes/`
- `/api/v1/meetings/`
- `/api/v1/attendance/`

Use existing live-class and meeting workflows for sessions. Batch schedule records in Admin Operations are planning/schedule metadata and do not automatically create a provider meeting. Zoom meeting creation, joining and recordings depend on the existing provider integration and deployment configuration.

## 10. Stars and student rewards

Staff with `rewards.award` permission can award stars:

- `POST /api/v1/admin-operations/staff/stars/award/`

The award is recorded as a ledger transaction, supports idempotency to prevent duplicate processing and creates a student notification/audit event. Provide a clear reason and award only under the organization's reward policy.

Staff can monitor the student's star balance only where the relevant student/reward read permission and scope allow it. Do not edit balances directly in the database.

## 11. Referrals and support

Students can create referrals and view their own referral status. Staff access to referral records is limited by assigned scope and granted permissions.

Existing support routes:

- `/api/v1/support/`

Work only on support tickets assigned to the Staff member or otherwise included in the Staff permission scope. Keep internal notes professional and avoid including passwords, authentication tokens or unnecessary sensitive information.

## 12. Official mailbox requests

Students may submit an official mailbox request. Staff can monitor or process requests only if granted the corresponding permission:

- `/api/v1/admin-operations/email-provisioning-requests/`

This is a request and tracking workflow. It does not create a Google Workspace or Microsoft 365 mailbox automatically. Escalate provider-side creation to the authorized Admin/operator.

## 13. Staff permission model

The following permissions are examples of capabilities that may be granted:

- `staff.dashboard.read`
- `course_requests.read`, `course_requests.review`
- `quizzes.read`, `quizzes.manage`
- `rewards.award`
- Course, lesson, assignment, attendance, support and student read/update permissions as required.

Permission catalogue records are seeded by:

```bash
python manage.py seed_admin_operations_permissions
```

Seeding does not grant permissions. A Superuser or authorized role administrator must grant the minimum required permissions. Staff access must remain restricted to assigned courses, students and tickets.

## 14. Staff daily checklist

- [ ] Review assigned dashboard work and notifications.
- [ ] Check pending course-access requests.
- [ ] Review student progress and assignment submissions.
- [ ] Update assigned course lessons and learning materials.
- [ ] Prepare and monitor quizzes for assigned courses.
- [ ] Confirm upcoming live sessions and attendance records.
- [ ] Resolve assigned support tickets.
- [ ] Award stars only when authorized and justified.
- [ ] Escalate KYC, account, role, payment and provider-side tasks outside Staff scope.
- [ ] Sign out on shared devices.

## 15. Important limitations

- Staff access is permission- and assignment-scoped; it is not system-wide Admin access.
- Staff cannot manage roles/permissions or global platform configuration.
- Mailbox provisioning requires an external provider operator.
- External meeting creation depends on the configured meeting integration.
- Secure video delivery requires private storage and signed playback URLs.
- Payment processing and financial ledger workflows are not implemented.
