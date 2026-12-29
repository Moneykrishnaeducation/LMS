# Student UI and UX audit

## Scope

Frontend student routes, shared course details, navigation and learning controls were reviewed against the current student API. No backend source was changed. The running local app was checked using an existing student session. The browser review covered the dashboard, course list, progress, assignments, quizzes, live classes, certificates, rewards, profile and settings. Settings sections were opened and the dashboard and settings layouts were inspected visually.

## Findings and changes

| Area | Finding and action |
| --- | --- |
| Dashboard | Course details and certificates were not consistently normalized. Catalog shortcuts led to course requests and messaging had no working endpoint. Corrected normalization and linked shortcuts to available pages. |
| My courses and course details | Enrollment actions could call an admin endpoint. Removed student enrollment writes and show coordinator guidance. Course lookup now supports slugs. |
| Learning player | Opening a classroom could attempt enrollment. Completion could toggle twice and failed saves looked successful. Removed automatic enrollment, guarded duplicate completion requests and show save failures. Invalid lesson IDs no longer silently select another lesson. |
| Progress | The page expected an aggregate object from a lesson-progress list. It now uses dashboard statistics and lesson records to calculate course counts and chart values. |
| Assignments | The previous file picker did not transmit files. The page now accepts written answers and links, reads existing submissions and respects graded and closed states. |
| Quizzes | Backend question points and multiple-choice types needed normalization. Added keyboard-operable answer controls and multiple selections. Unsupported short-answer questions are identified before submission. |
| Live classes | Registration and join actions used unavailable staff endpoints. The student schedule now shows enrolled-course sessions and opens available HTTPS links. |
| Certificates | The details dialog claimed online verification without making a verification request. Labels now describe the available details and browser printing. |
| Rewards | The rewards endpoint returns transaction records. The page uses the dashboard balance and transaction history, with loading, empty and error states. |
| Profile and settings | Account updates and photo upload remain available in settings. Address, notification preferences, verification and security controls are shown as unavailable where corresponding persistence endpoints are missing. |
| Course requests, community, messages and wishlist | Existing routes used absent endpoints, local stubs or private support queries. Direct URLs show availability guidance and these entries were removed from student navigation. No private queries are displayed as community posts. |

## Verification and limits

The local student session showed two enrolled courses and the progress page displayed matching course counts. The browser session had no assignments, quizzes, live sessions, certificates or reward activity available for exercising populated states. No assignment, quiz, profile or other student data was submitted during the browser review. Responsive behavior and keyboard interaction were reviewed in source where applicable and still need dedicated device and assistive technology testing.

Features requiring backend support remain unavailable. These include self-enrollment, course access requests, personal wishlists, direct messaging, community discussions, document uploads for assignments, and the settings listed above. Short-answer quiz grading also requires backend support. The existing API controls access to course resources and determines submission results.

## Second review — 2026-12-29

The frontend review was repeated against the current API and the local student session. The following changes were made in this pass.

- Corrected role mismatch navigation so it returns users to their own workspace without signing them out. Login preserves the intended destination.
- Corrected course resume links to use known lesson IDs or open course details to find the next lesson.
- Surfaced progress-loading failures in the classroom and prevented completion changes until progress is available. Fixed next-lesson state after a successful save and persisted the autoplay preference locally.
- Corrected catalog links, certificate recipient names and misleading completion, verification and profile-sharing labels.
- Prevented logout requests from recursively triggering session expiry handling.

### Verification

Frontend build, lint and six unit tests passed. The local student session was used to check the course library, list view, course filters, progress table, course detail, classroom review, profile and settings. Notification and security settings showed their unavailable states. No student submissions or settings changes were made.

The available account had two completed courses. Populated assignments, quizzes, live classes, certificates and rewards could not be exercised. Mobile layouts and assistive technology still need dedicated testing. Classroom completion writes were not tested against live data.

### Remaining backend risks and limitations

- High priority for backend review: the published course catalog uses StudentCourseSerializer, which includes lesson video and content URLs without an enrollment check in that serializer. This may expose non-preview media links to unenrolled students. This is a source review finding and was not tested by attempting unauthorized access. Review catalog redaction and media authorization at the server and storage layers.
- Notification preferences, security settings and several other student features remain unavailable where persistence endpoints are missing. Short-answer grading and file submission require backend support.
- Session expiry currently requires signing in again. Automatic token refresh was not added in this UI-only pass.

No backend source was changed.
