# Admin UI audit

## Coverage

Reviewed the six main admin destinations and all 22 workspace tabs in the local Edge session. Also opened the course editor from a course row. Browser checks used the existing administrator session and did not submit changes, delete records, send email, or sign out.

## Page and control inventory

| Workspace | Sections and controls reviewed | Result |
| --- | --- | --- |
| Dashboard | Date range, refresh, work queue, KPI links, chart periods, quick actions | Page and links render. Add user now opens the account form. The community shortcut now opens student queries. |
| Users & Access | Users search, role/status filters, pagination, add/edit/delete dialogs, password generator; signup request filters | Add, edit, delete confirmation and password generation opened or responded. Signup requests had no records to review. KYC and custom permissions show unavailable states. |
| Courses & Catalog | Course filters, inspect, moderation actions, create course, manage lessons; categories and enrollment filters and dialogs | Course inspection, creation, lesson management, new category and enrollment dialogs opened. Course editor sections switched. Record changes were not submitted. |
| Assessments | Assignment filters, export, creation and submission actions; quiz creation, question management, certificate filters and review | Assignment and quiz creation dialogs opened. No assignment submissions or certificate records were available for conditional actions. |
| Live & Community | Live class filters, schedule, detail and status actions; student query filters and thread actions | Scheduling dialog opened. No live sessions or queries were available for record-specific controls. Community and reviews show unavailable states. |
| Reports & Governance | Report chart metric and period, CSV export, email draft form, email log filters, referral tabs, settings sections | Chart switches and settings tabs responded. Email draft dialog opened. Audit logs, CMS and broadcasts show unavailable states. Settings saving is disabled because persistence is unavailable. |
| Shared navigation | Sidebar, account menu, global Create Course, keyboard Escape and dialog focus | Navigation and popup opening/dismissal checked. Account menu now links to reports instead of unavailable audit logs. |

## Remaining verification

Record-specific actions require suitable test records. This session did not verify save, approval, rejection, deletion, suspension, upload, email delivery, session termination, or external Zoom operations end to end. Test these in a disposable environment with representative records. A full screen-reader and physical-device accessibility review also remains outstanding.

## Integration and security findings

- KYC, custom roles, community moderation, reviews, audit logs, CMS and broadcasts are unavailable in the current workspace. Their placeholder tabs should not be treated as operational workflows.
- Settings are a preview. The interface now disables saving and explains the limitation.
- Account provisioning returns `email_sent: false` in the current backend. The form now explains that login details must be shared securely and does not promise an email.
- The account registration view sets `is_superuser` for an admin-role account. Its permission check uses the actor's admin role. Review this privilege boundary in the backend before production use. The UI restriction alone cannot enforce it.
