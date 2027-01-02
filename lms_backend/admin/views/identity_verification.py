"""Identity proof submission, restricted access and administrator review."""
import os

from django.http import FileResponse, Http404
from django.utils import timezone
from rest_framework import permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from admin.models import CourseEnrollment, CourseStaff, IdentityVerification, User
from admin.permissions.roles import IsAdminRole, IsAdminOrStaff, IsStudentRole
from admin.views.upload_validation import validate_uploaded_file_signature


class IdentityVerificationSerializer(serializers.ModelSerializer):
    # Student is assigned from request.user for student submissions and supplied
    # explicitly by staff/admin uploads, so it must not be a globally required field.
    student = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role=User.Role.STUDENT), required=False
    )
    student_name = serializers.SerializerMethodField()
    student_email = serializers.EmailField(source="student.email", read_only=True)
    uploaded_by_name = serializers.SerializerMethodField()
    reviewed_by_name = serializers.SerializerMethodField()
    document = serializers.FileField(write_only=True, required=False)

    class Meta:
        model = IdentityVerification
        fields = (
            "id", "student", "student_name", "student_email", "document_type",
            "document", "original_filename", "status", "uploaded_by",
            "uploaded_by_name", "reviewed_by", "reviewed_by_name",
            "reviewed_at", "rejection_reason", "created_at", "updated_at",
        )
        read_only_fields = (
            "id", "status", "uploaded_by", "reviewed_by", "reviewed_at",
            "rejection_reason", "created_at", "updated_at", "original_filename",
        )

    def get_student_name(self, obj):
        return (obj.student.get_full_name() or "").strip() or obj.student.username or obj.student.email

    def get_uploaded_by_name(self, obj):
        user = obj.uploaded_by
        return (user.get_full_name() or "").strip() or user.username or user.email

    def get_reviewed_by_name(self, obj):
        user = obj.reviewed_by
        return ((user.get_full_name() or "").strip() or user.username or user.email) if user else ""

    def validate_document(self, file_obj):
        ext = os.path.splitext(file_obj.name)[1].lower()
        if ext not in {".pdf", ".jpg", ".jpeg", ".png"}:
            raise serializers.ValidationError("Only PDF, JPG, JPEG and PNG identity documents are allowed.")
        if file_obj.size > 10 * 1024 * 1024:
            raise serializers.ValidationError("Identity documents must be 10 MB or smaller.")
        error = validate_uploaded_file_signature(file_obj, ext, "pdfs" if ext == ".pdf" else "images")
        if error:
            raise serializers.ValidationError(error)
        return file_obj

    def validate(self, attrs):
        if not attrs.get("document") and not self.instance:
            raise serializers.ValidationError({"document": "Please upload an identity document."})
        return attrs

    def create(self, validated_data):
        file_obj = validated_data.pop("document")
        validated_data["original_filename"] = os.path.basename(file_obj.name)[:255]
        return super().create({**validated_data, "document": file_obj})

    def update(self, instance, validated_data):
        file_obj = validated_data.get("document")
        if file_obj:
            old_document = instance.document
            instance = super().update(instance, validated_data)
            instance.original_filename = os.path.basename(file_obj.name)[:255]
            instance.status = IdentityVerification.Status.PENDING
            instance.reviewed_by = None
            instance.reviewed_at = None
            instance.rejection_reason = ""
            instance.save(update_fields=[
                "original_filename", "status", "reviewed_by", "reviewed_at",
                "rejection_reason", "updated_at",
            ])
            if old_document and old_document.name != instance.document.name:
                old_document.delete(save=False)
            return instance
        return super().update(instance, validated_data)


class IdentityVerificationViewSet(viewsets.ModelViewSet):
    serializer_class = IdentityVerificationSerializer
    parser_classes = (MultiPartParser, FormParser, JSONParser)
    http_method_names = ("get", "post", "head", "options")

    def get_permissions(self):
        if self.request.path.startswith("/api/admin/identity-verifications/"):
            return [permissions.IsAuthenticated(), IsAdminRole()]
        if self.request.path.startswith("/api/staff/identity-verifications/"):
            return [permissions.IsAuthenticated(), IsAdminOrStaff()]
        return [permissions.IsAuthenticated(), IsStudentRole()]

    def get_queryset(self):
        user = self.request.user
        qs = IdentityVerification.objects.select_related(
            "student", "uploaded_by", "reviewed_by"
        ).order_by("-created_at", "-id")
        path = self.request.path
        if path.startswith("/api/admin/identity-verifications/"):
            return qs
        if path.startswith("/api/staff/identity-verifications/"):
            if user.is_superuser or user.role == User.Role.ADMIN:
                return qs
            assigned_courses = CourseStaff.objects.filter(staff=user).values_list("course_id", flat=True)
            assigned_students = CourseEnrollment.objects.filter(
                course_id__in=assigned_courses
            ).values_list("student_id", flat=True)
            return qs.filter(student__in=assigned_students) | qs.filter(student__created_by=user)
        return qs.filter(student=user)

    def perform_create(self, serializer):
        user = self.request.user
        path = self.request.path
        is_student = path.startswith("/api/student/")
        student_id = self.request.data.get("student") if not is_student else user.pk
        if is_student and student_id not in (None, "", str(user.pk), user.pk):
            raise PermissionDenied("Students can only submit their own identity proof.")
        student = User.objects.filter(pk=student_id, role=User.Role.STUDENT).first()
        if not student:
            raise serializers.ValidationError({"student": "A valid student account is required."})
        pending_request = IdentityVerification.objects.filter(
            student=student, status=IdentityVerification.Status.PENDING
        ).exists()
        if pending_request:
            raise serializers.ValidationError({
                "detail": "This student already has an identity verification pending review."
            })
        if is_student:
            approved_request = IdentityVerification.objects.filter(
                student=student, status=IdentityVerification.Status.APPROVED
            ).order_by("-created_at", "-id").first()
            if approved_request:
                serializer.instance = approved_request
                serializer.save(
                    uploaded_by=user,
                    status=IdentityVerification.Status.PENDING,
                    reviewed_by=None,
                    reviewed_at=None,
                    rejection_reason="",
                )
                return
        if path.startswith("/api/staff/") and not (user.is_superuser or user.role == User.Role.ADMIN):
            assigned_courses = CourseStaff.objects.filter(staff=user).values_list("course_id", flat=True)
            is_assigned = student.created_by_id == user.id or CourseEnrollment.objects.filter(
                student=student, course_id__in=assigned_courses
            ).exists()
            if not is_assigned:
                raise PermissionDenied("You can upload identity proof only for students assigned to you.")
        serializer.save(student=student, uploaded_by=user)

    @action(detail=True, methods=["get"], url_path="document")
    def document(self, request, pk=None):
        item = self.get_object()
        if not item.document:
            raise Http404("Identity document not found.")
        try:
            item.document.open("rb")
        except (FileNotFoundError, OSError):
            raise Http404("Identity document is unavailable.")
        filename = os.path.basename(item.original_filename or item.document.name)
        response = FileResponse(item.document, as_attachment=True, filename=filename)
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response

    @action(detail=True, methods=["post"], url_path="approve", permission_classes=[permissions.IsAuthenticated, IsAdminRole])
    def approve(self, request, pk=None):
        item = self.get_object()
        item.status = IdentityVerification.Status.APPROVED
        item.reviewed_by = request.user
        item.reviewed_at = timezone.now()
        item.rejection_reason = ""
        item.save(update_fields=["status", "reviewed_by", "reviewed_at", "rejection_reason", "updated_at"])
        return Response(self.get_serializer(item).data)

    @action(detail=True, methods=["post"], url_path="reject", permission_classes=[permissions.IsAuthenticated, IsAdminRole])
    def reject(self, request, pk=None):
        item = self.get_object()
        reason = str(request.data.get("reason") or "").strip()
        if not reason:
            return Response({"detail": "A rejection reason is required."}, status=status.HTTP_400_BAD_REQUEST)
        item.status = IdentityVerification.Status.REJECTED
        item.reviewed_by = request.user
        item.reviewed_at = timezone.now()
        item.rejection_reason = reason
        item.save(update_fields=["status", "reviewed_by", "reviewed_at", "rejection_reason", "updated_at"])
        return Response(self.get_serializer(item).data)
