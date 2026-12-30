# Staff workflow audit

**Repository:** Moneykrishnaeducation/LMS  
**Branch reviewed:** `feature/eight-app-backend-restructure`  
**Audit type:** static function/workflow and frontend-to-backend integration review  
**Status:** source-derived findings; runtime behaviour not verified.

## 1. Audit method and boundaries

Reviewed staff URL registration, staff viewsets and helper functions, staff serializers, shared role permissions/authentication, staff frontend page inventory and the shared API service. Workflows are traced from staff UI to endpoint, view/action, serializer and model operation. The audit distinguishes code presence from verified runtime behaviour.

## 2. Staff application inventory

Frontend pages:
- Dashboard: `InstructorDashboard.tsx`, `StaffDashboard.tsx`.
- Courses: `CourseManager.tsx`, `StaffMyCourses.tsx`, `CourseBuilder.tsx`, `StaffCourseCreate.tsx`, `StaffCourseEdit.tsx`.
- Lessons: `StaffLessons.tsx`.
- Assessments: `StaffQuizManagement.tsx`, `StaffAssignments.tsx`, `AssignmentGrading.tsx`.
- Learners: `StaffStudents.tsx`, `StaffAttendance.tsx`.
- Live classes: `LiveClassScheduler.tsx`, `StaffLiveClasses.tsx`.
- Communication and engagement: `StaffMessages.tsx`, `StaffCommunity.tsx`, `StaffReviews.tsx`.
- Reporting and account: `StaffReports.tsx`, `StaffProfile.tsx`.

Backend:
- `staff/urls.py` registers dashboard, students, courses, enrollments, lessons, quizzes, quiz questions/options, assignments, submissions, grades, live sessions, queries, student profiles, reviews, community and signup requests.
- `staff/views/handlers.py` contains all staff viewsets, `assigned_course_ids`, student serialization/list/create workflows and dashboard aggregation.
- `staff/serializers/api.py` contains course, student, lesson, quiz, assignment, submission, grade, live-session, query, community and reply serialization.
- Shared modules: admin role permissions, quiz question actions, Zoom actions, review/community viewsets and auth.

## 3. Function-by-function workflow review

### 3.1 Staff role and course assignment scope

**Workflow:** authenticate staff → resolve assigned course IDs → expose assigned course resources → enforce same scope on detail, create, update and delete.

Function:
- `assigned_course_ids(user)`
- `StaffBaseViewSet`
- `IsStaffRole` and shared role helpers.

**Confirmed high-risk issue:** the inspected `StaffCourseViewSet.get_queryset()` returns `Course.objects.all()`, not courses filtered by `assigned_course_ids(user)`. This exposes the full course list to staff at the API level.

**Further confirmed scope concerns**
- `StaffQuizViewSet.get_queryset()` returns all quizzes.
- `StaffQuizQuestionViewSet` and `StaffQuizOptionViewSet` do not establish course-scoped querysets in the inspected implementation.
- `StaffLiveSessionViewSet.get_queryset()` returns all live sessions.
- `StaffQueryViewSet.get_queryset()` returns all student queries.

These are backend authorization concerns. Frontend filters or hidden buttons do not remediate them.

**Required design:** define one canonical course scope helper and apply it to every queryset and related-object validation. For each write, validate that the target course/quiz/question/option/session/assignment belongs to an assigned course. Admin override must be explicit and tested.

### 3.2 Staff dashboard

**Workflow:** dashboard page → `/api/staff/dashboard/` → `dashboard(request)` → learner/enrollment/course/session/progress aggregations → dashboard cards/charts.

Function: `dashboard`.

Observed behaviour:
- Detects admin versus staff.
- For non-admin staff, filters some student and enrollment records using `created_by` / `enrolled_by`.
- Still loads all courses into `all_courses`.
- Counts all `CourseSection` rows for `total_modules`.
- Loads live sessions without a staff-assigned-course filter.
- Progress aggregation is global before student-facing dashboard construction.

**Impact:** totals, upcoming classes and course details can include unrelated courses and records. `created_by` is not a substitute for assigned-course scope.

### 3.3 Courses and curriculum management

**Workflow:** staff course list → course detail/create/edit → sections → lessons → student course content.

Backend:
- `StaffCourseViewSet.get_queryset`
- `StaffLessonViewSet._is_admin`
- `StaffLessonViewSet.get_queryset`
- `perform_create`, `perform_update`, `perform_destroy`
- `StaffCourseSerializer`, `serialize_course_sections`, `StaffLessonSerializer`.

**Checks / risks**
- Course queryset is unrestricted (confirmed).
- Validate course assignment on create/update and reject edits to unassigned courses.
- Lesson queryset and write methods must use assigned-course scope for both existing and newly supplied course/section IDs.
- Prevent moving a lesson into an unassigned course by changing foreign keys.
- Curriculum sync should be transactional and preserve lesson/progress references.
- Validate video URL/provider, lesson type, ordering, visibility and publication transitions.
- Verify deletion behaviour where a lesson already has progress or quiz references.

### 3.4 Quizzes and question management

**Workflow:** staff quiz list/create/edit → question and option CRUD/import → student quiz view → student attempt → staff results.

Backend:
- `StaffQuizViewSet.get_queryset`, `perform_create`.
- `StaffQuizQuestionViewSet`
- `StaffQuizOptionViewSet`
- Shared `QuizQuestionsActionMixin`: `parse_document`, `upload_questions`, `batch_save_questions`, `sample_template`, `attempts`.
- Staff quiz/question/option serializers.

**Confirmed concern:** quiz, question and option access does not consistently establish assigned-course scope in the inspected viewsets. A staff user may access question data outside assigned courses unless another uninspected layer blocks it; no such object-level enforcement was established in the reviewed code.

**Checks / risks**
- Validate parent quiz belongs to assigned course for every create/update.
- Validate question/option parent relationships to prevent cross-quiz reassignment.
- Ensure answer keys are only visible to authorized staff and not exposed through student serializer paths.
- Ensure question import validates all data before destructive replace.
- Protect attempts and answers as learner records; enforce course assignment before returning.
- Test duplicate submissions, time limits and grading calculations.

### 3.5 Assignments, submissions and grading

**Workflow:** staff creates assignment → student submits → staff views submissions → grades → student sees grade/feedback.

Backend:
- `StaffAssignmentViewSet.get_permissions`, `get_queryset`, `perform_create`.
- `StaffSubmissionViewSet.get_queryset`.
- `StaffGradeViewSet.get_queryset`, `perform_create`, `perform_update`.
- Staff assignment/submission/grade serializers.

**Checks / risks**
- Confirm every queryset filters by assigned course and student enrollment.
- Verify `get_permissions` does not permit an unintended role/method combination.
- Prevent staff from grading another instructor's assignment/submission.
- Validate grade range, rubric, feedback length, grade state and resubmission policy.
- Ensure grade creation is idempotent or updates a single authoritative grade.
- Restrict submission file downloads to assigned staff and owning student.
- Confirm grade publication is atomic and audit logged.

### 3.6 Students and enrollment

**Workflow:** staff learner list/profile → course enrollment view → learner progress and contact → create learner/enroll → update learner profile.

Backend:
- `StaffStudentList.get_queryset`
- `StaffEnrollmentViewSet.get_queryset`, `perform_create`
- `StaffStudentProfileViewSet._serialize_student`
- `list`, `create_student`
- `StaffStudentPagination`
- `StaffStudentSerializer`.

**Checks / risks**
- Student list/profile visibility should derive from assigned course enrollment or an explicit staff-owned cohort, not merely `created_by`.
- `create_student` must validate course scope before creating enrollment. The inspected flow looks up a course by ID without an assigned-course constraint; staff may be able to enrol a created student into an arbitrary course.
- Validate student role and prevent privilege escalation through profile fields.
- Prevent staff from changing identity, verification, active status or role fields unless explicitly authorized.
- Avoid exposing private profile fields to unrelated staff.
- Ensure progress aggregates include only assigned courses and do not mix progress across unrelated enrollments.

### 3.7 Live sessions and attendance

**Workflow:** staff schedules class → Zoom meeting created → session started/ended → enrolled student joins → attendance captured → reports.

Backend:
- `StaffLiveSessionViewSet.get_queryset`
- `perform_create`
- Shared `ZoomLiveSessionActionMixin.zoom_status`, `start`, `end`, `join`
- Zoom helpers and webhook.

**Confirmed concern:** staff live-session queryset is unrestricted.

**Checks / risks**
- Require assigned-course scope for create, list, detail, update, delete, start, end and join.
- Ensure staff can only host/manage sessions for assigned courses.
- Enforce session state transitions and prevent cancelled/completed session starts.
- Do not return student join links to unrelated users.
- Verify Zoom webhook authenticity and duplicate-event handling.
- Validate attendance against provider events, not client claims.

### 3.8 Student queries and messaging

**Workflow:** student creates query → staff sees assigned queries → staff assigns/replies → student sees reply.

Backend:
- `StaffQueryViewSet.get_queryset`
- `perform_create`, `perform_update`, `reply`
- `StaffQuerySerializer`, `StaffReplySerializer`.

**Confirmed concern:** `get_queryset` returns all queries. A staff member can potentially read or reply to a student's query outside their course scope.

**Checks / risks**
- Filter by assigned course and/or explicit assignment to staff.
- Validate query course against student enrollment and staff assignment.
- Ensure replies are authored by authenticated staff and cannot be spoofed.
- Restrict updates to allowed fields; do not permit arbitrary student/course/assignee reassignment.
- Keep query visibility private to the student, assigned staff and authorized admin.
- Add audit history for assignment and status changes.

### 3.9 Reviews and community

**Workflow:** review moderation/reply and community post/reply/upvote.

Staff router directly registers shared `CourseReviewViewSet` and `CommunityPostViewSet` from admin module.

**Risk:** the shared review viewset has an unrestricted authenticated queryset and ModelViewSet mutation surface. Staff-specific route registration does not add a staff course-scope boundary by itself.

**Checks / risks**
- Separate staff moderation permissions from student review ownership.
- Scope review moderation to assigned courses unless staff are explicitly global moderators.
- Community post moderation must have defined edit/delete authority and audit history.
- Validate reply author and ensure upvote uniqueness.
- Verify staff cannot approve/reject reviews outside assigned scope.

### 3.10 Signup requests

**Workflow:** staff signup-request queue → inspect request → update review status/notes.

Backend: `StaffSignupRequestViewSet` inherits `BaseSignupRequestReviewViewSet`, including `get_queryset` and `partial_update`.

**Checks / risks**
- Verify staff queryset only includes requests delegated to them.
- Verify staff cannot perform admin-only approve/reject/invite operations.
- Ensure status transitions are constrained and every decision records reviewer/time/reason.
- Validate email/phone privacy and avoid exposing setup tokens.

### 3.11 Reports, profile and community UI

Frontend pages exist for reports, profile, attendance, community and reviews. Their presence alone does not establish backend contract correctness. Verify each data request and mutation against staff-specific routes and assigned-course authorization. In particular, confirm report exports do not query global data through admin endpoints.

## 4. Staff API route inventory

Registered in `staff/urls.py`:
- `dashboard/`
- `students/`
- `courses/`
- `enrollments/`
- `lessons/`
- `quizzes/`
- `quiz-questions/`
- `quiz-options/`
- `assignments/`
- `submissions/`
- `grades/`
- `live-sessions/`
- `queries/`
- `student-profiles/`
- `reviews/`
- `community/`
- `signup-requests/`

## 5. Prioritized staff findings

| ID | Severity | Finding | Required action |
|---|---|---|---|
| STF-01 | Critical | Staff course queryset returns all courses | Filter by canonical assigned-course IDs; object tests |
| STF-02 | Critical | Quiz/question/option scope is not consistently enforced | Scope parent and child resources and all writes |
| STF-03 | Critical | Staff queries queryset is unrestricted | Scope by assigned course/explicit assignee |
| STF-04 | High | Staff live sessions queryset is unrestricted | Scope list/detail/actions and validate host/course |
| STF-05 | High | Staff dashboard loads all courses/modules/live sessions | Apply same scope to every aggregate |
| STF-06 | High | Student creation/enrollment accepts course lookup without clear assignment check | Validate assigned course before enrollment |
| STF-07 | High | Shared review route does not add staff-specific ownership/scope | Separate moderator policy and course scope |
| STF-08 | High | Assignment/submission/grade object scope needs consistent tests | Enforce assigned course on all CRUD paths |
| STF-09 | Medium | Staff signup review delegation and transition permissions need tests | Define staff/admin state machine |
| STF-10 | Medium | Report exports and attendance workflows require endpoint contract verification | Trace requests and verify scoped datasets |

## 6. Required test scenarios

1. Staff A cannot list, retrieve, edit or delete Staff B's unassigned course.
2. Staff A cannot read or mutate quiz/question/option belonging to an unassigned course.
3. Staff cannot create quiz/lesson/assignment under an unassigned course by supplying its ID.
4. Staff cannot move an owned object into an unassigned course.
5. Staff dashboard counts and upcoming sessions include only assigned courses.
6. Staff cannot read/reply to queries for unrelated courses.
7. Staff cannot view/download submissions outside assigned courses.
8. Staff cannot grade another course's submission.
9. Staff cannot schedule/start/end/join-manage a session outside assigned courses.
10. Staff cannot enrol a learner into a course they are not assigned to.
11. Student cannot access staff endpoints; staff cannot access admin-only endpoints.
12. Review moderation is restricted to explicitly authorized staff and course scope.
13. Pagination/filter/export results preserve the same access scope.
14. Direct object-ID requests are denied even if the UI hides the record.

## 7. Completion status

- Staff frontend page inventory: Section 2.
- Staff backend function inventory: Section 2 and 3.
- Registered staff endpoints: Section 4.
- Static findings: Section 5.
- Automated tests, browser workflow tests and database-backed execution: **not run**.
- No application code was modified as part of this audit document.
