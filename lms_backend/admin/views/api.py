import os
import uuid
from datetime import date, timedelta
from urllib.parse import urlparse
from django.conf import settings
from django.core.files.storage import default_storage
from django.db import transaction
from django.db.models import Avg, Count, Q, Sum
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from admin.models import *
from admin.permissions.roles import IsAdminRole
from admin.serializers.api import *
from admin.views.governance_engagement import AuditLogViewSet, CertificateActionMixin, CommunityPostViewSet, CourseReviewViewSet
from admin.views.quiz_questions import QuizQuestionsActionMixin
from admin.views.signup_requests import AdminSignupRequestViewSet
from admin.views.upload_validation import validate_uploaded_file_signature
from admin.views.zoom import ZoomLiveSessionActionMixin, create_zoom_meeting_for_session, is_zoom_configured


class AdminModelViewSet(viewsets.ModelViewSet):
    permission_classes = (IsAuthenticated, IsAdminRole)
    filterset_fields = "__all__"
    search_fields = ("id",)
    ordering_fields = "__all__"


def admin_viewset(model, serializer):
    qs = model.objects.all()
    if not qs.ordered:
        qs = qs.order_by("-id")
    return type(f"{model.__name__}AdminViewSet", (AdminModelViewSet,), {
        "queryset": qs,
        "serializer_class": serializer,
    })


CourseCategoryViewSet = admin_viewset(CourseCategory, CourseCategorySerializer)


class CourseViewSet(AdminModelViewSet):
    queryset = Course.objects.all().order_by("-id")
    serializer_class = CourseSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class CourseEnrollmentViewSet(AdminModelViewSet):
    queryset = CourseEnrollment.objects.all().order_by("-id")
    serializer_class = CourseEnrollmentSerializer

    def perform_create(self, serializer):
        serializer.save(enrolled_by=self.request.user)


class CourseStaffViewSet(AdminModelViewSet):
    queryset = CourseStaff.objects.all().order_by("-id")
    serializer_class = CourseStaffSerializer

    def perform_create(self, serializer):
        serializer.save(assigned_by=self.request.user)


class IsAdminOrStaffUser(permissions.BasePermission):
    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if not (user and user.is_authenticated and user.is_active):
            return False
        return bool(
            user.is_superuser
            or user.is_staff
            or getattr(user, "role", "") in (User.Role.ADMIN, User.Role.STAFF)
        )


_LOCAL_MEDIA_HOSTS = {"127.0.0.1", "localhost", "0.0.0.0", "::1"}


def _build_public_media_url(request, media_url: str) -> str:
    """Return a public URL for uploaded media without leaking internal proxy hosts."""
    configured = (getattr(settings, "FRONTEND_URL", "") or "").strip().rstrip("/")
    if configured.startswith(("http://", "https://")):
        cfg_host = (urlparse(configured).hostname or "").lower()
        if cfg_host and cfg_host not in _LOCAL_MEDIA_HOSTS:
            return f"{configured}{media_url}"

    allowed_hosts = {
        host.strip().lstrip(".").lower()
        for host in (getattr(settings, "ALLOWED_HOSTS", ()) or ())
        if host and host.strip() not in ("*",)
    }
    trusted_origins = list(getattr(settings, "CSRF_TRUSTED_ORIGINS", ()) or ()) + list(
        getattr(settings, "CORS_ALLOWED_ORIGINS", ()) or ()
    )
    allowed_origins = set()
    for raw_origin in trusted_origins:
        parsed_origin = urlparse((raw_origin or "").strip())
        if parsed_origin.scheme in ("http", "https") and parsed_origin.hostname:
            host_lower = parsed_origin.hostname.lower()
            if host_lower not in _LOCAL_MEDIA_HOSTS:
                allowed_origins.add(f"{parsed_origin.scheme}://{parsed_origin.netloc}".lower())
                allowed_hosts.add(host_lower)

    allowed_hosts -= _LOCAL_MEDIA_HOSTS

    def _is_allowed_host(hostname: str) -> bool:
        host_lower = (hostname or "").lower()
        return bool(host_lower) and host_lower not in _LOCAL_MEDIA_HOSTS and host_lower in allowed_hosts

    fwd_proto = (request.META.get("HTTP_X_FORWARDED_PROTO") or "").split(",")[0].strip().lower()
    scheme = fwd_proto if fwd_proto in ("http", "https") else ("https" if request.is_secure() else "http")

    for header in ("HTTP_X_ORIGINAL_HOST", "HTTP_X_FORWARDED_HOST"):
        raw_host = (request.META.get(header) or "").split(",")[0].strip()
        if raw_host:
            parsed = urlparse(f"{scheme}://{raw_host}")
            if _is_allowed_host(parsed.hostname or ""):
                return f"{scheme}://{parsed.netloc}{media_url}"

    req_host = (request.get_host() or "").strip()
    if req_host:
        parsed_req = urlparse(f"{scheme}://{req_host}")
        req_hostname = (parsed_req.hostname or "").lower()
        if req_hostname and req_hostname not in _LOCAL_MEDIA_HOSTS:
            return f"{scheme}://{parsed_req.netloc}{media_url}"

    for header in ("HTTP_ORIGIN", "HTTP_REFERER"):
        raw_url = (request.META.get(header) or "").strip()
        if raw_url.startswith(("http://", "https://")):
            parsed = urlparse(raw_url)
            origin = f"{parsed.scheme}://{parsed.netloc}".lower()
            if origin in allowed_origins or _is_allowed_host(parsed.hostname or ""):
                return f"{parsed.scheme}://{parsed.netloc}{media_url}"

    return media_url


class AdminFileUploadView(APIView):
    permission_classes = [IsAdminOrStaffUser]
    parser_classes = [MultiPartParser, FormParser]

    ALLOWED_EXTENSIONS = {
        "videos": {".mp4", ".webm", ".ogg", ".mov", ".mkv", ".avi", ".m4v"},
        "pdfs": {".pdf"},
        "presentations": {".ppt", ".pptx", ".pps", ".odp", ".key"},
        "images": {".jpg", ".jpeg", ".png", ".webp", ".gif"},
        "archives": {".zip", ".rar", ".tar", ".gz", ".7z"},
        "documents": {".doc", ".docx", ".xls", ".xlsx", ".csv", ".txt", ".md", ".rtf"},
    }
    MAX_MEDIA_BYTES = settings.LMS_MAX_MEDIA_UPLOAD_BYTES
    MAX_DOC_BYTES = 25 * 1024 * 1024

    def post(self, request, *args, **kwargs):
        file_obj = request.FILES.get("file")
        if not file_obj:
            return Response({"error": 'No file was provided under the "file" field.'}, status=status.HTTP_400_BAD_REQUEST)

        ext = os.path.splitext(file_obj.name)[1].lower()
        folder = None
        file_type = "file"
        if ext in self.ALLOWED_EXTENSIONS["videos"]:
            folder, file_type = "videos", "video"
        elif ext in self.ALLOWED_EXTENSIONS["pdfs"]:
            folder, file_type = "pdfs", "pdf"
        elif ext in self.ALLOWED_EXTENSIONS["presentations"]:
            folder, file_type = "presentations", "ppt"
        elif ext in self.ALLOWED_EXTENSIONS["images"]:
            folder, file_type = "images", "image"
        elif ext in self.ALLOWED_EXTENSIONS["archives"]:
            folder, file_type = "archives", "zip"
        elif ext in self.ALLOWED_EXTENSIONS["documents"]:
            folder, file_type = "documents", "file"
        else:
            return Response({"error": f'Unsupported file extension "{ext or "none"}".'}, status=status.HTTP_400_BAD_REQUEST)

        max_bytes = self.MAX_MEDIA_BYTES if folder in ("videos", "archives") else self.MAX_DOC_BYTES
        if file_obj.size and file_obj.size > max_bytes:
            return Response({"error": f"File size exceeds the {max_bytes // (1024 * 1024)} MB limit."}, status=status.HTTP_400_BAD_REQUEST)

        validation_error = validate_uploaded_file_signature(file_obj, ext, folder)
        if validation_error:
            return Response({"error": validation_error}, status=status.HTTP_400_BAD_REQUEST)

        clean_name = "".join(c for c in os.path.splitext(file_obj.name)[0].replace(" ", "_") if c.isalnum() or c in ("_", "-"))[:40] or "file"
        unique_name = f"{clean_name}_{uuid.uuid4().hex[:8]}{ext}"
        relative_path = f"uploads/{folder}/{unique_name}"
        saved_path = default_storage.save(relative_path, file_obj)
        media_url = "/" + settings.MEDIA_URL.strip("/") + "/" + saved_path.replace("\\", "/").lstrip("/")
        full_url = _build_public_media_url(request, media_url)

        return Response({
            "success": True,
            "url": full_url,
            "relative_url": media_url,
            "full_url": full_url,
            "filename": file_obj.name,
            "size": file_obj.size,
            "file_type": file_type,
        }, status=status.HTTP_201_CREATED)
CourseSectionViewSet = admin_viewset(CourseSection, CourseSectionSerializer)
VideoAssetViewSet = admin_viewset(VideoAsset, VideoAssetSerializer)
LessonViewSet = admin_viewset(Lesson, LessonSerializer)
StudentCourseProgressViewSet = admin_viewset(StudentCourseProgress, StudentCourseProgressSerializer)
LessonProgressViewSet = admin_viewset(LessonProgress, LessonProgressSerializer)
class QuizViewSet(QuizQuestionsActionMixin, AdminModelViewSet):
    queryset = Quiz.objects.all().order_by("-id")
    serializer_class = QuizSerializer
QuizQuestionViewSet = admin_viewset(QuizQuestion, QuizQuestionSerializer)
QuizOptionViewSet = admin_viewset(QuizOption, QuizOptionSerializer)
QuizAttemptViewSet = admin_viewset(QuizAttempt, QuizAttemptSerializer)
QuizAnswerViewSet = admin_viewset(QuizAnswer, QuizAnswerSerializer)
GameViewSet = admin_viewset(Game, GameSerializer)
GameSessionViewSet = admin_viewset(GameSession, GameSessionSerializer)
class LiveSessionViewSet(ZoomLiveSessionActionMixin, AdminModelViewSet):
    queryset = LiveSession.objects.all().order_by("-starts_at", "-id")
    serializer_class = LiveSessionSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        session = serializer.save()
        zoom_status = "skipped"
        zoom_error = None
        if not session.join_url and is_zoom_configured():
            try:
                create_zoom_meeting_for_session(session)
                zoom_status = "provisioned"
            except Exception as exc:
                import logging
                logging.getLogger(__name__).warning("Zoom meeting provisioning failed for session %s: %s", session.id, type(exc).__name__)
                zoom_status = "failed"
                zoom_error = "Zoom meeting provisioning failed. Check Zoom credentials or retry from the session."
        data = self.get_serializer(session).data
        data["zoom_provisioning_status"] = zoom_status
        if zoom_error:
            data["zoom_provisioning_error"] = zoom_error
        headers = self.get_success_headers(data)
        return Response(data, status=status.HTTP_201_CREATED, headers=headers)
LiveSessionRegistrationViewSet = admin_viewset(LiveSessionRegistration, LiveSessionRegistrationSerializer)
LiveSessionAttendanceViewSet = admin_viewset(LiveSessionAttendance, LiveSessionAttendanceSerializer)
ReferralCodeViewSet = admin_viewset(ReferralCode, ReferralCodeSerializer)
ReferralViewSet = admin_viewset(Referral, ReferralSerializer)
ReferralRewardViewSet = admin_viewset(ReferralReward, ReferralRewardSerializer)
RewardTransactionViewSet = admin_viewset(RewardTransaction, RewardTransactionSerializer)
RewardRuleViewSet = admin_viewset(RewardRule, RewardRuleSerializer)
AssignmentViewSet = admin_viewset(Assignment, AssignmentSerializer)
AssignmentSubmissionViewSet = admin_viewset(AssignmentSubmission, AssignmentSubmissionSerializer)
AssignmentGradeViewSet = admin_viewset(AssignmentGrade, AssignmentGradeSerializer)
class CertificateTemplateViewSet(AdminModelViewSet):
    queryset = CertificateTemplate.objects.select_related("course").all().order_by("-id")
    serializer_class = CertificateTemplateSerializer
class CertificateViewSet(CertificateActionMixin, AdminModelViewSet):
    queryset = Certificate.objects.all().order_by("-id")
    serializer_class = CertificateSerializer
RequestTypeViewSet = admin_viewset(RequestType, RequestTypeSerializer)


class RequestViewSet(AdminModelViewSet):
    queryset = Request.objects.select_related("requester", "request_type").all().order_by("-id")
    serializer_class = RequestSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.request.query_params.get("type") == "course-enrollment":
            queryset = queryset.filter(request_type__code="course-enrollment")
        return queryset

    @action(detail=True, methods=["post"], url_path="approve")
    def approve(self, request, pk=None):
        item = self.get_object()
        if item.request_type.code != "course-enrollment":
            return Response({"detail": "This action is only for course enrollment requests."}, status=400)
        if item.status == Request.Status.APPROVED:
            return Response({"detail": "Request is already approved.", "status": item.status})
        if item.status in (Request.Status.REJECTED, Request.Status.CLOSED):
            return Response({"detail": "A rejected or closed request cannot be approved."}, status=400)
        course_id = (item.metadata or {}).get("course_id")
        if not item.requester_id or not course_id:
            return Response({"detail": "The request is missing its student or course."}, status=400)
        try:
            course = Course.objects.get(pk=course_id)
        except Course.DoesNotExist:
            return Response({"detail": "Requested course no longer exists."}, status=404)
        enrollment, created = CourseEnrollment.objects.get_or_create(
            student=item.requester,
            course=course,
            defaults={"status": CourseEnrollment.Status.ACTIVE, "enrolled_by": request.user},
        )
        if not created and enrollment.status == CourseEnrollment.Status.CANCELLED:
            enrollment.status = CourseEnrollment.Status.ACTIVE
            enrollment.enrolled_by = request.user
            enrollment.save(update_fields=["status", "enrolled_by", "updated_at"])
        item.status = Request.Status.APPROVED
        item.assigned_to = request.user
        item.resolved_at = timezone.now()
        item.save(update_fields=["status", "assigned_to", "resolved_at", "updated_at"])
        return Response({"detail": "Enrollment request approved and course access granted.", "status": item.status, "enrollment_id": enrollment.id})

    @action(detail=True, methods=["post"], url_path="reject")
    def reject(self, request, pk=None):
        item = self.get_object()
        if item.request_type.code != "course-enrollment":
            return Response({"detail": "This action is only for course enrollment requests."}, status=400)
        if item.status == Request.Status.APPROVED:
            return Response({"detail": "An approved request cannot be rejected."}, status=400)
        item.status = Request.Status.REJECTED
        item.assigned_to = request.user
        item.resolved_at = timezone.now()
        item.save(update_fields=["status", "assigned_to", "resolved_at", "updated_at"])
        return Response({"detail": "Enrollment request rejected.", "status": item.status})


RequestStatusHistoryViewSet = admin_viewset(RequestStatusHistory, RequestStatusHistorySerializer)
class StudentQueryViewSet(AdminModelViewSet):
    queryset = StudentQuery.objects.select_related("student", "course", "lesson").prefetch_related("replies__author").all().order_by("-created_at", "-id")
    serializer_class = StudentQuerySerializer

    @action(detail=True, methods=["post"], url_path="reply")
    def reply(self, request, pk=None):
        query = self.get_object()
        message = str(request.data.get("message") or "").strip()
        if not message:
            return Response({"detail": "Reply message is required."}, status=status.HTTP_400_BAD_REQUEST)
        if query.status in (StudentQuery.Status.RESOLVED, StudentQuery.Status.CLOSED):
            return Response({"detail": "This discussion is closed."}, status=status.HTTP_400_BAD_REQUEST)
        reply_obj = QueryReply.objects.create(query=query, author=request.user, message=message)
        author_name = (request.user.get_full_name() or "").strip() or request.user.username or request.user.email
        return Response({
            "id": reply_obj.id,
            "query": query.id,
            "author": request.user.id,
            "author_name": author_name,
            "author_role": "Admin",
            "message": reply_obj.message,
            "created_at": reply_obj.created_at.isoformat() if reply_obj.created_at else None,
        }, status=status.HTTP_201_CREATED)


QueryReplyViewSet = admin_viewset(QueryReply, QueryReplySerializer)
class EmailTemplateViewSet(AdminModelViewSet):
    queryset = EmailTemplate.objects.all().order_by("-id")
    serializer_class = EmailTemplateSerializer

    @action(detail=True, methods=["post"], url_path="send")
    def send(self, request, pk=None):
        import smtplib
        from django.conf import settings
        from django.core.mail import EmailMultiAlternatives, get_connection

        template = self.get_object()
        audience = (request.data.get("audience") or "students").strip().lower()
        if audience not in {"all", "students", "staff", "custom"}:
            return Response({"detail": "Invalid audience. Expected all, students, staff, or custom."}, status=400)
        custom_raw = request.data.get("emails") or ""

        recipients = []
        if audience == "custom":
            if isinstance(custom_raw, list):
                recipients = [str(e).strip().lower() for e in custom_raw if str(e).strip()]
            else:
                recipients = [e.strip().lower() for e in str(custom_raw).replace(";", ",").split(",") if e.strip()]
        else:
            qs = User.objects.filter(is_active=True).exclude(email="")
            if audience == "students":
                qs = qs.filter(role=User.Role.STUDENT)
            elif audience == "staff":
                qs = qs.filter(role=User.Role.STAFF)
            recipients = list(qs.values_list("email", flat=True).distinct()[:500])

        recipients = list(dict.fromkeys([r for r in recipients if "@" in r]))[:500]
        if not recipients:
            return Response({"detail": "No valid recipients found for the selected audience."}, status=400)

        sent_count = 0
        failed_count = 0
        errors = []
        body_text = template.body_text or template.subject
        html_msg = template.body_html or None
        connection = get_connection(fail_silently=False)

        for email in recipients:
            msg = EmailMultiAlternatives(
                subject=template.subject,
                body=body_text,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[email],
                connection=connection,
            )
            if html_msg:
                msg.attach_alternative(html_msg, "text/html")

            try:
                try:
                    msg.send(fail_silently=False)
                except smtplib.SMTPServerDisconnected:
                    connection.close()
                    connection.open()
                    msg.send(fail_silently=False)
                EmailLog.objects.create(
                    recipient=email,
                    subject=template.subject,
                    body_text=body_text,
                    template=template,
                    status=EmailLog.Status.SENT,
                    sent_at=timezone.now(),
                )
                sent_count += 1
            except Exception as exc:
                err_text = str(exc)[:1000]
                errors.append({"recipient": email, "error": "Delivery failed"})
                EmailLog.objects.create(
                    recipient=email,
                    subject=template.subject,
                    body_text=body_text,
                    template=template,
                    status=EmailLog.Status.FAILED,
                    error_message=err_text,
                )
                failed_count += 1

        try:
            connection.close()
        except Exception:
            pass

        return Response(
            {
                "sent_count": sent_count,
                "failed_count": failed_count,
                "total_recipients": len(recipients),
                "errors": errors[:10],
            }
        )
EmailLogViewSet = admin_viewset(EmailLog, EmailLogSerializer)
SignupRequestViewSet = AdminSignupRequestViewSet


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.select_related("created_by").all().order_by("-id")
    serializer_class = UserSerializer
    permission_classes = (IsAuthenticated, IsAdminRole)
    filterset_fields = ("role", "is_active", "is_staff", "is_email_verified")
    search_fields = ("username", "email", "first_name", "last_name", "phone_number")
    ordering_fields = ("id", "date_joined", "last_login")

    def perform_create(self, serializer):
        from rest_framework.exceptions import PermissionDenied, ValidationError

        actor = self.request.user
        role = serializer.validated_data.get("role", User.Role.STUDENT)
        is_super = bool(serializer.validated_data.get("is_superuser", False))
        if not actor.is_superuser and is_super:
            raise PermissionDenied("Only a superuser can create superuser accounts.")
        if is_super and role != User.Role.ADMIN:
            raise ValidationError({"role": "A superuser must have the admin role."})
        serializer.save(
            created_by=actor,
            is_staff=role in (User.Role.ADMIN, User.Role.STAFF),
            is_superuser=is_super,
        )

    def perform_update(self, serializer):
        from rest_framework.exceptions import PermissionDenied, ValidationError

        actor = self.request.user
        target = serializer.instance
        if target.is_superuser and not actor.is_superuser and target.id != actor.id:
            raise PermissionDenied("Only a superuser can modify a superuser account.")
        role = serializer.validated_data.get("role", target.role)
        is_super = serializer.validated_data.get("is_superuser", target.is_superuser)
        if not actor.is_superuser and serializer.validated_data.get("is_superuser"):
            raise PermissionDenied("Only a superuser can grant superuser privileges.")
        if target.id == actor.id and "role" in serializer.validated_data and role != target.role:
            raise PermissionDenied("You cannot change your own role. Another administrator must change it.")
        if is_super and role != User.Role.ADMIN:
            raise ValidationError({"role": "A superuser must have the admin role."})
        created_by = serializer.validated_data.get("created_by")
        if created_by is not None and created_by.id == target.id:
            raise ValidationError({"created_by": "A user cannot be set as their own creator."})
        serializer.save(
            is_staff=role in (User.Role.ADMIN, User.Role.STAFF),
            is_superuser=is_super,
        )

    def perform_destroy(self, instance):
        from rest_framework.exceptions import PermissionDenied

        actor = self.request.user
        if instance.is_superuser and not actor.is_superuser:
            raise PermissionDenied("Only a superuser can delete a superuser account.")
        if instance.id == actor.id:
            raise PermissionDenied("You cannot delete your own account.")

        with transaction.atomic():
            # Preserve shared content authored/managed by this user by reassigning to the acting admin.
            Course.objects.filter(created_by=instance).update(created_by=actor)
            CourseStaff.objects.filter(assigned_by=instance).update(assigned_by=actor)
            VideoAsset.objects.filter(uploaded_by=instance).update(uploaded_by=actor)
            Quiz.objects.filter(created_by=instance).update(created_by=actor)
            Game.objects.filter(created_by=instance).update(created_by=actor)
            LiveSession.objects.filter(host=instance).update(host=actor)
            Assignment.objects.filter(assigned_by=instance).update(assigned_by=actor)
            AssignmentGrade.objects.filter(graded_by=instance).update(graded_by=actor)

            # Remove user-owned records protected by on_delete=PROTECT before deleting the user.
            RewardTransaction.objects.filter(user=instance).delete()
            user_referrals = Referral.objects.filter(Q(referrer=instance) | Q(referred_user=instance))
            ReferralReward.objects.filter(referral__in=user_referrals).delete()
            user_referrals.delete()
            QueryReply.objects.filter(Q(author=instance) | Q(query__student=instance)).delete()
            StudentQuery.objects.filter(student=instance).delete()
            AssignmentGrade.objects.filter(submission__student=instance).delete()
            AssignmentSubmission.objects.filter(student=instance).delete()
            QuizAnswer.objects.filter(attempt__student=instance).delete()
            QuizAttempt.objects.filter(student=instance).delete()
            GameSession.objects.filter(student=instance).delete()
            Certificate.objects.filter(student=instance).delete()
            CourseEnrollment.objects.filter(student=instance).delete()
            instance.delete()


def _format_time_ago(dt):
    if not dt:
        return "Recently"
    seconds = max(1, int((timezone.now() - dt).total_seconds()))
    if seconds < 60:
        return f"{seconds} sec ago"
    minutes = seconds // 60
    if minutes < 60:
        return f"{minutes} min ago"
    hours = minutes // 60
    if hours < 24:
        return f"{hours} hr{'s' if hours > 1 else ''} ago"
    days = hours // 24
    if days < 30:
        return f"{days} day{'s' if days > 1 else ''} ago"
    months = days // 30
    return f"{months} mo{'s' if months > 1 else ''} ago"


def _calc_growth(current_count, prev_count):
    if prev_count > 0:
        growth = round(((current_count - prev_count) / prev_count) * 100)
        return f"{'+' if growth >= 0 else ''}{growth}%"
    if current_count > 0:
        return "+100%"
    return "+0%"


def _build_activity_dataset(now, buckets):
    points = []
    labels = []
    for start_dt, end_dt, label in buckets:
        clients = User.objects.filter(
            is_active=True,
            is_staff=False,
            is_superuser=False,
            date_joined__gte=start_dt,
            date_joined__lt=end_dt,
        ).exclude(role__in=[User.Role.ADMIN, User.Role.STAFF]).count()
        enrollments = CourseEnrollment.objects.filter(
            enrolled_at__gte=start_dt,
            enrolled_at__lt=end_dt,
        ).count()
        total = clients + enrollments
        labels.append(label)
        points.append({
            "date": label,
            "amount": total,
            "clients": clients,
            "enrollments": enrollments,
            "label": f"{clients} clients · {enrollments} enrollments",
        })
    total_val = sum(p["amount"] for p in points)
    highest = max(points, key=lambda p: p["amount"]) if points else {
        "date": now.strftime("%b %d"),
        "amount": 0,
        "label": "0",
    }
    return {
        "labels": labels,
        "points": points,
        "total": total_val,
        "highest": {
            "date": highest["date"],
            "amount": highest["amount"],
            "label": highest["label"],
        },
    }


@api_view(("GET",))
@permission_classes((IsAuthenticated, IsAdminRole))
def dashboard(request):
    now = timezone.now()
    time_range = (request.query_params.get("time_range") or "Last 30 Days").strip()
    window_days = {
        "Today": 1,
        "Last 7 Days": 7,
        "Last 30 Days": 30,
        "This Year": 365,
    }.get(time_range, 30)
    last_window = now - timedelta(days=window_days)
    prev_window = last_window - timedelta(days=window_days)

    total_users = User.objects.filter(is_active=True).count()
    students_count = User.objects.filter(
        is_active=True, is_staff=False, is_superuser=False
    ).exclude(role__in=[User.Role.ADMIN, User.Role.STAFF]).count()
    staff_count = User.objects.filter(
        is_active=True
    ).filter(Q(role=User.Role.STAFF) | Q(is_staff=True, is_superuser=False)).exclude(role=User.Role.ADMIN).count()
    admin_count = User.objects.filter(
        is_active=True
    ).filter(Q(is_superuser=True) | Q(role=User.Role.ADMIN)).count()

    total_courses = Course.objects.count()
    published_courses = Course.objects.filter(status=Course.Status.PUBLISHED).count()
    total_enrollments = CourseEnrollment.objects.count()
    total_revenue = float(
        CourseEnrollment.objects.filter(course__price__gt=0).aggregate(total=Sum("course__price"))["total"] or 0.0
    )

    u_curr = User.objects.filter(date_joined__gte=last_window).count()
    u_prev = User.objects.filter(date_joined__gte=prev_window, date_joined__lt=last_window).count()
    c_curr = Course.objects.filter(created_at__gte=last_window).count()
    c_prev = Course.objects.filter(created_at__gte=prev_window, created_at__lt=last_window).count()
    e_curr = CourseEnrollment.objects.filter(enrolled_at__gte=last_window).count()
    e_prev = CourseEnrollment.objects.filter(enrolled_at__gte=prev_window, enrolled_at__lt=last_window).count()
    rev_curr = float(
        CourseEnrollment.objects.filter(course__price__gt=0, enrolled_at__gte=last_window)
        .aggregate(total=Sum("course__price"))["total"] or 0.0
    )
    rev_prev = float(
        CourseEnrollment.objects.filter(course__price__gt=0, enrolled_at__gte=prev_window, enrolled_at__lt=last_window)
        .aggregate(total=Sum("course__price"))["total"] or 0.0
    )

    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_buckets = [
        (today_start - timedelta(days=i), today_start - timedelta(days=i - 1), (today_start - timedelta(days=i)).strftime("%a"))
        for i in range(6, -1, -1)
    ]
    month_buckets = [
        (today_start - timedelta(days=i * 5 + 4), today_start - timedelta(days=i * 5 - 1), (today_start - timedelta(days=i * 5)).strftime("%b %d"))
        for i in range(5, -1, -1)
    ]
    year_buckets = []
    for offset in range(11, -1, -1):
        month_index = (now.year * 12 + now.month - 1) - offset
        y, m = divmod(month_index, 12)
        m += 1
        start_dt = now.replace(year=y, month=m, day=1, hour=0, minute=0, second=0, microsecond=0)
        next_y, next_m = divmod(month_index + 1, 12)
        next_m += 1
        end_dt = now.replace(year=next_y, month=next_m, day=1, hour=0, minute=0, second=0, microsecond=0)
        year_buckets.append((start_dt, end_dt, start_dt.strftime("%b")))

    recent_users = []
    for u in User.objects.order_by("-date_joined", "-id")[:6]:
        full_name = (u.get_full_name() or "").strip() or u.username or u.email
        parts = [p for p in full_name.split() if p]
        initials = (parts[0][0] + (parts[1][0] if len(parts) > 1 else "")).upper() if parts else "U"
        if u.is_superuser or u.role == User.Role.ADMIN:
            role_label = "Admin"
            badge_bg = "bg-rose-50 text-rose-700"
        elif u.role == User.Role.STAFF or u.is_staff:
            role_label = "Staff"
            badge_bg = "bg-indigo-50 text-indigo-700"
        else:
            role_label = "Client"
            badge_bg = "bg-emerald-50 text-emerald-700"
        recent_users.append({
            "id": u.id,
            "name": full_name,
            "email": u.email,
            "role": role_label,
            "role_badge_bg": badge_bg,
            "time_ago": _format_time_ago(u.date_joined),
            "avatar": u.avatar_url or "",
            "initials": initials,
            "created_at": u.date_joined.isoformat() if u.date_joined else None,
        })

    spark_colors = ["#0f766e", "#2563eb", "#7c3aed", "#d97706", "#059669"]
    top_courses = []
    for idx, course in enumerate(
        Course.objects.annotate(students_count=Count("enrollments")).order_by("-students_count", "-id")[:5]
    ):
        sc = int(course.students_count or 0)
        rev_amt = round(sc * float(course.price or 0), 2)
        top_courses.append({
            "id": course.id,
            "title": course.title,
            "thumbnail": course.thumbnail_url or None,
            "students": f"{sc:,} students",
            "students_count": sc,
            "rating": "0.0",
            "revenue": f"${int(rev_amt):,}",
            "revenue_amount": rev_amt,
            "spark_color": spark_colors[idx % len(spark_colors)],
            "spark_path": "M 0 18 Q 20 12, 40 14 T 80 6",
        })

    denom = max(1, total_users)
    clients_pct = round((students_count / denom) * 100)
    staff_pct = round((staff_count / denom) * 100)
    admin_pct = max(0, 100 - clients_pct - staff_pct) if total_users > 0 else 0

    period_raw = (request.query_params.get("period") or "12m").strip().lower()
    months_count = 6 if period_raw == "6m" else 12
    active_enrollments = list(
        CourseEnrollment.objects.exclude(status=CourseEnrollment.Status.CANCELLED)
        .select_related("course")
        .only("id", "student_id", "course_id", "status", "enrolled_at", "course__title")
    )
    progress_by_pair = {
        (row["student_id"], row["course_id"]): float(row["avg"] or 0)
        for row in StudentCourseProgress.objects.values("student_id", "course_id").annotate(avg=Avg("progress_percent"))
    }
    monthly_data = []
    prev_enroll_count = None
    for offset in range(months_count - 1, -1, -1):
        m_total = (now.year * 12 + (now.month - 1)) - offset
        yr, mo = divmod(m_total, 12)
        mo += 1
        dt = date(yr, mo, 1)
        month_enrolls = [
            e for e in active_enrollments
            if e.enrolled_at and e.enrolled_at.year == yr and e.enrolled_at.month == mo
        ]
        count_enrolls = len(month_enrolls)
        if month_enrolls:
            prog_vals = [
                100.0 if e.status == CourseEnrollment.Status.COMPLETED else progress_by_pair.get((e.student_id, e.course_id), 0.0)
                for e in month_enrolls
            ]
            comp_rate = round(sum(prog_vals) / len(prog_vals))
            course_counts = {}
            for e in month_enrolls:
                title = e.course.title if e.course else ""
                if title:
                    course_counts[title] = course_counts.get(title, 0) + 1
            top_course_title = max(course_counts, key=course_counts.get) if course_counts else ""
        else:
            comp_rate = 0
            top_course_title = ""

        if prev_enroll_count is None:
            mom_growth = 0
        elif prev_enroll_count == 0:
            mom_growth = 100 if count_enrolls > 0 else 0
        else:
            mom_growth = round(((count_enrolls - prev_enroll_count) / prev_enroll_count) * 100)
        prev_enroll_count = count_enrolls

        monthly_data.append({
            "month": dt.strftime("%B"),
            "shortMonth": dt.strftime("%b"),
            "year": yr,
            "enrollments": count_enrolls,
            "revenue": 0,
            "completionRate": comp_rate,
            "activeLearners": len({e.student_id for e in month_enrolls}),
            "growth": mom_growth,
            "topCourse": top_course_title,
        })

    total_enr_period = sum(m["enrollments"] for m in monthly_data)
    peak_entry = max(monthly_data, key=lambda m: m["enrollments"], default=None)
    avg_comp = round(sum(m["completionRate"] for m in monthly_data) / len(monthly_data)) if monthly_data else 0
    recent_growth = monthly_data[-1]["growth"] if monthly_data else 0

    return Response({
        "users": total_users,
        "students": students_count,
        "staff": staff_count,
        "courses": total_courses,
        "published_courses": published_courses,
        "pending_signups": SignupRequest.objects.filter(status=SignupRequest.Status.PENDING).count(),
        "pending_submissions": AssignmentSubmission.objects.filter(status=AssignmentSubmission.Status.SUBMITTED).count(),
        "open_queries": StudentQuery.objects.exclude(status=StudentQuery.Status.CLOSED).count(),
        "generated_at": now,
        "kpi": {
            "total_users": total_users,
            "users_growth": _calc_growth(u_curr, u_prev),
            "total_courses": total_courses,
            "courses_growth": _calc_growth(c_curr, c_prev),
            "total_revenue": total_revenue,
            "revenue_growth": _calc_growth(rev_curr, rev_prev),
            "total_enrollments": total_enrollments,
            "enrollments_growth": _calc_growth(e_curr, e_prev),
        },
        "revenue_chart": {
            "Week": _build_activity_dataset(now, week_buckets),
            "Month": _build_activity_dataset(now, month_buckets),
            "Year": _build_activity_dataset(now, year_buckets),
        },
        "monthly_analytics": {
            "period": "6m" if months_count == 6 else "12m",
            "monthly_data": monthly_data,
            "summary": {
                "total_enrollments": total_enr_period,
                "total_revenue": 0,
                "avg_completion_rate": avg_comp,
                "peak_month": peak_entry["shortMonth"] if peak_entry and peak_entry["enrollments"] > 0 else "N/A",
                "avg_monthly_enrollments": round(total_enr_period / months_count, 1) if months_count else 0,
                "avg_monthly_revenue": 0,
                "forecast_growth": recent_growth,
            },
        },
        "recent_users": recent_users,
        "top_courses": top_courses,
        "platform_stats": {
            "total_users": total_users,
            "total_users_formatted": f"{total_users:,}",
            "clients_percentage": clients_pct,
            "staff_percentage": staff_pct,
            "instructors_percentage": admin_pct,
            "clients_count": students_count,
            "staff_count": staff_count,
            "instructors_count": admin_count,
        },
    })
