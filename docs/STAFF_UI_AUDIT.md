# Staff UI and student engagement audit

## Scope

Reviewed staff routes and their current API contracts. Changes are frontend-only. Student Community, My Reviews and Learning Report are available in the student sidebar.

## Staff review

| Area | Result |
| --- | --- |
| Dashboard | Live navigation checked. Removed course links that redirected away from staff and replaced empty meeting links with session navigation. |
| Courses and lessons | Library and lesson viewer opened in the browser. Staff views are read-only where the current UI and course endpoint do not support editing. |
| Students | Roster opened with search, status and pagination controls. Student creation is wired to the staff endpoint. No account was created during verification. |
| Assignments | Gradebook opened. Corrected staff grading to use staff grade endpoints and filter submissions by assignment. Staff resubmission status is unavailable. The staff API does not expose submission status updates, so student-facing status and feedback still need backend verification. |
| Quizzes | Question bank opened. Staff is a read-only viewer in the current interface. |
| Live classes | Schedule and host view opened. Participant tracking, recording sync and session reports point to absent staff routes, so these actions are disabled. |
| Attendance and messages | The staff API has no matching routes. Navigation no longer offers attendance, and direct routes show availability guidance. Messaging no longer presents a local-only send action. |
| Community | Discussion board and creation dialog opened. Added load and creation errors, keyboard dismissal and dialog focus management. |
| Reviews | Review screen opened. Fixed error propagation so failed requests show a retry option. |
| Reports | Report screen opened. Chart now uses monthly staff dashboard data. CSV export escapes spreadsheet formula prefixes. |
| Profile | Profile screen opened. Removed fields the current account endpoint does not save. Name and photo controls remain. |

## Student additions

- Community supports search, category filtering, publishing, replies and upvotes. Errors remain visible and failed drafts are preserved.
- My Reviews lists the current student's reviews and supports submitting feedback for an enrolled course.
- Learning Report uses the student's progress data and exports a CSV summary.

## Verification and limitations

The frontend production build, lint command and six existing unit tests passed. Lint still reports existing warnings. A local staff session was used to open the dashboard, course library, lesson viewer, roster, gradebook, quiz bank, live classes, community, reviews, reports and profile. The discussion dialog was opened and dismissed. The new student screens were built successfully but were not exercised with a student session in this pass.

No live grades, posts, reviews, accounts, profile changes or meetings were submitted. Populated workflows, write permissions, mobile layouts and assistive technology need dedicated testing in a disposable environment.

## Backend follow-up

- Staff dashboard and several staff querysets return system-wide records. Review intended staff course and student ownership boundaries before production use.
- The shared review and community viewsets use authentication alone for their base permissions and expose model update/delete actions. Review ownership and role restrictions, including review email fields and moderation actions. Frontend filtering cannot enforce access control.
- Staff attendance, messaging, participant tracking, recording sync and session-report routes need server support to enable those controls.
- Staff grade records can be saved through the grade endpoint, but the staff submission endpoint is read-only. Confirm the desired student-visible grading lifecycle.
