"""ViewSets and serializers for Audit Logs, Course Reviews, Community Posts, and Certificates."""

import csv
import uuid

from django.db.models import Avg, Count, Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from admin.models import (
    AuditLog,
    Certificate,
    CertificateTemplate,
    CommunityComment,
    CommunityPost,
    Course,
    CourseEnrollment,
    CourseReview,
    Lesson,
    LessonProgress,
    StudentCourseProgress,
)
from admin.permissions.roles import IsAdminOrStaff, IsAdminRole


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = "__all__"


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = (permissions.IsAuthenticated, IsAdminRole)
    serializer_class = AuditLogSerializer

    def get_queryset(self):
        qs = AuditLog.objects.select_related("user").order_by("-created_at", "-id")
        role = (self.request.query_params.get("role") or "").strip().lower()
        module = (self.request.query_params.get("module") or "").strip().lower()
        act = (self.request.query_params.get("action") or "").strip().upper()
        method = (self.request.query_params.get("method") or "").strip().upper()
        user_id = self.request.query_params.get("user")
        search = (self.request.query_params.get("search") or "").strip()
        if role and role != "all":
            qs = qs.filter(user_role__iexact=role)
        if module and module != "all":
            qs = qs.filter(module__iexact=module)
        if act and act != "all":
            qs = qs.filter(action__iexact=act)
        if method and method != "all":
            qs = qs.filter(method__iexact=method)
        if user_id:
            qs = qs.filter(user_id=user_id)
        if search:
            qs = qs.filter(
                Q(user_email__icontains=search)
                | Q(user_name__icontains=search)
                | Q(path__icontains=search)
                | Q(module__icontains=search)
                | Q(action__icontains=search)
                | Q(description__icontains=search)
            )
        return qs

    def list(self, request, *args, **kwargs):
        qs = self.get_queryset()
        if str(request.query_params.get("all", "")).lower() == "true":
            serializer = self.get_serializer(qs[:500], many=True)
            return Response(serializer.data)
        return super().list(request, *args, **kwargs)

    @action(detail=False, methods=["get"], url_path="stats")
    def stats(self, request):
        qs = self.get_queryset()
        today = timezone.now().date()
        return Response(
            {
                "total": qs.count(),
                "today": qs.filter(created_at__date=today).count(),
                "errors": qs.filter(status_code__gte=400).count(),
                "by_role": list(qs.values("user_role").annotate(count=Count("id")).order_by("-count")),
                "by_module": list(qs.values("module").annotate(count=Count("id")).order_by("-count")[:10]),
                "by_action": list(qs.values("action").annotate(count=Count("id")).order_by("-count")[:10]),
            }
        )

    @action(detail=False, methods=["get"], url_path="export_csv")
    def export_csv(self, request):
        def _csv_safe(val):
            s = "" if val is None else str(val)
            return "'" + s if s.startswith(("=", "+", "-", "@", "\t", "\r")) else s

        qs = self.get_queryset()[:1000]
        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = 'attachment; filename="api_audit_logs.csv"'
        writer = csv.writer(response)
        writer.writerow(["ID", "Timestamp", "User", "Email", "Role", "Method", "Path", "Action", "Module", "Status", "Duration (ms)", "IP"])
        for row in qs:
            writer.writerow([
                row.id,
                row.created_at.isoformat() if row.created_at else "",
                _csv_safe(row.user_name),
                _csv_safe(row.user_email),
                _csv_safe(row.user_role),
                _csv_safe(row.method),
                _csv_safe(row.path),
                _csv_safe(row.action),
                _csv_safe(row.module),
                row.status_code,
                row.duration_ms,
                _csv_safe(row.ip_address or ""),
            ])
        return response


class CourseReviewSerializer(serializers.ModelSerializer):
    course_title = serializers.SerializerMethodField()
    course_category = serializers.SerializerMethodField()
    student_name = serializers.SerializerMethodField()
    student_email = serializers.SerializerMethodField()
    student_avatar = serializers.SerializerMethodField()

    class Meta:
        model = CourseReview
        fields = "__all__"
        read_only_fields = ("id", "student", "responded_by", "created_at", "updated_at")
        extra_kwargs = {
            "review_title": {"required": True, "allow_blank": False},
        }

    def validate_review_title(self, value):
        cleaned = (value or "").strip()
        if not cleaned:
            raise serializers.ValidationError("Review title is required.")
        return cleaned

    def get_course_title(self, obj):
        return obj.course.title if obj.course else "Curriculum Course"

    def get_course_category(self, obj):
        return obj.course.category.name if (obj.course and obj.course.category) else "General"

    def get_student_name(self, obj):
        u = obj.student
        if not u:
            return "Verified Scholar"
        return (u.get_full_name() or "").strip() or u.username or u.email

    def get_student_email(self, obj):
        return obj.student.email if obj.student else ""

    def get_student_avatar(self, obj):
        return obj.student.avatar_url if obj.student else ""


class CourseReviewViewSet(viewsets.ModelViewSet):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = CourseReviewSerializer

    def get_permissions(self):
        path = getattr(self.request, "path", "") or ""
        if path.startswith("/api/admin/"):
            return [permissions.IsAuthenticated(), IsAdminRole()]
        if path.startswith("/api/staff/"):
            return [permissions.IsAuthenticated(), IsAdminOrStaff()]
        return super().get_permissions()

    def get_queryset(self):
        qs = CourseReview.objects.select_related("course__category", "student", "responded_by").order_by("-created_at", "-id")
        u = self.request.user
        path = getattr(self.request, "path", "") or ""
        is_admin = u.is_superuser or getattr(u, "role", "") == "admin"
        is_staff = getattr(u, "role", "") == "staff"
        if path.startswith("/api/staff/") and not is_admin:
            from admin.models import CourseEnrollment, CourseStaff
            assigned_ids = CourseStaff.objects.filter(staff=u).values_list("course_id", flat=True)
            enrolled_student_ids = CourseEnrollment.objects.filter(enrolled_by=u).values_list("student_id", flat=True)
            qs = qs.filter(
                Q(course_id__in=assigned_ids)
                | Q(course__created_by=u)
                | Q(student__created_by=u)
                | Q(student_id__in=enrolled_student_ids)
            ).distinct()
        elif not (is_admin or is_staff):
            qs = qs.filter(Q(is_approved=True) | Q(student=u))
        course_id = self.request.query_params.get("course")
        is_approved = self.request.query_params.get("is_approved")
        if course_id:
            qs = qs.filter(course_id=course_id)
        if is_approved is not None:
            qs = qs.filter(is_approved=str(is_approved).lower() in ("true", "1"))
        return qs

    def perform_create(self, serializer):
        serializer.save(student=self.request.user, is_approved=True, response="", responded_by=None)

    def _ensure_owner_or_mod(self, obj):
        u = self.request.user
        if u.is_superuser or getattr(u, "role", "") in ("admin", "staff"):
            return
        if obj.student_id != u.id:
            raise PermissionDenied("You can only modify your own review.")

    def perform_update(self, serializer):
        self._ensure_owner_or_mod(serializer.instance)
        u = self.request.user
        if not (u.is_superuser or getattr(u, "role", "") in ("admin", "staff")):
            for mod_field in ("is_approved", "response", "responded_by"):
                serializer.validated_data.pop(mod_field, None)
        serializer.save()

    def perform_destroy(self, instance):
        self._ensure_owner_or_mod(instance)
        instance.delete()

    @action(detail=True, methods=["post"], url_path="approve", permission_classes=[permissions.IsAuthenticated, IsAdminOrStaff])
    def approve(self, request, pk=None):
        review = self.get_object()
        review.is_approved = True
        review.save(update_fields=["is_approved", "updated_at"])
        return Response(self.get_serializer(review).data)

    @action(detail=True, methods=["post"], url_path="reject", permission_classes=[permissions.IsAuthenticated, IsAdminOrStaff])
    def reject(self, request, pk=None):
        review = self.get_object()
        review.is_approved = False
        review.save(update_fields=["is_approved", "updated_at"])
        return Response(self.get_serializer(review).data)

    @action(detail=True, methods=["post"], url_path="respond", permission_classes=[permissions.IsAuthenticated, IsAdminOrStaff])
    def respond(self, request, pk=None):
        review = self.get_object()
        text = (request.data.get("response") or "").strip()
        if not text:
            return Response({"error": "Response text is required."}, status=status.HTTP_400_BAD_REQUEST)
        review.response = text
        review.responded_by = request.user
        review.save(update_fields=["response", "responded_by", "updated_at"])
        return Response(self.get_serializer(review).data)


class CommunityCommentSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()

    class Meta:
        model = CommunityComment
        fields = ("id", "post", "author", "author_name", "author_role", "comment", "created_at")
        read_only_fields = fields

    def get_author_name(self, obj):
        u = obj.author
        return ((u.get_full_name() or "").strip() or u.username or u.email) if u else "Member"

    def get_author_role(self, obj):
        u = obj.author
        return (getattr(u, "role", "student") or "student").capitalize() if u else "Student"


class CommunityPostSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    author_avatar = serializers.SerializerMethodField()
    author_role = serializers.SerializerMethodField()
    comments = CommunityCommentSerializer(many=True, read_only=True)
    replies_count = serializers.SerializerMethodField()

    class Meta:
        model = CommunityPost
        fields = "__all__"
        read_only_fields = ("id", "author", "upvotes", "created_at", "updated_at")

    def get_author_name(self, obj):
        u = obj.author
        return ((u.get_full_name() or "").strip() or u.username or u.email) if u else "Community Member"

    def get_author_avatar(self, obj):
        return obj.author.avatar_url if obj.author else ""

    def get_author_role(self, obj):
        u = obj.author
        if not u:
            return "Student"
        role = (getattr(u, "role", "") or "").lower()
        return "Instructor" if role in ("staff", "admin") else "Student"

    def get_replies_count(self, obj):
        return obj.comments.count()


class CommunityPostViewSet(viewsets.ModelViewSet):
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = CommunityPostSerializer

    def get_permissions(self):
        path = getattr(self.request, "path", "") or ""
        if path.startswith("/api/admin/"):
            return [permissions.IsAuthenticated(), IsAdminRole()]
        if path.startswith("/api/staff/"):
            return [permissions.IsAuthenticated(), IsAdminOrStaff()]
        return super().get_permissions()

    def get_queryset(self):
        qs = CommunityPost.objects.select_related("author", "course").prefetch_related("comments__author").order_by("-is_pinned", "-created_at", "-id")
        u = self.request.user
        path = getattr(self.request, "path", "") or ""
        is_admin = u.is_superuser or getattr(u, "role", "") == "admin"
        if path.startswith("/api/staff/") and not is_admin:
            from admin.models import CourseStaff
            assigned_ids = CourseStaff.objects.filter(staff=u).values_list("course_id", flat=True)
            qs = qs.filter(Q(course_id__in=assigned_ids) | Q(course__created_by=u) | Q(course__isnull=True) | Q(author=u))
        return qs

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)

    def _ensure_author_or_mod(self, obj):
        u = self.request.user
        if u.is_superuser or getattr(u, "role", "") in ("admin", "staff"):
            return
        if obj.author_id != u.id:
            raise PermissionDenied("You can only modify your own post.")

    def perform_update(self, serializer):
        self._ensure_author_or_mod(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._ensure_author_or_mod(instance)
        instance.delete()

    @action(detail=True, methods=["post"], url_path="upvote")
    def upvote(self, request, pk=None):
        from django.core.cache import cache

        post = self.get_object()
        cache_key = f"community_upvote:{post.id}:{request.user.id}"
        if not cache.add(cache_key, 1, timeout=60 * 60 * 24 * 30):
            return Response({"upvotes": post.upvotes, "already_upvoted": True})
        post.upvotes += 1
        post.save(update_fields=["upvotes", "updated_at"])
        return Response({"upvotes": post.upvotes, "already_upvoted": False})

    @action(detail=True, methods=["post"], url_path="reply")
    def reply(self, request, pk=None):
        post = self.get_object()
        comment_text = (request.data.get("comment") or request.data.get("message") or "").strip()
        if not comment_text:
            return Response({"error": "Comment cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)
        comment_obj = CommunityComment.objects.create(post=post, author=request.user, comment=comment_text)
        return Response(CommunityCommentSerializer(comment_obj).data, status=status.HTTP_201_CREATED)


def identity_proof_is_approved(student):
    from admin.models import IdentityVerification
    return IdentityVerification.objects.filter(
        student=student, status=IdentityVerification.Status.APPROVED
    ).exists()


def issue_certificate_for_completed_course(student, course):
    if not identity_proof_is_approved(student):
        return None
    tpl = (
        CertificateTemplate.objects.filter(course=course, is_active=True).first()
        or CertificateTemplate.objects.filter(course__isnull=True, is_active=True).first()
    )
    cert, _ = Certificate.objects.get_or_create(
        student=student,
        course=course,
        defaults={
            "template": tpl,
            "certificate_number": f"CERT-{course.id}-{student.id}-{uuid.uuid4().hex[:6].upper()}",
            "verification_code": uuid.uuid4(),
        },
    )
    if not cert.template and tpl:
        cert.template = tpl
        cert.save(update_fields=["template", "updated_at"])
    return cert


def sync_student_certificates(student):
    if not identity_proof_is_approved(student):
        return
    enrollments = CourseEnrollment.objects.filter(student=student).exclude(
        status=CourseEnrollment.Status.CANCELLED
    ).select_related("course")
    for enr in enrollments:
        if Certificate.objects.filter(student=student, course=enr.course).exists():
            continue
        is_completed = enr.status == CourseEnrollment.Status.COMPLETED
        if not is_completed:
            scp = StudentCourseProgress.objects.filter(student=student, course=enr.course).first()
            if scp and scp.progress_percent is not None and float(scp.progress_percent) >= 100:
                is_completed = True
        if not is_completed:
            total_lessons = Lesson.objects.filter(
                section__course=enr.course, is_published=True, section__is_published=True
            ).count()
            if total_lessons > 0:
                completed_lessons = LessonProgress.objects.filter(
                    student=student,
                    lesson__section__course=enr.course,
                    status=LessonProgress.Status.COMPLETED,
                ).count()
                if completed_lessons >= total_lessons:
                    is_completed = True
        if is_completed:
            issue_certificate_for_completed_course(student, enr.course)


class CertificateActionMixin:
    """Adds claim and verify actions to Certificate viewsets."""

    @action(detail=False, methods=["post"], url_path="claim")
    def claim(self, request):
        course_id = request.data.get("course_id") or request.data.get("course")
        if not course_id:
            return Response({"error": "course_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        course = Course.objects.filter(pk=course_id).first()
        if not course:
            return Response({"error": "Course not found."}, status=status.HTTP_404_NOT_FOUND)

        enr = CourseEnrollment.objects.filter(student=request.user, course=course).exclude(status=CourseEnrollment.Status.CANCELLED).first()
        if not enr:
            return Response({"error": "You are not enrolled in this course."}, status=status.HTTP_403_FORBIDDEN)

        total_lessons = Lesson.objects.filter(section__course=course, is_published=True, section__is_published=True).count()
        completed_lessons = LessonProgress.objects.filter(
            student=request.user, lesson__section__course=course, status=LessonProgress.Status.COMPLETED
        ).count()
        if total_lessons > 0 and completed_lessons < total_lessons and enr.status != CourseEnrollment.Status.COMPLETED:
            return Response({"error": "Complete all lessons before claiming your certificate."}, status=status.HTTP_400_BAD_REQUEST)

        cert = issue_certificate_for_completed_course(request.user, course)
        if cert is None:
            return Response({"detail": "Approve your identity proof before accessing certificates."}, status=status.HTTP_403_FORBIDDEN)
        return Response(self.get_serializer(cert).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"], url_path=r"verify/(?P<code>[^/.]+)", permission_classes=[permissions.AllowAny])
    def verify(self, request, code=None):
        query_filter = Q(certificate_number__iexact=code)
        try:
            parsed_uuid = uuid.UUID(str(code))
            query_filter = query_filter | Q(verification_code=parsed_uuid)
        except ValueError:
            pass
        cert = Certificate.objects.select_related("student", "course").filter(
            query_filter,
            revoked_at__isnull=True,
        ).first()
        if not cert or not identity_proof_is_approved(cert.student):
            return Response({"valid": False, "error": "Certificate not found, revoked or identity verification is not approved."}, status=status.HTTP_404_NOT_FOUND)
        student_name = (cert.student.get_full_name() or "").strip() or cert.student.username or cert.student.email
        return Response(
            {
                "valid": True,
                "certificate_number": cert.certificate_number,
                "verification_code": cert.verification_code,
                "student_name": student_name,
                "course_title": cert.course.title if cert.course else "Course",
                "issued_at": cert.issued_at.isoformat() if cert.issued_at else None,
            }
        )
