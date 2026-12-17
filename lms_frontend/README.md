# Zenler LMS Frontend (React + TypeScript + Tailwind CSS)

An enterprise-grade frontend application for the Zenler-like Learning Management System, designed to connect directly with the Django REST Framework backend (`/api/v1/`).

## 🚀 Key Highlights & Panels

### 1. Student / Learner Panel
- **Curated Course Catalog**: Browse by category, difficulty level, and keywords.
- **Detailed Course Landing Pages**: Syllabus accordion, instructor bio, ratings, and instant enrollment.
- **Classroom Player**: Responsive video player, lesson drawer, downloadable resources, notes, student Q&A, and mark-as-complete workflow.
- **Interactive Quizzes**: Timed assessments with single/multiple-choice questions, instant score calculation, and detailed explanations.
- **Verifiable Certificates**: Formatted achievement certificates with certificate ID, verification links, and PDF print preview.
- **Live Webinars**: Upcoming workshops with Zoom/Google Meet calendar links and one-click registration.

### 2. Staff / Instructor Panel
- **Instructor Dashboard**: Revenue analytics, student enrollment counts, course ratings, and performance KPIs.
- **Course Portfolio & Manager**: Publish, unpublish, edit, or delete courses.
- **Curriculum Architect & Builder**: Multi-step course builder to add modules, lessons (Video, Text, PDF, Quiz), and price tiers.
- **Live Class Scheduler**: Schedule coaching calls and webinars with custom meeting links.
- **Assignment Gradebook**: Review student capstone submissions, record numerical scores, and publish feedback.

### 3. Super Admin Console
- **Platform Telemetry**: Gross volume, monthly recurring revenue, completion rates, and service health across all 29 apps.
- **User Directory**: Search and filter learners, instructors, and staff; toggle active/suspended account status.
- **Course Approvals Queue**: Quality assurance moderation workflow to review and approve instructor programs.
- **Financials & Coupons**: Track orders, payment methods, and generate promotional discount codes.
- **System Architecture & Settings**: Configure global platform settings and inspect database telemetry.

---

## 🛠️ Tech Stack
- **Framework**: React 19 + TypeScript
- **Bundler**: Vite 8 + `@tailwindcss/vite`
- **Styling**: Tailwind CSS v4
- **Routing**: React Router v7 (`react-router-dom`)
- **Icons**: Lucide React
- **API Client**: Axios with JWT interceptor & demo mode fallback

---

## 🏃 Quick Start

### 1. Install Dependencies
```bash
cd lms_frontend
npm install
```

### 2. Start Development Server
```bash
npm run dev
```
The app will be available at: `http://localhost:5173`

### 3. Build for Production
```bash
npm run build
```

---

## 🔑 Demo Accounts (1-Click Login)
You can switch roles instantly in the top navigation dropdown or use the prefilled accounts on the `/login` screen:
- **Student**: `student@zenler.io` / `password123`
- **Instructor**: `instructor@zenler.io` / `password123`
- **Super Admin**: `admin@zenler.io` / `password123`
