# LMS database schema

The centralized Django model layer is located in `admin/models/`. Admin, Staff and Student API modules use these shared models; the role-based modules do not create duplicate copies of user or learning records.

## Tables introduced

- Identity and registration: `users`, `signup_requests`
- Courses and media: `course_categories`, `courses`, `course_staff`, `course_sections`, `video_assets`, `lessons`
- Learning: `course_enrollments`, `student_course_progress`, `lesson_progress`
- Assessment and games: `quizzes`, `quiz_questions`, `quiz_options`, `quiz_attempts`, `quiz_answers`, `games`, `game_sessions`
- Live learning: `live_sessions`, `live_session_registrations`, `live_session_attendance`
- Referrals: `referral_codes`, `referrals`, `referral_rewards`, `reward_transactions`
- Assignments and certificates: `assignments`, `assignment_submissions`, `assignment_grades`, `certificate_templates`, `certificates`
- Requests and support: `request_types`, `requests`, `request_status_history`, `student_queries`, `query_replies`
- Email: `email_templates`, `email_logs`

## Important design rules

- Django's `is_superuser` remains the source of truth for Superuser privileges. It is not an ordinary role choice.
- `User.role` is the current primary application role (Admin, Staff or Student). API authorization must still be enforced server-side.
- Video files are stored in local/object storage; PostgreSQL stores storage metadata and references, not video binary data.
- Signup requests are separate from users because a registration form may be submitted before an account exists.
- General requests and student support queries are separate workflows.
- Enrollment, progress, attempts, submissions and reward transactions are separate records to preserve history and reporting.

## Create and apply migrations

Run from `lms_backend/` after installing `requirements.txt` and configuring PostgreSQL in `.env`:

```bash
python manage.py check
python manage.py makemigrations lms_admin
python manage.py migrate
```

This commit defines the Django schema. It does not connect to or mutate a live PostgreSQL database. Apply migrations against the intended database after reviewing the generated migration.
