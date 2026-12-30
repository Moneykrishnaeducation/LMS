import hmac
import hashlib
import json

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from admin.models import (
    AuditLog,
    Certificate,
    Course,
    CourseCategory,
    CourseReview,
    User,
)
from admin.views.governance_engagement import issue_certificate_for_completed_course


class AdminWorkflowAuditTests(APITestCase):
    def setUp(self):
        self.superuser = User.objects.create_user(
            username="superadmin",
            email="super@example.com",
            password="StrongPassword123!",
            role=User.Role.ADMIN,
            is_staff=True,
            is_superuser=True,
        )
        self.admin = User.objects.create_user(
            username="adminuser",
            email="admin@example.com",
            password="StrongPassword123!",
            role=User.Role.ADMIN,
            is_staff=True,
            is_superuser=False,
        )
        self.staff = User.objects.create_user(
            username="staffuser",
            email="staff@example.com",
            password="StrongPassword123!",
            role=User.Role.STAFF,
            is_staff=True,
            is_superuser=False,
        )
        self.student1 = User.objects.create_user(
            username="student1",
            email="student1@example.com",
            password="StrongPassword123!",
            role=User.Role.STUDENT,
        )
        self.student2 = User.objects.create_user(
            username="student2",
            email="student2@example.com",
            password="StrongPassword123!",
            role=User.Role.STUDENT,
        )
        self.category = CourseCategory.objects.create(name="Tech", slug="tech", is_active=True)
        self.course = Course.objects.create(
            title="Audit Course",
            slug="audit-course",
            category=self.category,
            status=Course.Status.PUBLISHED,
            created_by=self.admin,
        )

    def test_admin_endpoints_reject_student_and_staff(self):
        admin_routes = [
            "/api/admin/users/",
            "/api/admin/categories/",
            "/api/admin/courses/",
            "/api/admin/enrollments/",
            "/api/admin/quizzes/",
            "/api/admin/assignments/",
            "/api/admin/live-sessions/",
            "/api/admin/certificates/",
            "/api/admin/audit-logs/",
            "/api/admin/email-templates/",
            "/api/admin/email-logs/",
            "/api/admin/reviews/",
            "/api/admin/community/",
        ]
        for user in (self.student1, self.staff):
            self.client.force_authenticate(user=user)
            for route in admin_routes:
                res = self.client.get(route)
                self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN, msg=f"{user.role} accessed {route}")

    def test_invalid_refresh_returns_401(self):
        self.client.cookies["lms_refresh"] = "invalid-token"
        res = self.client.post("/api/auth/refresh/")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_non_superuser_cannot_grant_superuser_or_self_delete(self):
        self.client.force_authenticate(user=self.admin)
        res = self.client.patch(
            f"/api/admin/users/{self.student1.id}/",
            {"is_superuser": True},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        res_del = self.client.delete(f"/api/admin/users/{self.admin.id}/")
        self.assertEqual(res_del.status_code, status.HTTP_403_FORBIDDEN)

    def test_upload_rejects_disallowed_extension(self):
        self.client.force_authenticate(user=self.admin)
        bad_file = SimpleUploadedFile("evil.html", b"<script>alert(1)</script>", content_type="text/html")
        res = self.client.post("/api/admin/upload/", {"file": bad_file}, format="multipart")
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(ZOOM_WEBHOOK_SECRET_TOKEN="zoom_secret_test")
    def test_zoom_webhook_signature_validation(self):
        body = json.dumps({"event": "meeting.started", "payload": {"object": {"id": "123"}}})
        res_bad = self.client.post(
            "/api/webhooks/zoom/",
            data=body,
            content_type="application/json",
            HTTP_X_ZM_REQUEST_TIMESTAMP="1700000000",
            HTTP_X_ZM_SIGNATURE="v0=bad",
        )
        self.assertEqual(res_bad.status_code, status.HTTP_401_UNAUTHORIZED)

        msg = b"v0:1700000000:" + body.encode("utf-8")
        good_sig = "v0=" + hmac.new(b"zoom_secret_test", msg, hashlib.sha256).hexdigest()
        res_ok = self.client.post(
            "/api/webhooks/zoom/",
            data=body,
            content_type="application/json",
            HTTP_X_ZM_REQUEST_TIMESTAMP="1700000000",
            HTTP_X_ZM_SIGNATURE=good_sig,
        )
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)

    def test_review_ownership_and_moderation(self):
        review = CourseReview.objects.create(
            course=self.course,
            student=self.student1,
            rating=5,
            comment="Great course",
            is_approved=True,
        )
        self.client.force_authenticate(user=self.student2)
        res = self.client.patch(
            f"/api/student/reviews/{review.id}/",
            {"comment": "Tampered"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        res_mod = self.client.post(f"/api/admin/reviews/{review.id}/reject/")
        self.assertEqual(res_mod.status_code, status.HTTP_200_OK)
        review.refresh_from_db()
        self.assertFalse(review.is_approved)

    def test_certificate_issuance_is_idempotent(self):
        c1 = issue_certificate_for_completed_course(self.student1, self.course)
        c2 = issue_certificate_for_completed_course(self.student1, self.course)
        self.assertEqual(c1.id, c2.id)
        self.assertEqual(Certificate.objects.filter(student=self.student1, course=self.course).count(), 1)

    def test_audit_middleware_redacts_secrets(self):
        self.client.force_authenticate(user=self.admin)
        self.client.post(
            "/api/admin/users/",
            {"email": "new@example.com", "password": "SuperSecretPassword!", "api_key": "secret123"},
            format="json",
        )
        log = AuditLog.objects.order_by("-id").first()
        self.assertIsNotNone(log)
        self.assertEqual(log.payload.get("password"), "***")
        self.assertEqual(log.payload.get("api_key"), "***")

    def test_course_crud_flow(self):
        self.client.force_authenticate(user=self.admin)
        create_res = self.client.post(
            "/api/admin/courses/",
            {"title": "New Course", "category": self.category.id, "status": "published"},
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        cid = create_res.data["id"]

        get_res = self.client.get(f"/api/admin/courses/{cid}/")
        self.assertEqual(get_res.status_code, status.HTTP_200_OK)

        patch_res = self.client.patch(
            f"/api/admin/courses/{cid}/",
            {"title": "Updated Course"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["title"], "Updated Course")

        del_res = self.client.delete(f"/api/admin/courses/{cid}/")
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)

    def test_user_role_invariants_and_transition_matrix(self):
        self.client.force_authenticate(user=self.admin)
        res_contradict = self.client.patch(
            f"/api/admin/users/{self.student1.id}/",
            {"role": "student", "is_staff": True},
            format="json",
        )
        self.assertEqual(res_contradict.status_code, status.HTTP_200_OK)
        self.student1.refresh_from_db()
        self.assertFalse(self.student1.is_staff)

        res_promote_admin = self.client.patch(
            f"/api/admin/users/{self.student1.id}/",
            {"role": "admin"},
            format="json",
        )
        self.assertEqual(res_promote_admin.status_code, status.HTTP_403_FORBIDDEN)

    def test_anonymous_and_inactive_rejected_across_admin_routes(self):
        routes = [
            "/api/admin/users/",
            "/api/admin/courses/",
            "/api/admin/enrollments/",
            "/api/admin/audit-logs/",
            "/api/admin/dashboard/",
        ]
        self.client.force_authenticate(user=None)
        for route in routes:
            self.assertEqual(self.client.get(route).status_code, status.HTTP_401_UNAUTHORIZED)

        inactive_admin = User.objects.create_user(
            username="inactive_admin",
            email="inactive@example.com",
            password="StrongPassword123!",
            role=User.Role.ADMIN,
            is_staff=True,
            is_active=False,
        )
        self.client.force_authenticate(user=inactive_admin)
        for route in routes:
            self.assertIn(
                self.client.get(route).status_code,
                (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
            )

    def test_course_curriculum_update_preserves_section_and_lesson_ids(self):
        self.client.force_authenticate(user=self.admin)
        create_res = self.client.post(
            "/api/admin/courses/",
            {
                "title": "Curriculum Course",
                "category": self.category.id,
                "sections": [{"title": "Sec 1", "lessons": [{"title": "Les 1", "content_url": "https://youtu.be/abc12345"}]}],
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        cid = create_res.data["id"]
        sec_id = create_res.data["sections"][0]["id"]
        les_id = create_res.data["sections"][0]["lessons"][0]["id"]

        patch_res = self.client.patch(
            f"/api/admin/courses/{cid}/",
            {
                "sections": [
                    {
                        "id": sec_id,
                        "title": "Sec 1 Renamed",
                        "lessons": [{"id": les_id, "title": "Les 1 Renamed", "content_url": "https://youtu.be/abc12345"}],
                    }
                ]
            },
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["sections"][0]["id"], sec_id)
        self.assertEqual(patch_res.data["sections"][0]["lessons"][0]["id"], les_id)

    def test_audit_csv_neutralizes_formula_injection(self):
        AuditLog.objects.create(
            user=self.admin,
            user_name="=CMD('calc')",
            user_email="admin@example.com",
            user_role="admin",
            action="VIEW",
            module="users",
            method="GET",
            path="/api/admin/users/",
            status_code=200,
        )
        self.client.force_authenticate(user=self.admin)
        res = self.client.get("/api/admin/audit-logs/export_csv/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn("'=CMD('calc')", res.content.decode("utf-8"))
