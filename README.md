# Enterprise Zenler-like Learning Management System (LMS)

A complete, full-stack educational SaaS platform featuring **Django REST Framework** backend with 29 core modular apps and a modern **React 19 + TypeScript + Tailwind CSS** frontend.

---

## 🏗️ Architecture

```
LMS/
├── lms_backend/          # Django 5.x REST API + SimpleJWT + PostgreSQL (29 Apps)
│   ├── apps/             # accounts, courses, lessons, quizzes, enrollments, etc.
│   ├── config/           # settings, urls, wsgi, asgi
│   └── manage.py
├── lms_frontend/         # React 19 + TypeScript + Vite + Tailwind CSS
│   ├── src/
│   │   ├── components/   # Layouts, CourseCard, CurriculumAccordion
│   │   ├── context/      # AuthContext with JWT & instant role switcher
│   │   ├── pages/        # Public, Student, Instructor, and Admin views
│   │   ├── services/     # Axios API client & demo fallback data
│   │   └── types/        # TypeScript interfaces matching Django models
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

---

## ⚡ Quick Start

### 1. Run the Frontend (React + TypeScript)
```bash
cd lms_frontend
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 2. Run the Backend (Django REST Framework)
```bash
cd lms_backend
python -m venv venv
venv\Scripts\activate       # On Windows
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```
Backend API Root: [http://localhost:8000/api/v1/](http://localhost:8000/api/v1/)

### 3. Run the Local Mail Server (Individual Terminal)
```bash
cd lms_backend
python mail_server.py
# Or using Django management command:
python manage.py runmailserver
```
Or from the project root on Windows, run `start_mail_server.bat` to open it in a dedicated terminal window.
- **SMTP Server**: `127.0.0.1:1025` (receives account creation credentials & password reset OTP emails)
- **Web Inbox Viewer**: [http://127.0.0.1:8025](http://127.0.0.1:8025)
