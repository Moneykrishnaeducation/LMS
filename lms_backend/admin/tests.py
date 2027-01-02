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

    def test_upload_rejects_renamed_or_encrypted_video_and_accepts_valid_mp4(self):
        self.client.force_authenticate(user=self.admin)
        fake_exe_mp4 = SimpleUploadedFile("fake.mp4", b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00", content_type="video/mp4")
        res_exe = self.client.post("/api/admin/upload/", {"file": fake_exe_mp4}, format="multipart")
        self.assertEqual(res_exe.status_code, status.HTTP_400_BAD_REQUEST)

        encrypted_mp4 = SimpleUploadedFile("secret.mp4", b"Salted__\x01\x02\x03\x04\x05\x06\x07\x08", content_type="video/mp4")
        res_enc = self.client.post("/api/admin/upload/", {"file": encrypted_mp4}, format="multipart")
        self.assertEqual(res_enc.status_code, status.HTTP_400_BAD_REQUEST)

        valid_mp4 = SimpleUploadedFile("clip.mp4", b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom", content_type="video/mp4")
        res_ok = self.client.post("/api/admin/upload/", {"file": valid_mp4}, format="multipart")
        self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)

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

    def test_partial_curriculum_update_preserves_omitted_sections_and_blocks_cross_course_id(self):
        self.client.force_authenticate(user=self.admin)
        c1 = self.client.post(
            "/api/admin/courses/",
            {
                "title": "Course One",
                "category": self.category.id,
                "sections": [
                    {"title": "Keep Me", "lessons": [{"title": "L1"}]},
                    {"title": "Update Me", "lessons": [{"title": "L2"}]},
                ],
            },
            format="json",
        ).data
        keep_id = c1["sections"][0]["id"]
        upd_id = c1["sections"][1]["id"]

        patch_res = self.client.patch(
            f"/api/admin/courses/{c1['id']}/",
            {"sections": [{"id": upd_id, "title": "Updated"}]},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        sec_ids = [s["id"] for s in patch_res.data["sections"]]
        self.assertIn(keep_id, sec_ids)
        self.assertIn(upd_id, sec_ids)

        c2 = self.client.post(
            "/api/admin/courses/",
            {"title": "Course Two", "category": self.category.id},
            format="json",
        ).data
        bad_patch = self.client.patch(
            f"/api/admin/courses/{c2['id']}/",
            {"sections": [{"id": keep_id, "title": "Hijack"}]},
            format="json",
        )
        self.assertEqual(bad_patch.status_code, status.HTTP_400_BAD_REQUEST)

    def test_user_created_by_is_immutable(self):
        self.client.force_authenticate(user=self.superuser)
        res = self.client.patch(
            f"/api/admin/users/{self.student1.id}/",
            {"created_by": self.staff.id},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.student1.refresh_from_db()
        self.assertIsNone(self.student1.created_by_id)

    def test_student_cannot_modify_review_moderation_fields(self):
        review = CourseReview.objects.create(
            course=self.course,
            student=self.student1,
            rating=4,
            comment="Initial",
            is_approved=False,
        )
        self.client.force_authenticate(user=self.student1)
        res = self.client.patch(
            f"/api/student/reviews/{review.id}/",
            {"comment": "Edited", "is_approved": True, "response": "Fake staff reply"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        review.refresh_from_db()
        self.assertEqual(review.comment, "Edited")
        self.assertFalse(review.is_approved)
        self.assertEqual(review.response, "")

    def test_community_upvote_is_idempotent_per_user(self):
        from admin.models import CommunityPost
        post = CommunityPost.objects.create(author=self.student1, title="Help", content="Question")
        self.client.force_authenticate(user=self.student2)
        r1 = self.client.post(f"/api/student/community/{post.id}/upvote/")
        r2 = self.client.post(f"/api/student/community/{post.id}/upvote/")
        self.assertEqual(r1.status_code, status.HTTP_200_OK)
        self.assertEqual(r2.status_code, status.HTTP_200_OK)
        post.refresh_from_db()
        self.assertEqual(post.upvotes, 1)

    def test_staff_reviews_scoped_to_assigned_courses(self):
        other_course = Course.objects.create(
            title="Other Course",
            slug="other-course",
            category=self.category,
            status=Course.Status.PUBLISHED,
            created_by=self.admin,
        )
        CourseReview.objects.create(course=other_course, student=self.student1, rating=5, comment="Hidden")
        self.client.force_authenticate(user=self.staff)
        res = self.client.get("/api/staff/reviews/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        items = res.data.get("results", res.data) if isinstance(res.data, dict) else res.data
        self.assertEqual(len(items), 0)

    def test_admin_section_and_lesson_patch_and_sort_order_alias(self):
        from admin.models import CourseSection, Lesson

        sec1 = CourseSection.objects.create(course=self.course, title="Section 1", position=0, is_published=True)
        sec2 = CourseSection.objects.create(course=self.course, title="Section 2", position=1, is_published=True)
        les1 = Lesson.objects.create(section=sec1, title="Lesson 1", position=0, is_published=True)
        les2 = Lesson.objects.create(section=sec1, title="Lesson 2", position=1, is_published=True)

        self.client.force_authenticate(user=self.admin)

        patch_sec = self.client.patch(f"/api/admin/sections/{sec2.id}/", {"position": 5}, format="json")
        self.assertEqual(patch_sec.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_sec.data["position"], 5)
        self.assertEqual(patch_sec.data["sort_order"], 5)

        patch_sec_alias = self.client.patch(f"/api/admin/sections/{sec2.id}/", {"sort_order": 6}, format="json")
        self.assertEqual(patch_sec_alias.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_sec_alias.data["position"], 6)
        self.assertEqual(patch_sec_alias.data["sort_order"], 6)

        dup_sec = self.client.patch(f"/api/admin/sections/{sec2.id}/", {"position": sec1.position}, format="json")
        self.assertEqual(dup_sec.status_code, status.HTTP_400_BAD_REQUEST)

        patch_les = self.client.patch(f"/api/admin/lessons/{les2.id}/", {"position": 5}, format="json")
        self.assertEqual(patch_les.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_les.data["position"], 5)
        self.assertEqual(patch_les.data["sort_order"], 5)

        patch_les_alias = self.client.patch(f"/api/admin/lessons/{les2.id}/", {"sort_order": 6}, format="json")
        self.assertEqual(patch_les_alias.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_les_alias.data["position"], 6)
        self.assertEqual(patch_les_alias.data["sort_order"], 6)

        dup_les = self.client.patch(f"/api/admin/lessons/{les2.id}/", {"position": les1.position}, format="json")
        self.assertEqual(dup_les.status_code, status.HTTP_400_BAD_REQUEST)

    def test_quiz_upload_questions_parses_sample_templates_and_formats(self):
        from admin.models import Quiz
        from admin.views.quiz_questions import build_sample_template_response, parse_quiz_document

        quiz = Quiz.objects.create(course=self.course, title="Upload Quiz", created_by=self.admin)
        self.client.force_authenticate(user=self.admin)

        txt_tpl = build_sample_template_response("txt")
        txt_file = SimpleUploadedFile(
            "quiz_questions_template.txt",
            txt_tpl.content,
            content_type="text/plain",
        )
        res_txt = self.client.post(
            f"/api/admin/quizzes/{quiz.id}/upload-questions/",
            {"file": txt_file, "replace_existing": "true"},
            format="multipart",
        )
        self.assertEqual(res_txt.status_code, status.HTTP_200_OK, res_txt.data)
        self.assertTrue(res_txt.data["success"])
        self.assertEqual(res_txt.data["count"], 2)
        q1, q2 = res_txt.data["quiz"]["questions"]
        self.assertEqual(q1["question_text"], "What is the primary purpose of Retrieval Augmented Generation (RAG)?")
        self.assertEqual(q1["marks"], 2.0)
        self.assertEqual(q1["explanation"], "RAG supplements prompts with domain knowledge.")
        self.assertEqual([o["is_correct"] for o in q1["options"]], [False, True, False, False])
        self.assertEqual(q2["marks"], 1.0)
        self.assertEqual([o["is_correct"] for o in q2["options"]], [False, True, False, False])

        docx_tpl = build_sample_template_response("docx")
        docx_file = SimpleUploadedFile(
            "quiz_questions_template.docx",
            docx_tpl.content,
            content_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
        res_docx = self.client.post(
            f"/api/admin/quizzes/{quiz.id}/upload-questions/",
            {"file": docx_file, "replace_existing": "true"},
            format="multipart",
        )
        self.assertEqual(res_docx.status_code, status.HTTP_200_OK, res_docx.data)
        self.assertEqual(res_docx.data["count"], 2)

        tricky_text = (
            "Q1: What is\t1.5\u00a0times 2?\n"
            "1.5 is not a new question\n"
            "(a) Two\n"
            "(b) Three\n"
            "(c) 3.0\n"
            "Answer: B, C\n"
            "Marks: 3\n"
        ).encode("utf-8")
        tricky_file = SimpleUploadedFile("tricky.txt", tricky_text, content_type="text/plain")
        parsed = parse_quiz_document(tricky_file)
        self.assertEqual(len(parsed), 1)
        self.assertEqual(parsed[0]["question_type"], "multiple_select")
        self.assertEqual(parsed[0]["question_text"], "What is 1.5 times 2? 1.5 is not a new question")
        self.assertEqual(parsed[0]["marks"], 3.0)
        self.assertEqual([o["is_correct"] for o in parsed[0]["options"]], [False, True, True])
