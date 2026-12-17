# LMS backend – eight-app restructure

This package reorganizes the LMS backend into exactly eight Django app packages:

- `accounts`
- `authentication`
- `roles_permissions`
- `organizations`
- `admin`
- `staff`
- `instructors`
- `students`

Each app contains one consolidated `models.py`, a `serializers/` package with feature-specific serializer files, a `views/` package with feature-specific view files and URL modules, one app-level `urls.py`, and a `migrations/` package.

## Important implementation notes

- Existing feature models were consolidated into their owning role app's `models.py`.
- Existing feature serializers and views were moved into named files under `serializers/` and `views/`.
- Feature URL configurations are retained as `views/<feature>_urls.py`; the app-level `urls.py` aggregates their URL patterns. `config/urls.py` includes the feature URL modules at their existing API prefixes.
- The app folder is named `admin`, but its Django app label is `lms_admin` to avoid colliding with Django's built-in `django.contrib.admin` app label.
- The old per-feature migration files were removed and empty migration packages retained. This is intended only for the fresh-database setup discussed for this project. Generate new initial migrations before migrating the fresh database.
- The archive deliberately excludes `.env`, media uploads, bytecode caches, and virtual environments. Keep the existing local `.env` and media files.

## Apply to the repository

1. Switch to `feature/eight-app-backend-restructure` and make sure any local work you need is backed up.
2. From the repository root, rename the existing `lms_backend/apps` folder so old feature app folders do not remain beside the new eight apps. For example:

   ```powershell
   Rename-Item .\lms_backend\apps .\lms_backend\apps_backup_20261217
   ```

3. Extract this archive into the repository root. It contains the replacement `lms_backend/` tree. Preserve your existing `.env` file; it is not included in this archive.
4. Open PowerShell in `lms_backend` and run:

   ```powershell
   python manage.py check
   python manage.py makemigrations accounts authentication roles_permissions organizations lms_admin staff instructors students
   python manage.py migrate
   python manage.py test
   ```

Run the migration commands only against the fresh database. Do not use this migration reset against a database whose data must be retained.

## Validation performed while preparing this package

- Exactly eight direct app directories were verified.
- Every app has `models.py`, `serializers/`, `views/`, `urls.py`, and `migrations/`.
- Python syntax compilation passed for all 250 Python files.
- Static absolute and relative import-target checks passed, and no old feature-app package imports remained.
- Django's runtime `check`, migration generation, and test suite were not run in the preparation environment because Django is not installed there. Run the commands above in the project's configured virtual environment before committing or pushing.
