# Staff & Student UI/UX Audit

**Reviewed:** 2026-12-28
**Branch:** `feature/eight-app-backend-restructure`
**Scope:** `lms_frontend/src/pages/staff/` (20 `.tsx` files: 15 routed, 5 unrouted) and `lms_frontend/src/pages/student/` (21 `.tsx` files: 16 routed, 5 unrouted). Total: **41 `.tsx` files**. Note: `StaffCourseEdit.tsx` is also mounted under `/admin/course-edit/:id`.

## Executive Summary

| Category | Staff | Student | Total | Status in this PR batch |
| --- | ---: | ---: | ---: | --- |
| Native browser dialogs (`alert` / `window.confirm`) | 18 (7 files) | 3 (2 files) | **21** | Routed `alert()` calls being resolved in this PR batch (unrouted legacy files remain on disk) |
| Distracting animations (`animate-bounce` / `animate-ping`) | 4 | 3 | **7** | **Fixed (0 left)** |
| No-op `animate-in` / `fade-in` / `zoom-in-95` lines | 15 (5 files) | 6 (5 files) | **21** | **Fixed (0 left)** |
| `fixed inset-0` modals missing `role="dialog" aria-modal="true"` | 9 (5 files) | 8 (7 files) | **17** | **Fixed (0 left)**; focus traps / `Escape` / backdrop dismiss being rolled out in this PR batch |
| Oversized hero headers (`text-3xl sm:text-4xl` / `lg:text-4xl`) | 6 | 1 | **7** | Being resolved in this PR batch |
| API-backed files without `role="alert"` error banners | 15 / 19 | 16 / 20 | **31 / 39** | Routed error banners being resolved in this PR batch |
| Off-brand `purple-*` / `indigo-*` primary accents | See §4 | See §4 | — | Being resolved in this PR batch |
| Static KPI copy & fake quiz fallback | See §6 | See §6 | — | Being resolved in this PR batch |
| Unrouted / legacy `.tsx` files & barrel exports | 5 | 5 | **10** | **Unused barrel re-exports trimmed**; files remain on disk pending cleanup/backend routes |

> `tailwindcss-animate` is **not** installed in `lms_frontend/package.json`. Keyframe utilities defined in `lms_frontend/src/index.css` are `.lms-fade-in`, `.lms-scale-in`, and `.lms-slide-in`.

---

## P1 — High Priority

### 1. Native Browser Dialogs (21 occurrences across 9 files)

Blocking `window.alert()` / `window.confirm()` calls break visual consistency, block the main thread, and lack accessible error context.

| File | Routed? | Count | Lines & Type |
| --- | --- | ---: | --- |
| `lms_frontend/src/pages/staff/StaffCourseCreate.tsx` | Yes | 6 | L132, L153, L171, L192, L266, L315 (`alert`) |
| `lms_frontend/src/pages/staff/StaffCourseEdit.tsx` | Yes (also Admin) | 5 | L103, L124, L141, L161, L282 (`alert`) |
| `lms_frontend/src/pages/staff/StaffQuizManagement.tsx` | Yes | 2 | L140, L275 (`alert`) |
| `lms_frontend/src/pages/staff/StaffMyCourses.tsx` | Yes | 2 | L178, L211 (`alert`) |
| `lms_frontend/src/pages/staff/StaffLessons.tsx` | Yes | 1 | L147 (`alert`) |
| `lms_frontend/src/pages/staff/CourseBuilder.tsx` | No | 1 | L142 (`alert`) |
| `lms_frontend/src/pages/staff/CourseManager.tsx` | No | 1 | L28 (`window.confirm`) |
| `lms_frontend/src/pages/student/StudentSubscriptions.tsx` | No (re-exported) | 2 | L92, L98 (`alert`) |
| `lms_frontend/src/pages/student/StudentPayments.tsx` | No (re-exported) | 1 | L115 (`alert`) |

**Recommendation:** Replace inline validation/error `alert()` calls with existing inline `role="alert"` banners or toast state, and replace `window.confirm()` in `CourseManager.tsx` (or remove dead unrouted files).

### 2. Missing Error States & Swallowed Exceptions (31 of 39 API-backed files lack `role="alert"`)

Only **8 of 39** API-backed files render `role="alert"` error UI:
- **Staff (4):** `StaffCommunity.tsx`, `StaffProfile.tsx`, `StaffReports.tsx`, `StaffStudents.tsx`
- **Student (4):** `StudentCommunity.tsx`, `StudentCourseRequests.tsx`, `StudentDashboard.tsx`, `StudentRewards.tsx`

Routed files with missing load/action error banners or silent catches:
- **Staff (11 routed):**
  - `console.error`-only catches: `StaffAssignments.tsx` (4 catches; only `setCreateError`), `StaffCourseCreate.tsx` (7), `StaffDashboard.tsx` (1), `StaffLessons.tsx` (1), `StaffMessages.tsx` (1), `StaffMyCourses.tsx` (3).
  - Empty catch block: `StaffCourseEdit.tsx` (1 empty, 3 console-only).
  - No `try/catch` or error state: `StaffAttendance.tsx`, `StaffReviews.tsx`.
  - Partial feedback only: `StaffLiveClasses.tsx` (`setZoomStatus`), `StaffQuizManagement.tsx` (upload errors only).
- **Student (12 routed):**
  - Empty catch blocks: `StudentLearningPlayer.tsx` (3 empty, 3 console-only), `StudentCourseDetail.tsx` (1 empty, 1 console-only), `StudentProfile.tsx` (1 empty, 2 console-only), `StudentQuiz.tsx` (1 empty), `StudentSettings.tsx` (1 empty).
  - `console.error`-only catches: `MyCourses.tsx` (1), `MyProgress.tsx` (1), `StudentAssignments.tsx` (1; only `setSubmitError`).
  - No error state / no `try/catch`: `StudentCertificates.tsx`, `StudentLiveClasses.tsx`, `StudentMessages.tsx`, `StudentWishlist.tsx`.

Unrouted API-backed files lacking error states: `CourseBuilder.tsx`, `CourseManager.tsx`, `InstructorDashboard.tsx`, `LiveClassScheduler.tsx`, `CertificatesView.tsx`, `QuizView.tsx`, `StudentPayments.tsx`, `StudentSubscriptions.tsx`.

**Recommendation:** Adopt the `role="alert"` + Retry banner pattern already used in `StaffReports.tsx` and `StudentDashboard.tsx`, starting with `StaffDashboard.tsx`, `StaffMyCourses.tsx`, `MyCourses.tsx`, `MyProgress.tsx`, and `StudentLearningPlayer.tsx`.

---

## P2 — Medium Priority

### 3. Modal Accessibility (`fixed inset-0`) — Fixed `role="dialog" aria-modal="true"`

Out of **21** `fixed inset-0` overlays:
- **1** is a mobile sidebar backdrop (`StudentLearningPlayer.tsx:1033`, already `aria-hidden="true"`).
- **3** already had `role="dialog" aria-modal="true"` (`StaffQuizManagement.tsx:551, 637, 1008`).
- **17** were missing `role="dialog" aria-modal="true"` — **all 17 updated in this change**:
  - **Staff (9):** `StaffAssignments.tsx` (1), `StaffLiveClasses.tsx` (2), `StaffMyCourses.tsx` (4), `StaffCommunity.tsx` (1), `StaffStudents.tsx` (1).
  - **Student (8):** `StudentProfile.tsx` (1), `StudentLearningPlayer.tsx` (1), `StudentCertificates.tsx` (1), `StudentLiveClasses.tsx` (1), `StudentCommunity.tsx` (1), `StudentAssignments.tsx` (1), `StudentSettings.tsx` (2).

**Status:** Modal focus trapping (`useFocusTrap`), `Escape`-key dismissal (`useEscapeKey`), `tabIndex={-1}`, `aria-labelledby`, and backdrop click dismissal are applied in `StaffStudents.tsx` and `StudentCommunity.tsx` in this PR, with the remaining inline modals across Staff and Student pages being resolved in this PR batch.

### 4. Primary Accent Consistency vs `teal-700`

`lms_frontend/src/index.css` defines `--color-lms-brand: #0f766e` (`teal-700`) and `--color-lms-brand-strong: #115e59` (`teal-800`), but Staff and Student screens heavily diverge:

- **Staff color utility counts:** `emerald=825`, `amber=137`, `indigo=111`, `rose=77`, `purple=73`, `teal=49`, `blue=3`, `green=3`.
- **Student color utility counts:** `emerald=878`, `amber=204`, `rose=127`, `teal=46`, `indigo=22`, `sky=14`, `blue=9`, `violet=9`, `orange=6`, `purple=4`, `yellow=2`.

Notable off-brand files:
- **`purple-*` primary accent:** `StaffAssignments.tsx` (`purple=54`), `StaffDashboard.tsx` (`purple=13`).
- **`indigo-*` primary accent:** `StaffCourseEdit.tsx` (`indigo=39`), `CourseBuilder.tsx` (`indigo=19`), `StaffReviews.tsx` (`indigo=13`), `InstructorDashboard.tsx` (`indigo=11`), `CourseManager.tsx` (`indigo=9`), `LiveClassScheduler.tsx` (`indigo=9`), `StudentLiveClasses.tsx` (`indigo=8`), `StaffAttendance.tsx` (`indigo=3`).
- **`emerald-*` vs `teal-700`:** 1,703 `emerald-*` utilities vs 95 `teal-*` utilities across both portals.

**Recommendation:** Decide whether `emerald-*` or `teal-700` is the canonical brand palette and standardize primary CTAs, active tabs, and focus rings; remove `indigo-*` / `purple-*` primary button themes on `StaffAssignments.tsx`, `StaffCourseEdit.tsx`, and `StaffReviews.tsx`.

### 5. Headers & Hero Sizing

- **No layout duplication:** `DashboardLayout.tsx` renders `Navbar` + `Sidebar` + `<Outlet />` with no duplicate `<h1>`.
- **Multiple `<h1>` tags in source (3 files, mutually exclusive render branches):** `CourseBuilder.tsx` (L176, L216), `StaffCourseCreate.tsx` (L331, L400), `StudentQuiz.tsx` (L111, L224).
- **Oversized hero titles (`text-3xl sm:text-4xl` / `lg:text-4xl`):**
  - Staff (6): `StaffCommunity.tsx:131`, `StaffDashboard.tsx:334`, `StaffLiveClasses.tsx:278`, `StaffMyCourses.tsx:371`, `StaffQuizManagement.tsx:336`, `StaffReports.tsx:138`.
  - Student (1): `StudentCourseDetail.tsx:392`.
- **Typography inconsistency:** Mix of `font-black` vs `font-bold` and `text-xl sm:text-3xl` vs `text-2xl sm:text-3xl` across peer views.

**Recommendation:** Normalize workspace page titles to `text-2xl sm:text-3xl font-bold tracking-tight` (matching `StudentDashboard.tsx`, `MyCourses.tsx`, `MyProgress.tsx`, `StudentCourseRequests.tsx`).

### 6. Static / Misleading KPI Copy & Local Fallbacks

No full mock-data arrays were found in routed pages, but several static strings or fallbacks warrant cleanup:
- `StaffQuizManagement.tsx:416` — KPI card displays hardcoded `"Live"` regardless of quiz status.
- `StaffReviews.tsx:71` — Subtitle displays hardcoded `"Exemplary satisfaction"` even when 5-star percentage is `0%`.
- `StudentPayments.tsx:51,57-58` (unrouted) — Static `"Secure 256-bit SSL"` / `"Verified Gateway"`, `"100% Protected"`, `"30-day refund window on all programs"`.
- `StaffQuizManagement.tsx:119` — Commented local-state fallback after quiz create/update failure.
- `StudentQuiz.tsx:78` & `QuizView.tsx:66` — Local scoring fallback active when backend submission fails.

---

## P3 — Low Priority / Hygiene

### 7. Distracting Animations (`animate-bounce` / `animate-ping`) — Fixed (7/7)

- **Staff (4 `animate-ping`):**
  - Removed from decorative badge dots: `StaffDashboard.tsx:331`, `StaffMyCourses.tsx:368`, `StaffCourseCreate.tsx:396`.
  - Replaced with `animate-pulse` on live session indicator: `StaffLiveClasses.tsx:615`.
- **Student (2 `animate-bounce`, 1 `animate-ping`):**
  - Replaced `animate-bounce` with `.lms-slide-in` on floating toasts: `StudentLearningPlayer.tsx:1187`, `StudentSettings.tsx:593`.
  - Replaced `animate-ping` with `animate-pulse` on live session indicator: `StudentLiveClasses.tsx:292`.

### 8. No-Op `animate-in` / `fade-in` / `zoom-in-95` Classes — Fixed (21/21)

Replaced with `.lms-fade-in` and `.lms-scale-in` from `lms_frontend/src/index.css`:
- **Staff (15 lines, 5 files):** `StaffAssignments.tsx` (1), `StaffDashboard.tsx` (1), `StaffQuizManagement.tsx` (3), `StaffMyCourses.tsx` (9), `StaffCourseCreate.tsx` (1).
- **Student (6 lines, 5 files):** `StudentProfile.tsx` (1), `StudentCertificates.tsx` (2), `StudentCommunity.tsx` (1), `StudentAssignments.tsx` (1), `MyProgress.tsx` (1).

### 9. Unrouted / Legacy Files (10 files)

Not referenced in `lms_frontend/src/App.tsx`:
- **Staff (5):** `AssignmentGrading.tsx` (8 lines), `CourseBuilder.tsx`, `CourseManager.tsx`, `InstructorDashboard.tsx`, `LiveClassScheduler.tsx`.
- **Student (5):** `CertificatesView.tsx`, `CoursePlayer.tsx` (1 line), `QuizView.tsx`, `StudentPayments.tsx` (unused barrel re-export removed from `index.ts`), `StudentSubscriptions.tsx` (unused barrel re-export removed from `index.ts`).

**Status:** Unused barrel re-exports were verified absent from all other imports in `lms_frontend/src/` and removed from `lms_frontend/src/pages/student/index.ts` (`staff/index.ts` already omitted all 5 unrouted staff components). Short comments were added to both barrel files noting these 10 files remain on disk pending cleanup or backend routes (note `StudentPayments` and `StudentSubscriptions` depend on unmounted backend commerce routes documented in `docs/LMS_CODEBASE_AUDIT.md`).

---

## Fixes Applied in This Change

### Prior change in this series
1. Added `role="dialog" aria-modal="true"` to all **17** inline `fixed inset-0` modals missing dialog semantics.
2. Replaced all **21** no-op `animate-in` / `fade-in` / `zoom-in-95` class usages with `.lms-fade-in` / `.lms-scale-in`.
3. Removed/replaced all **7** `animate-bounce` / `animate-ping` usages (removed on static badge dots, `animate-pulse` on live indicators, `.lms-slide-in` on toasts).
4. Kept all component logic, state management, and API calls unchanged.

### Current PR batch (`feature/eight-app-backend-restructure`)
1. Applied `useFocusTrap`, `useEscapeKey`, `tabIndex={-1}`, `aria-labelledby`, and backdrop click dismissal to the inline modals in `StaffStudents.tsx` and `StudentCommunity.tsx`.
2. Removed unused `StudentPayments` and `StudentSubscriptions` re-exports from `lms_frontend/src/pages/student/index.ts` and documented the 10 unrouted legacy files in both `staff/index.ts` and `student/index.ts` (all remain on disk pending cleanup/backend routes).
3. Sibling PRs in this batch are resolving the remaining routed `alert()` calls, missing `role="alert"` error banners, off-brand `purple-*` / `indigo-*` primary accents, oversized hero titles, static KPI strings, fake local quiz scoring fallback, and remaining inline modal focus traps.
