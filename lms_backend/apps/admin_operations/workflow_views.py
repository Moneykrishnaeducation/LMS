from django.db import IntegrityError, transaction
from django.db.models import Avg, Q
from django.db.models import Sum
from django.utils import timezone
from rest_framework import serializers, status, viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.admin.models import AuditLog
from apps.staff.models import AssignmentSubmission, Course, LiveClass, StaffCourseAssignment, SupportTicket
from apps.students.models import Enrollment, Notification, StudentProfile, StudentVerification
from apps.roles_permissions.roles_permissions__permissions import is_admin_user, is_staff_or_admin_user, user_has_permission
from .models import CourseAccessRequest, EmailProvisioningRequest, Referral, StarTransaction
from .workflow_models import QuizStarRewardRule, RewardTier


def _require_code(user, code):
    if not user_has_permission(user, code):
        raise PermissionDenied(f"Missing permission: {code}")




def _audit_workflow_action(request, action, module, object_type, object_id, new_values):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    ip_address = forwarded.split(",")[0].strip() if forwarded else request.META.get("REMOTE_ADDR")
    AuditLog.objects.create(
        user=request.user,
        action=action,
        module=module,
        object_type=object_type,
        object_id=str(object_id),
        new_values=new_values,
        ip_address=ip_address or None,
    )


class StaffWorkspaceDashboardView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if not is_admin_user(request.user) and not user_has_permission(request.user, "staff.dashboard.read"):
            raise PermissionDenied("Missing permission: staff.dashboard.read")
        if is_admin_user(request.user):
            course_scope = Course.objects.values_list("pk", flat=True)
            enrollment_scope = Enrollment.objects.all()
            submissions = AssignmentSubmission.objects.all()
            sessions = LiveClass.objects.all()
            tickets = SupportTicket.objects.all()
        else:
            assigned_course_ids = StaffCourseAssignment.objects.filter(
                staff_id=request.user.pk, status="active"
            ).values_list("course_id", flat=True)
            course_scope = Course.objects.filter(
                Q(instructor_id=request.user.pk) | Q(pk__in=assigned_course_ids)
            ).values_list("pk", flat=True)
            enrollment_scope = Enrollment.objects.filter(course_id__in=course_scope)
            submissions = AssignmentSubmission.objects.filter(
                Q(assignment__instructor_id=request.user.pk) |
                Q(assignment__course_id__in=course_scope)
            )
            sessions = LiveClass.objects.filter(
                Q(instructor_id=request.user.pk) |
                Q(created_by_id=request.user.pk) |
                Q(course_id__in=course_scope)
            )
            tickets = SupportTicket.objects.filter(assigned_staff_id=request.user.pk)
        pending_requests = CourseAccessRequest.objects.filter(status__in=("pending", "under_review")).count() if (
            is_admin_user(request.user) or user_has_permission(request.user, "course_requests.read")
        ) else None
        pending_kyc = StudentVerification.objects.filter(status="pending").count() if (
            is_admin_user(request.user) or user_has_permission(request.user, "kyc.read")
        ) else None
        pending_referrals = Referral.objects.filter(status__in=("created", "registered", "enrolled")).count() if (
            is_admin_user(request.user) or user_has_permission(request.user, "referrals.read")
        ) else None
        average_progress = enrollment_scope.aggregate(avg=Avg("progress_percentage"))["avg"]
        return Response({
            "students_in_assigned_courses": enrollment_scope.values("student_id").distinct().count(),
            "active_enrollments": enrollment_scope.filter(status="active").count(),
            "assigned_courses_count": course_scope.distinct().count(),
            "average_student_progress": round(float(average_progress or 0), 2),
            "pending_course_requests": pending_requests,
            "pending_kyc_reviews": pending_kyc,
            "pending_referrals": pending_referrals,
            "pending_assignments": submissions.filter(status__in=("submitted", "processing")).count(),
            "completed_assignments": submissions.filter(status__in=("graded", "completed")).count(),
            "upcoming_live_sessions": sessions.filter(status="scheduled", scheduled_start__gte=timezone.now()).count(),
            "open_assigned_queries": tickets.filter(status__in=("open", "in_progress")).count(),
            "unread_notifications": Notification.objects.filter(user=request.user, is_read=False).count(),
        })


class CourseAccessRequestListCreateView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if is_admin_user(request.user) or user_has_permission(request.user, "course_requests.read"):
            _require_code(request.user, "course_requests.read")
            queryset = CourseAccessRequest.objects.all()
        else:
            queryset = CourseAccessRequest.objects.filter(student_user_id=request.user.pk)
        status_filter = request.query_params.get("status")
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        return Response([
            {
                "id": item.id,
                "student_user_id": item.student_user_id,
                "course_id": item.course_id,
                "message": item.message,
                "status": item.status,
                "reviewed_by_id": item.reviewed_by_id,
                "reviewed_at": item.reviewed_at,
                "decision_reason": item.decision_reason,
                "created_at": item.created_at,
                "updated_at": item.updated_at,
            }
            for item in queryset
        ])

    def post(self, request):
        if is_staff_or_admin_user(request.user) or not StudentProfile.objects.filter(user_id=request.user.pk, status="active").exists():
            raise PermissionDenied("Only student accounts can submit course access requests.")
        course_id = request.data.get("course_id")
        if not course_id:
            raise ValidationError({"course_id": "A course is required."})
        course = Course.objects.filter(pk=course_id, approval_status="approved").first()
        if not course:
            raise ValidationError({"course_id": "The requested course is not available."})
        duplicate = CourseAccessRequest.objects.filter(
            student_user_id=request.user.pk,
            course_id=course.pk,
            status__in=("pending", "under_review", "approved"),
        ).first()
        if duplicate:
            return Response({"id": duplicate.pk, "status": duplicate.status, "message": "An active request already exists."}, status=status.HTTP_200_OK)
        item = CourseAccessRequest.objects.create(
            student_user_id=request.user.pk,
            course_id=course.pk,
            message=str(request.data.get("message", "")).strip(),
        )
        _audit_workflow_action(request, "COURSE_ACCESS_REQUEST_SUBMITTED", "course_requests", "CourseAccessRequest", item.pk, {"course_id": item.course_id})
        return Response({"id": item.pk, "course_id": item.course_id, "status": item.status, "created_at": item.created_at}, status=status.HTTP_201_CREATED)


class CourseAccessRequestReviewView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, pk):
        _require_code(request.user, "course_requests.review")
        decision = str(request.data.get("decision", "")).strip().lower()
        if decision not in ("approved", "rejected", "needs_info", "under_review"):
            raise ValidationError({"decision": "Use approved, rejected, needs_info or under_review."})
        reason = str(request.data.get("reason", "")).strip()
        if decision == "rejected" and not reason:
            raise ValidationError({"reason": "A reason is required when rejecting a request."})
        with transaction.atomic():
            item = CourseAccessRequest.objects.select_for_update().filter(pk=pk).first()
            if not item:
                return Response({"detail": "Request not found."}, status=status.HTTP_404_NOT_FOUND)
            if item.status not in ("pending", "under_review", "needs_info"):
                raise ValidationError({"status": "This request has already been decided."})
            item.status = decision
            if decision == "approved":
                enrollment, _ = Enrollment.objects.get_or_create(
                    student_id=item.student_user_id,
                    course_id=item.course_id,
                    defaults={"status": "active"},
                )
                if enrollment.status in ("cancelled", "expired"):
                    enrollment.status = "active"
                    enrollment.save(update_fields=("status",))
            item.reviewed_by_id = request.user.pk
            item.reviewed_at = timezone.now()
            item.decision_reason = reason
            item.save(update_fields=("status", "reviewed_by_id", "reviewed_at", "decision_reason", "updated_at"))
            course_title = Course.objects.filter(pk=item.course_id).values_list("title", flat=True).first() or "your requested course"
            Notification.objects.create(
                user_id=item.student_user_id,
                title=f"Course request {decision.replace('_', ' ')}",
                message=f"Your request for {course_title} was updated. {reason}".strip(),
                notification_type="course_request",
                reference_type="course_access_request",
                reference_id=item.pk,
            )
            _audit_workflow_action(request, "COURSE_ACCESS_REQUEST_REVIEWED", "course_requests", "CourseAccessRequest", item.pk, {"status": decision, "reason": reason})
        return Response({"id": item.pk, "status": item.status, "decision_reason": item.decision_reason})




class StudentOfficialMailRequestView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if is_staff_or_admin_user(request.user) or not StudentProfile.objects.filter(user_id=request.user.pk, status="active").exists():
            raise PermissionDenied("Only active students can access official mail requests.")
        queryset = EmailProvisioningRequest.objects.filter(requested_by_id=request.user.pk)
        return Response([
            {
                "id": item.pk,
                "requested_email": item.requested_email,
                "display_name": item.display_name,
                "provider": item.provider,
                "department": item.department,
                "reason": item.reason,
                "status": item.status,
                "decision_notes": item.decision_notes,
                "created_at": item.created_at,
                "updated_at": item.updated_at,
            }
            for item in queryset
        ])

    def post(self, request):
        if is_staff_or_admin_user(request.user) or not StudentProfile.objects.filter(user_id=request.user.pk, status="active").exists():
            raise PermissionDenied("Only active students can submit official mail requests.")
        requested_email = str(request.data.get("requested_email", "")).strip().lower()
        try:
            requested_email = serializers.EmailField().run_validation(requested_email)
        except serializers.ValidationError as exc:
            raise ValidationError({"requested_email": "Enter a valid official email address."}) from exc
        display_name = str(request.data.get("display_name") or request.user.get_full_name()).strip()
        provider = str(request.data.get("provider", "google_workspace")).strip().lower()
        if not display_name:
            raise ValidationError({"display_name": "A display name is required."})
        if provider not in ("google_workspace", "microsoft_365"):
            raise ValidationError({"provider": "Choose google_workspace or microsoft_365."})
        if EmailProvisioningRequest.objects.filter(requested_email__iexact=requested_email).exists():
            raise ValidationError({"requested_email": "A request for this email address already exists."})
        item = EmailProvisioningRequest.objects.create(
            requested_by_id=request.user.pk,
            requested_email=requested_email,
            display_name=display_name,
            provider=provider,
            department=str(request.data.get("department", ""))[:120],
            reason=str(request.data.get("reason", "")),
        )
        return Response({
            "id": item.pk,
            "requested_email": item.requested_email,
            "status": item.status,
            "created_at": item.created_at,
        }, status=status.HTTP_201_CREATED)


class StudentReferralView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if is_staff_or_admin_user(request.user) or not StudentProfile.objects.filter(user_id=request.user.pk, status="active").exists():
            raise PermissionDenied("Only active student accounts can access referrals.")
        referrals = Referral.objects.filter(referrer_user_id=request.user.pk)
        return Response([
            {
                "id": item.pk,
                "referral_code": item.referral_code,
                "referred_email": item.referred_email,
                "status": item.status,
                "reward_points": item.reward_points if item.status == "rewarded" else 0,
                "created_at": item.created_at,
                "converted_at": item.converted_at,
            }
            for item in referrals
        ])

    def post(self, request):
        if is_staff_or_admin_user(request.user) or not StudentProfile.objects.filter(user_id=request.user.pk, status="active").exists():
            raise PermissionDenied("Only active student accounts can create referrals.")
        email = str(request.data.get("referred_email", "")).strip().lower()
        try:
            email = serializers.EmailField().run_validation(email)
        except serializers.ValidationError as exc:
            raise ValidationError({"referred_email": "A valid referred email address is required."}) from exc
        if email == request.user.email.casefold():
            raise ValidationError({"referred_email": "You cannot refer your own email address."})
        if User.objects.filter(email__iexact=email).exists():
            raise ValidationError({"referred_email": "This email already belongs to an account."})
        existing = Referral.objects.filter(referrer_user_id=request.user.pk, referred_email__iexact=email).first()
        if existing:
            return Response({
                "id": existing.pk,
                "referral_code": existing.referral_code,
                "status": existing.status,
            }, status=status.HTTP_200_OK)
        if Referral.objects.filter(referred_email__iexact=email).exclude(status="rejected").exists():
            raise ValidationError({"referred_email": "This email is already associated with an active referral."})
        item = Referral.objects.create(
            referrer_user_id=request.user.pk,
            referred_email=email,
            source="student_portal",
        )
        return Response({
            "id": item.pk,
            "referral_code": item.referral_code,
            "referred_email": item.referred_email,
            "status": item.status,
            "created_at": item.created_at,
        }, status=status.HTTP_201_CREATED)



class RewardTierSerializer(serializers.ModelSerializer):
    class Meta:
        model = RewardTier
        fields = "__all__"
        read_only_fields = ("id", "created_by_id", "created_at", "updated_at")

    def validate_code(self, value):
        return value.strip().lower()

    def validate_minimum_stars(self, value):
        queryset = RewardTier.objects.filter(minimum_stars=value)
        if self.instance:
            queryset = queryset.exclude(pk=self.instance.pk)
        if queryset.exists():
            raise ValidationError("Another reward tier already uses this star threshold.")
        return value


class RewardTierViewSet(viewsets.ModelViewSet):
    queryset = RewardTier.objects.all()
    serializer_class = RewardTierSerializer
    permission_classes = (IsAuthenticated,)

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        permission_code = "rewards.tiers.read" if request.method in ("GET", "HEAD", "OPTIONS") else "rewards.tiers.manage"
        _require_code(request.user, permission_code)

    def perform_create(self, serializer):
        serializer.save(created_by_id=self.request.user.pk)
        _audit_workflow_action(
            self.request, "REWARD_TIER_CREATED", "rewards", "RewardTier",
            serializer.instance.pk,
            {"code": serializer.instance.code, "minimum_stars": serializer.instance.minimum_stars},
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        _audit_workflow_action(
            self.request, "REWARD_TIER_UPDATED", "rewards", "RewardTier",
            instance.pk,
            {"code": instance.code, "minimum_stars": instance.minimum_stars, "is_active": instance.is_active},
        )

    def perform_destroy(self, instance):
        _audit_workflow_action(
            self.request, "REWARD_TIER_DELETED", "rewards", "RewardTier",
            instance.pk, {"code": instance.code},
        )
        instance.delete()



class QuizStarRewardRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuizStarRewardRule
        fields = "__all__"
        read_only_fields = ("id", "created_by_id", "created_at", "updated_at")

    def validate_quiz_id(self, value):
        from apps.staff.models import Quiz
        if not Quiz.objects.filter(pk=value).exists():
            raise ValidationError("The selected quiz does not exist.")
        return value

    def validate_minimum_percentage(self, value):
        if value < 0 or value > 100:
            raise ValidationError("Minimum percentage must be between 0 and 100.")
        return value

    def validate_stars_awarded(self, value):
        if value <= 0:
            raise ValidationError("Quiz star rewards must be greater than zero.")
        return value


class QuizStarRewardRuleViewSet(viewsets.ModelViewSet):
    queryset = QuizStarRewardRule.objects.all()
    serializer_class = QuizStarRewardRuleSerializer
    permission_classes = (IsAuthenticated,)

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        _require_code(request.user, "quizzes.rewards.manage")

    def perform_create(self, serializer):
        serializer.save(created_by_id=self.request.user.pk)
        _audit_workflow_action(
            self.request, "QUIZ_STAR_REWARD_RULE_CREATED", "rewards",
            "QuizStarRewardRule", serializer.instance.pk,
            {"quiz_id": serializer.instance.quiz_id, "stars_awarded": serializer.instance.stars_awarded},
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        _audit_workflow_action(
            self.request, "QUIZ_STAR_REWARD_RULE_UPDATED", "rewards",
            "QuizStarRewardRule", instance.pk,
            {"quiz_id": instance.quiz_id, "stars_awarded": instance.stars_awarded, "is_active": instance.is_active},
        )

    def perform_destroy(self, instance):
        _audit_workflow_action(
            self.request, "QUIZ_STAR_REWARD_RULE_DELETED", "rewards",
            "QuizStarRewardRule", instance.pk, {"quiz_id": instance.quiz_id},
        )
        instance.delete()


class StudentRewardStatusView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if is_staff_or_admin_user(request.user) or not StudentProfile.objects.filter(user_id=request.user.pk, status="active").exists():
            raise PermissionDenied("Only active students can access reward tiers.")
        balance = StarTransaction.objects.filter(student_user_id=request.user.pk).aggregate(total=Sum("points_delta"))["total"] or 0
        current = RewardTier.objects.filter(is_active=True, minimum_stars__lte=balance).order_by("-minimum_stars", "sort_order").first()
        next_tier = RewardTier.objects.filter(is_active=True, minimum_stars__gt=balance).order_by("minimum_stars", "sort_order").first()

        def serialize_tier(tier):
            if not tier:
                return None
            return {
                "id": tier.pk,
                "code": tier.code,
                "name": tier.name,
                "minimum_stars": tier.minimum_stars,
                "benefits": tier.benefits,
            }

        return Response({
            "star_balance": balance,
            "is_premium": bool(current and current.minimum_stars > 0),
            "current_tier": serialize_tier(current),
            "next_tier": serialize_tier(next_tier),
            "stars_to_next_tier": max(0, next_tier.minimum_stars - balance) if next_tier else 0,
        })


class StudentStarsView(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        transactions = StarTransaction.objects.filter(student_user_id=request.user.pk)
        balance = transactions.aggregate(total=Sum("points_delta"))["total"] or 0
        return Response({
            "balance": balance,
            "transactions": [
                {
                    "id": item.pk,
                    "points_delta": item.points_delta,
                    "transaction_type": item.transaction_type,
                    "source": item.source,
                    "source_reference": item.source_reference,
                    "description": item.description,
                    "created_at": item.created_at,
                }
                for item in transactions[:100]
            ],
        })


class StaffAwardStarsView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        _require_code(request.user, "rewards.award")
        student_id = request.data.get("student_user_id")
        try:
            points = int(request.data.get("points_delta", 0))
        except (TypeError, ValueError):
            raise ValidationError({"points_delta": "A whole-number points amount is required."})
        if points <= 0:
            raise ValidationError({"points_delta": "Awarded stars must be greater than zero."})
        student = User.objects.filter(pk=student_id, is_active=True).first()
        if not student or is_staff_or_admin_user(student) or not StudentProfile.objects.filter(user_id=student.pk, status="active").exists():
            raise ValidationError({"student_user_id": "The active student account does not exist."})
        key = str(request.data.get("idempotency_key", "")).strip()
        if not key:
            raise ValidationError({"idempotency_key": "A unique idempotency key is required."})
        created = True
        try:
            item = StarTransaction.objects.create(
                student_user_id=student_id,
                points_delta=points,
                transaction_type="earned",
                source=str(request.data.get("source", "staff_award"))[:80],
                source_reference=str(request.data.get("source_reference", ""))[:120],
                idempotency_key=key,
                description=str(request.data.get("description", ""))[:255],
                created_by_id=request.user.pk,
            )
        except IntegrityError:
            created = False
            item = StarTransaction.objects.filter(idempotency_key=key).first()
            if not item:
                raise
            if item.student_user_id != int(student_id) or item.points_delta != points:
                raise ValidationError({"idempotency_key": "This key was already used for a different reward."})
        if created:
            Notification.objects.create(
                user_id=item.student_user_id,
                title="You earned stars!",
                message=f"{item.points_delta} stars have been added to your rewards balance.",
                notification_type="rewards",
                reference_type="star_transaction",
                reference_id=item.pk,
            )
            _audit_workflow_action(request, "STARS_AWARDED", "rewards", "StarTransaction", item.pk, {"student_user_id": item.student_user_id, "points_delta": item.points_delta, "source": item.source})
        return Response({"id": item.pk, "student_user_id": item.student_user_id, "points_delta": item.points_delta}, status=status.HTTP_201_CREATED)
