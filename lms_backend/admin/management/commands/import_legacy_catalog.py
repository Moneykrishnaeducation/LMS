"""Copy accounts and course content from the legacy PostgreSQL database.

The destination must be a freshly migrated database. Other legacy records remain
in the source database and its backup for separate migration.
"""

import json
from copy import deepcopy
from urllib.parse import urlsplit

from django.core.management.base import BaseCommand, CommandError
from django.db import connections, transaction

from admin.models import Course, CourseCategory, CourseSection, Lesson, User, VideoAsset


def fetch_rows(cursor, query):
    cursor.execute(query)
    names = [column[0] for column in cursor.description]
    return [dict(zip(names, row)) for row in cursor.fetchall()]


def media_url(value):
    value = value or ""
    return value if value.startswith("/media/") or urlsplit(value).scheme in {"http", "https"} else ""


class Command(BaseCommand):
    help = "Import legacy accounts and course content into an empty migrated database."

    def add_arguments(self, parser):
        parser.add_argument("--source-db", required=True, help="Legacy database name on the same PostgreSQL server")

    def handle(self, *args, **options):
        source_name = options["source_db"]
        default = connections["default"].settings_dict
        if source_name == default["NAME"]:
            raise CommandError("Source and destination databases must differ.")
        alias = "legacy_import"
        connections.databases[alias] = deepcopy(default)
        connections.databases[alias]["NAME"] = source_name

        try:
            with transaction.atomic(using=alias), connections[alias].cursor() as cursor:
                cursor.execute("SET TRANSACTION READ ONLY")
                cursor.execute("SELECT count(*) FROM user_two_factor_settings WHERE is_enabled")
                if cursor.fetchone()[0]:
                    raise CommandError("Legacy two-factor authentication is enabled. Migrate it before importing accounts.")
                cursor.execute("SELECT count(*) FROM enrollments")
                if cursor.fetchone()[0]:
                    raise CommandError("Legacy enrollments require a separate import before switching databases.")
                users = fetch_rows(cursor, "SELECT id, username, email, password, first_name, last_name, is_active, is_staff, is_superuser, last_login, created_at, phone, profile_image FROM users ORDER BY id")
                categories = fetch_rows(cursor, "SELECT id, name, slug, description, image, is_active FROM course_categories ORDER BY id")
                courses = fetch_rows(cursor, "SELECT id, title, slug, subtitle, description, thumbnail, status, approval_status, access_type, price, duration_minutes, instructor_id, category_id, sections, published_at FROM courses ORDER BY id")

                with transaction.atomic():
                    if User.objects.exists() or CourseCategory.objects.exists() or Course.objects.exists():
                        raise CommandError("Destination must have no users, categories, or courses.")
                    user_map = {}
                    for row in users:
                        role = User.Role.ADMIN if row["is_superuser"] else User.Role.STAFF if row["is_staff"] else User.Role.STUDENT
                        user = User.objects.create(
                            username=row["username"], email=row["email"], password=row["password"],
                            first_name=row["first_name"], last_name=row["last_name"], role=role,
                            is_active=row["is_active"], is_staff=row["is_staff"], is_superuser=row["is_superuser"],
                            last_login=row["last_login"], date_joined=row["created_at"],
                            phone_number=row["phone"] or "", avatar_url=media_url(row["profile_image"]),
                        )
                        user_map[row["id"]] = user
                    category_map = {}
                    for row in categories:
                        category_map[row["id"]] = CourseCategory.objects.create(
                            name=row["name"], slug=row["slug"], description=row["description"] or "",
                            image_url=media_url(row["image"]), is_active=row["is_active"],
                        )
                    section_count = lesson_count = 0
                    for row in courses:
                        if row["instructor_id"] not in user_map or row["category_id"] not in category_map:
                            raise CommandError("A course references a missing instructor or category.")
                        creator = user_map[row["instructor_id"]]
                        published = row["status"] == "published" and row["approval_status"] == "approved"
                        course = Course.objects.create(
                            title=row["title"], slug=row["slug"], category=category_map[row["category_id"]],
                            short_description=row["subtitle"] or "", description=row["description"] or "",
                            thumbnail_url=media_url(row["thumbnail"]),
                            status=Course.Status.PUBLISHED if published else Course.Status.DRAFT,
                            access_type=row["access_type"] if row["access_type"] in Course.AccessType.values else Course.AccessType.INVITE,
                            price=row["price"] or 0, estimated_duration_minutes=max(0, row["duration_minutes"] or 0),
                            created_by=creator, published_at=row["published_at"] if published else None,
                        )
                        sections = json.loads(row["sections"]) if isinstance(row["sections"], str) else row["sections"]
                        if not isinstance(sections, list):
                            raise CommandError("Course sections must be a JSON list.")
                        for position, section in enumerate(sections):
                            new_section = CourseSection.objects.create(
                                course=course, title=section["title"], description=section.get("description") or "",
                                position=position, is_published=bool(section.get("is_published")),
                            )
                            section_count += 1
                            for lesson_position, lesson in enumerate(section.get("lessons") or []):
                                video = None
                                video_url = media_url(lesson.get("video_url"))
                                if video_url:
                                    video = VideoAsset.objects.create(uploaded_by=creator, title=lesson["title"], source_url=video_url, storage_provider=VideoAsset.StorageProvider.OTHER)
                                content = lesson.get("content")
                                description = lesson.get("description") or ""
                                if isinstance(content, str) and content.strip() and not media_url(content):
                                    description = "\n\n".join(part for part in (description, content) if part)
                                Lesson.objects.create(
                                    section=new_section, title=lesson["title"], description=description, video=video,
                                    content_url=media_url(lesson.get("attachment_url")) or (media_url(content) if isinstance(content, str) else ""),
                                    duration_seconds=max(0, int(lesson.get("duration_seconds") or 0)), position=lesson_position,
                                    is_preview=bool(lesson.get("is_preview")), is_published=bool(lesson.get("is_published")),
                                )
                                lesson_count += 1
        finally:
            connections[alias].close()
        self.stdout.write(self.style.SUCCESS(
            f"Imported {len(users)} accounts, {len(categories)} categories, {len(courses)} courses, {section_count} sections and {lesson_count} lessons."
        ))
        self.stdout.write("Unapproved courses were imported as drafts. Other legacy records remain in the source database.")
