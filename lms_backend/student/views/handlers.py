from django.db import transaction
from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from admin.models import Assignment, AssignmentSubmission, Certificate, Course, CourseEnrollment, Lesson, LessonProgress, LiveSession, Quiz, QuizAnswer, QuizAttempt, QuizOption, Referral, Request, RequestType, RewardTransaction, StudentCourseProgress, StudentQuery, QueryReply
from admin.permissions.roles import IsStudentRole
from admin.services.reward_service import award_learning_stars
from admin.serializers.api import StudentCourseSerializer, StudentLessonSerializer, StudentQuizSerializer
from admin.views.governance_engagement import CertificateActionMixin, issue_certificate_for_completed_course, sync_student_certificates
from ..serializers import AssignmentSerializer, CertificateSerializer, EnrollmentSerializer, LiveSessionSerializer, ProgressSerializer, QuerySerializer, ReferralSerializer, RewardSerializer, StudentProfileSerializer, SubmissionSerializer, QuizAttemptSerializer

def enrolled_course_ids(user):
    return CourseEnrollment.objects.filter(
        student=user,
        status__in=[CourseEnrollment.Status.ACTIVE, CourseEnrollment.Status.COMPLETED],
    ).values_list("course_id", flat=True)


class StudentBaseViewSet(viewsets.ModelViewSet):
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)

class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = StudentProfileSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_object(self):
        return self.request.user

class CourseCatalogView(generics.ListAPIView):
    serializer_class = StudentCourseSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_queryset(self):
        return Course.objects.filter(status=Course.Status.PUBLISHED).order_by("-id")

class EnrollmentRequestView(APIView):
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)

    def post(self, request):
        course_id = request.data.get("course_id")
        message = str(request.data.get("message") or "").strip()
        if not course_id:
            return Response({"detail": "Course is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            course = Course.objects.get(pk=course_id, status=Course.Status.PUBLISHED)
        except (Course.DoesNotExist, ValueError, TypeError):
            return Response({"detail": "Course not found or unavailable."}, status=status.HTTP_404_NOT_FOUND)

        if CourseEnrollment.objects.filter(
            student=request.user,
            course=course,
            status__in=[CourseEnrollment.Status.ACTIVE, CourseEnrollment.Status.COMPLETED],
        ).exists():
            return Response({"detail": "You are already enrolled in this course."}, status=status.HTTP_409_CONFLICT)

        request_type, _ = RequestType.objects.get_or_create(
            code="course-enrollment",
            defaults={"name": "Course enrollment", "description": "Student request to enroll in a course."},
        )
        existing = Request.objects.filter(
            requester=request.user,
            request_type=request_type,
            metadata__course_id=course.id,
            status__in=[Request.Status.OPEN, Request.Status.IN_REVIEW],
        ).first()
        if existing:
            return Response({
                "id": existing.id,
                "status": existing.status,
                "detail": "You already have a pending request for this course.",
            }, status=status.HTTP_200_OK)

        enrollment_request = Request.objects.create(
            requester=request.user,
            request_type=request_type,
            subject=f"Enrollment request: {course.title}",
            description=message or f"I would like to request enrollment in {course.title}.",
            metadata={"course_id": course.id, "course_title": course.title},
        )
        return Response({
            "id": enrollment_request.id,
            "status": enrollment_request.status,
            "detail": "Your enrollment request has been submitted.",
        }, status=status.HTTP_201_CREATED)


class EnrollmentViewSet(StudentBaseViewSet):
    serializer_class = EnrollmentSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        return CourseEnrollment.objects.filter(
            student=self.request.user,
            status__in=[CourseEnrollment.Status.ACTIVE, CourseEnrollment.Status.COMPLETED],
        ).order_by("-enrolled_at", "-id")

class LessonViewSet(StudentBaseViewSet):
    serializer_class = StudentLessonSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        enrolled = enrolled_course_ids(self.request.user)
        return Lesson.objects.filter(section__course_id__in=enrolled, is_published=True, section__is_published=True, section__course__status=Course.Status.PUBLISHED).distinct().order_by("section_id", "position", "id")

class ProgressViewSet(StudentBaseViewSet):
    serializer_class = ProgressSerializer

    def get_queryset(self):
        return LessonProgress.objects.filter(student=self.request.user).order_by("-id")

    def perform_create(self, serializer):
        lesson = serializer.validated_data["lesson"]
        if lesson.id not in self.accessible_lesson_ids():
            raise PermissionDenied("You are not enrolled in this course or the lesson is unavailable.")
        serializer.save(student=self.request.user)

    def perform_update(self, serializer):
        lesson = serializer.validated_data.get("lesson", serializer.instance.lesson)
        if lesson.id not in self.accessible_lesson_ids():
            raise PermissionDenied("You are not enrolled in this course or the lesson is unavailable.")
        serializer.save()

    def accessible_lesson_ids(self):
        enrolled = enrolled_course_ids(self.request.user)
        return set(Lesson.objects.filter(section__course_id__in=enrolled, is_published=True, section__is_published=True).values_list("id", flat=True))

    def _sync_course_completion(self, user, course):
        total_lessons = Lesson.objects.filter(section__course=course, is_published=True, section__is_published=True).count()
        completed_lessons = LessonProgress.objects.filter(
            student=user,
            lesson__section__course=course,
            status=LessonProgress.Status.COMPLETED,
        ).count()
        new_progress = round((completed_lessons / total_lessons) * 100) if total_lessons else 0
        StudentCourseProgress.objects.update_or_create(
            student=user,
            course=course,
            defaults={"progress_percent": new_progress, "last_accessed_at": timezone.now()},
        )
        CourseEnrollment.objects.filter(student=user, course=course).exclude(
            status=CourseEnrollment.Status.CANCELLED
        ).update(
            status=CourseEnrollment.Status.COMPLETED if new_progress >= 100 else CourseEnrollment.Status.ACTIVE,
            completed_at=timezone.now() if new_progress >= 100 else None,
        )
        if new_progress >= 100:
            award_learning_stars(
                user=user,
                code="course_completed",
                reference=f"course:{course.id}",
                description=f"Completed course: {course.title}",
            )
            issue_certificate_for_completed_course(user, course)
        return new_progress

    @staticmethod
    def _safe_nonneg_int(val, cap=None):
        try:
            n = max(0, int(round(float(val))))
            return min(n, cap) if cap is not None else n
        except (TypeError, ValueError):
            return 0

    @action(detail=False, methods=["post"], url_path="track")
    def track(self, request):
        lesson_id = request.data.get("lesson_id")
        if not lesson_id:
            return Response({"error": "lesson_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        if int(lesson_id) not in self.accessible_lesson_ids():
            raise PermissionDenied("You are not enrolled in this course or the lesson is unavailable.")

        lesson = Lesson.objects.select_related("section__course").get(pk=lesson_id)
        duration_seconds = self._safe_nonneg_int(request.data.get("duration_seconds"), cap=86400)
        if duration_seconds > 0 and (not lesson.duration_seconds or lesson.duration_seconds <= 0):
            lesson.duration_seconds = duration_seconds
            lesson.save(update_fields=["duration_seconds"])

        prog, _ = LessonProgress.objects.get_or_create(
            student=request.user,
            lesson=lesson,
            defaults={"status": LessonProgress.Status.IN_PROGRESS, "started_at": timezone.now()},
        )
        delta = self._safe_nonneg_int(request.data.get("delta_seconds"), cap=120)
        if delta > 0:
            prog.watched_seconds = (prog.watched_seconds or 0) + delta
        if "last_position_seconds" in request.data and request.data.get("last_position_seconds") is not None:
            prog.last_position_seconds = self._safe_nonneg_int(request.data.get("last_position_seconds"), cap=86400)
        if not prog.started_at:
            prog.started_at = timezone.now()

        newly_completed = False
        if request.data.get("completed") and prog.status != LessonProgress.Status.COMPLETED:
            required_seconds = int((lesson.duration_seconds or 0) * 0.9 + 0.999)
            if (lesson.video_id or lesson.content_url) and required_seconds <= 0:
                raise ValidationError({"detail": "Video duration is not available yet. Play the lesson and try again."})
            if (lesson.video_id or lesson.content_url) and (prog.watched_seconds or 0) < required_seconds:
                raise ValidationError({
                    "detail": f"Watch at least 90% of this video before completing it. Watched {prog.watched_seconds or 0}s of {lesson.duration_seconds}s."
                })
            prog.status = LessonProgress.Status.COMPLETED
            prog.completed_at = timezone.now()
            newly_completed = True

        prog.save()

        course = lesson.section.course
        if newly_completed:
            award_learning_stars(
                user=request.user,
                code="lesson_completed",
                reference=f"lesson:{lesson.id}",
                description=f"Completed lesson: {lesson.title}",
            )
            new_progress = self._sync_course_completion(request.user, course)
        else:
            StudentCourseProgress.objects.update_or_create(
                student=request.user,
                course=course,
                defaults={"last_accessed_at": timezone.now()},
            )
            new_progress = None

        return Response({
            "lesson": lesson.id,
            "watched_seconds": prog.watched_seconds,
            "last_position_seconds": prog.last_position_seconds,
            "duration_seconds": lesson.duration_seconds,
            "completed": prog.status == LessonProgress.Status.COMPLETED,
            "newProgress": new_progress,
        })

    @action(detail=False, methods=["post"], url_path="toggle")
    def toggle(self, request):
        lesson_id = request.data.get("lesson_id")
        if not lesson_id:
            return Response({"error": "lesson_id is required."}, status=status.HTTP_400_BAD_REQUEST)
        if int(lesson_id) not in self.accessible_lesson_ids():
            raise PermissionDenied("You are not enrolled in this course or the lesson is unavailable.")
        lesson = Lesson.objects.select_related("section__course").get(pk=lesson_id)
        duration_seconds = self._safe_nonneg_int(request.data.get("duration_seconds"), cap=86400)
        if duration_seconds > 0 and (not lesson.duration_seconds or lesson.duration_seconds <= 0):
            lesson.duration_seconds = duration_seconds
            lesson.save(update_fields=["duration_seconds"])

        prog, _ = LessonProgress.objects.get_or_create(
            student=request.user,
            lesson=lesson,
            defaults={"status": LessonProgress.Status.IN_PROGRESS, "started_at": timezone.now()},
        )
        delta = self._safe_nonneg_int(request.data.get("delta_seconds"), cap=120)
        if delta > 0:
            prog.watched_seconds = (prog.watched_seconds or 0) + delta
        if "last_position_seconds" in request.data and request.data.get("last_position_seconds") is not None:
            prog.last_position_seconds = self._safe_nonneg_int(request.data.get("last_position_seconds"), cap=86400)

        if prog.status == LessonProgress.Status.COMPLETED:
            completed = True
        else:
            required_seconds = int((lesson.duration_seconds or 0) * 0.9 + 0.999)
            if (lesson.video_id or lesson.content_url) and required_seconds <= 0:
                raise ValidationError({"detail": "Video duration is not available yet. Play the lesson and try again."})
            if (lesson.video_id or lesson.content_url) and (prog.watched_seconds or 0) < required_seconds:
                raise ValidationError({
                    "detail": f"Watch at least 90% of this video before completing it. Watched {prog.watched_seconds or 0}s of {lesson.duration_seconds}s."
                })
            prog.status = LessonProgress.Status.COMPLETED
            prog.completed_at = timezone.now()
            completed = True
        prog.save()

        if completed:
            award_learning_stars(
                user=request.user,
                code="lesson_completed",
                reference=f"lesson:{lesson.id}",
                description=f"Completed lesson: {lesson.title}",
            )

        new_progress = self._sync_course_completion(request.user, lesson.section.course)
        return Response({
            "completed": completed,
            "newProgress": new_progress,
            "watched_seconds": prog.watched_seconds,
            "duration_seconds": lesson.duration_seconds,
        })

class QuizView(generics.ListAPIView):
    serializer_class = StudentQuizSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_queryset(self):
        enrolled = enrolled_course_ids(self.request.user)
        return Quiz.objects.filter(course_id__in=enrolled, is_published=True).order_by("-id")

class QuizAttemptViewSet(StudentBaseViewSet):
    serializer_class = QuizAttemptSerializer
    http_method_names = ("get", "post", "head", "options")
    def get_queryset(self):
        return QuizAttempt.objects.filter(student=self.request.user).prefetch_related("answers").order_by("-id")
    def perform_create(self, serializer):
        quiz = serializer.validated_data["quiz"]
        if not quiz.is_published or not CourseEnrollment.objects.filter(student=self.request.user, course=quiz.course, status__in=[CourseEnrollment.Status.ACTIVE, CourseEnrollment.Status.COMPLETED]).exists():
            raise PermissionDenied("An active course enrollment is required.")
        previous = QuizAttempt.objects.filter(quiz=quiz, student=self.request.user).count()
        if quiz.max_attempts and previous >= quiz.max_attempts:
            raise ValidationError("Maximum quiz attempts reached.")
        serializer.save(student=self.request.user, attempt_number=previous + 1)

class AssignmentView(generics.ListAPIView):
    serializer_class = AssignmentSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_queryset(self):
        enrolled = enrolled_course_ids(self.request.user)
        return Assignment.objects.filter(course_id__in=enrolled, is_published=True).order_by("-id")

class SubmissionViewSet(StudentBaseViewSet):
    serializer_class = SubmissionSerializer
    def get_queryset(self):
        return AssignmentSubmission.objects.select_related("assignment", "grade").filter(student=self.request.user).order_by("-id")
    def perform_create(self, serializer):
        assignment = serializer.validated_data["assignment"]
        if not assignment.is_published or not CourseEnrollment.objects.filter(student=self.request.user, course=assignment.course, status__in=[CourseEnrollment.Status.ACTIVE, CourseEnrollment.Status.COMPLETED]).exists():
            raise PermissionDenied("You do not have access to this assignment.")
        if assignment.due_at and timezone.now() > assignment.due_at and not assignment.allow_late_submission:
            raise ValidationError("The submission deadline has passed.")
        serializer.save(student=self.request.user)
    def perform_update(self, serializer):
        instance = serializer.instance
        assignment = serializer.validated_data.get("assignment", instance.assignment)
        if assignment.id != instance.assignment_id:
            raise PermissionDenied("Cannot reassign a submission to another assignment.")
        if instance.status == AssignmentSubmission.Status.GRADED:
            raise ValidationError("Graded submissions cannot be modified.")
        if assignment.due_at and timezone.now() > assignment.due_at and not assignment.allow_late_submission:
            raise ValidationError("The submission deadline has passed.")
        serializer.save()

class CertificateViewSet(CertificateActionMixin, StudentBaseViewSet):
    serializer_class = CertificateSerializer
    http_method_names = ("get", "post", "head", "options")
    def get_queryset(self):
        sync_student_certificates(self.request.user)
        return Certificate.objects.filter(student=self.request.user, revoked_at__isnull=True).select_related("student", "course").order_by("-issued_at", "-id")

class LiveSessionView(generics.ListAPIView):
    serializer_class = LiveSessionSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_queryset(self):
        enrolled = enrolled_course_ids(self.request.user)
        return LiveSession.objects.filter(course_id__in=enrolled).exclude(status=LiveSession.Status.CANCELLED).order_by("-starts_at", "-id")

class ReferralViewSet(StudentBaseViewSet):
    serializer_class = ReferralSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        return Referral.objects.filter(referrer=self.request.user).order_by("-id")

class RewardView(generics.ListAPIView):
    serializer_class = RewardSerializer
    permission_classes = (permissions.IsAuthenticated, IsStudentRole)
    def get_queryset(self):
        return RewardTransaction.objects.filter(user=self.request.user).order_by("-id")

class QueryViewSet(StudentBaseViewSet):
    serializer_class = QuerySerializer

    def get_queryset(self):
        queryset = StudentQuery.objects.filter(student=self.request.user).select_related(
            "course", "lesson", "assigned_to"
        ).prefetch_related("replies__author").order_by("-created_at", "-id")
        course_id = self.request.query_params.get("course")
        lesson_id = self.request.query_params.get("lesson")
        if course_id:
            queryset = queryset.filter(course_id=course_id)
        if lesson_id:
            queryset = queryset.filter(lesson_id=lesson_id)
        return queryset

    def perform_create(self, serializer):
        course = serializer.validated_data.get("course")
        lesson = serializer.validated_data.get("lesson")
        if not course:
            raise ValidationError({"course": "A course is required for lesson Q&A."})
        if not CourseEnrollment.objects.filter(
            student=self.request.user,
            course=course,
            status__in=[CourseEnrollment.Status.ACTIVE, CourseEnrollment.Status.COMPLETED],
        ).exists():
            raise PermissionDenied("You are not enrolled in this course.")
        if lesson and lesson.section.course_id != course.id:
            raise ValidationError({"lesson": "The selected lesson does not belong to this course."})
        serializer.save(student=self.request.user)

    @action(detail=True, methods=["post"], url_path="reply")
    def reply(self, request, pk=None):
        query = self.get_object()
        message = str(request.data.get("message") or "").strip()
        if not message:
            return Response({"detail": "Reply message is required."}, status=status.HTTP_400_BAD_REQUEST)
        if query.status in (StudentQuery.Status.RESOLVED, StudentQuery.Status.CLOSED):
            return Response({"detail": "This discussion is closed."}, status=status.HTTP_400_BAD_REQUEST)
        reply = QueryReply.objects.create(query=query, author=request.user, message=message)
        return Response(
            {
                "id": reply.id,
                "query": query.id,
                "author": request.user.id,
                "author_name": (request.user.get_full_name() or "").strip() or request.user.username or request.user.email,
                "author_role": "Student",
                "message": reply.message,
                "created_at": reply.created_at.isoformat() if reply.created_at else None,
            },
            status=status.HTTP_201_CREATED,
        )

@api_view(("GET",))
@permission_classes((permissions.IsAuthenticated, IsStudentRole))
def dashboard(request):
    from datetime import timedelta

    user = request.user
    enrollments = list(
        CourseEnrollment.objects.filter(
            student=user,
            status__in=[CourseEnrollment.Status.ACTIVE, CourseEnrollment.Status.COMPLETED],
        )
        .select_related("course")
        .order_by("-enrolled_at", "-id")
    )

    serialized_enrollments = []
    for enr in enrollments:
        enr_data = EnrollmentSerializer(enr).data
        enr_data["course_details"] = StudentCourseSerializer(enr.course).data
        serialized_enrollments.append(enr_data)

    total_enrolled = len(serialized_enrollments)
    completed_count = sum(1 for e in serialized_enrollments if (e.get("progress_percentage") or 0) >= 100)
    in_progress_count = max(0, total_enrolled - completed_count)
    avg_progress = (
        round(sum(e.get("progress_percentage") or 0 for e in serialized_enrollments) / total_enrolled)
        if total_enrolled > 0
        else 0
    )

    all_progress = list(LessonProgress.objects.filter(student=user).select_related("lesson"))
    completed_lessons_list = [lp for lp in all_progress if lp.status == LessonProgress.Status.COMPLETED]
    completed_lessons_count = len(completed_lessons_list)

    def _effective_seconds(lp):
        if lp.watched_seconds and lp.watched_seconds > 0:
            return lp.watched_seconds
        if lp.status == LessonProgress.Status.COMPLETED:
            dur = getattr(lp.lesson, "duration_seconds", 0) or 0
            return dur if dur > 0 else 1800
        return 0

    watched_seconds = sum(_effective_seconds(lp) for lp in all_progress)
    study_hours = round(watched_seconds / 3600, 1)

    today = timezone.now().date()
    weekly_activity = []
    weekly_seconds = 0
    for offset in range(6, -1, -1):
        day_dt = today - timedelta(days=offset)
        day_completed = sum(
            1 for lp in completed_lessons_list
            if lp.completed_at and lp.completed_at.date() == day_dt
        )
        day_watched = sum(
            _effective_seconds(lp)
            for lp in all_progress
            if (lp.completed_at or lp.updated_at) and (lp.completed_at or lp.updated_at).date() == day_dt
        )
        weekly_seconds += day_watched
        weekly_activity.append({
            "day": day_dt.strftime("%a"),
            "date": day_dt.isoformat(),
            "hours": round(day_watched / 3600, 2),
            "lessons_completed": day_completed,
        })

    enrolled_course_ids = [e.course_id for e in enrollments]
    now = timezone.now()
    upcoming_sessions = list(
        LiveSession.objects.filter(course_id__in=enrolled_course_ids)
        .filter(Q(status=LiveSession.Status.LIVE) | Q(ends_at__gte=now) | Q(starts_at__gte=now))
        .exclude(status__in=[LiveSession.Status.CANCELLED, LiveSession.Status.COMPLETED])
        .select_related("course")
        .order_by("starts_at")[:10]
    )
    upcoming_live_classes = [
        {
            "id": ls.id,
            "title": ls.title,
            "course": ls.course_id,
            "course_title": ls.course.title if ls.course else "Course",
            "scheduled_start": ls.starts_at.isoformat() if ls.starts_at else "",
            "scheduled_end": ls.ends_at.isoformat() if ls.ends_at else "",
            "meeting_url": ls.join_url or "",
            "status": ls.status,
            "is_registered": True,
        }
        for ls in upcoming_sessions
    ]

    from admin.views.governance_engagement import identity_proof_is_approved
    certs = CertificateSerializer(
        Certificate.objects.filter(student=user, revoked_at__isnull=True).order_by("-issued_at")
        if identity_proof_is_approved(user) else Certificate.objects.none(),
        many=True,
    ).data

    star_balance = RewardTransaction.objects.filter(user=user).aggregate(total=Sum("points")).get("total") or 0
    referrals_count = Referral.objects.filter(referrer=user).count()
    pending_queries = StudentQuery.objects.filter(student=user).exclude(status=StudentQuery.Status.CLOSED).count()

    recent_course = next(
        (e for e in serialized_enrollments if (e.get("progress_percentage") or 0) < 100),
        serialized_enrollments[0] if serialized_enrollments else None,
    )

    return Response({
        "user": StudentProfileSerializer(user).data,
        "stats": {
            "total_enrolled": total_enrolled,
            "in_progress": in_progress_count,
            "completed": completed_count,
            "certificates_count": len(certs),
            "live_classes_count": len(upcoming_live_classes),
            "average_progress": avg_progress,
            "completed_lessons_count": completed_lessons_count,
            "study_hours": study_hours,
            "streak_days": sum(1 for d in weekly_activity if d["lessons_completed"] > 0 or d["hours"] > 0),
            "weekly_study_hours": round(weekly_seconds / 3600, 1),
        },
        "weekly_activity": weekly_activity,
        "recent_course": recent_course,
        "enrollments": serialized_enrollments,
        "upcoming_live_classes": upcoming_live_classes,
        "certificates": certs,
        "pending_course_requests": pending_queries,
        "referrals_count": referrals_count,
        "star_balance": star_balance,
        "unread_notifications": 0,
        "reward_tier": None,
        "next_reward_tier": None,
        "stars_to_next_tier": 0,
    })


@api_view(("POST",))
@permission_classes((permissions.IsAuthenticated, IsStudentRole))
def submit_quiz(request, quiz_id):
    quiz = Quiz.objects.filter(pk=quiz_id, is_published=True).first()
    if not quiz or not CourseEnrollment.objects.filter(student=request.user, course=quiz.course, status__in=[CourseEnrollment.Status.ACTIVE, CourseEnrollment.Status.COMPLETED]).exists():
        raise PermissionDenied("An active course enrollment is required.")

    previous = QuizAttempt.objects.filter(quiz=quiz, student=request.user).count()
    if quiz.max_attempts and previous >= quiz.max_attempts:
        return Response({"error": "Maximum quiz attempts reached."}, status=status.HTTP_400_BAD_REQUEST)

    answers_map = request.data.get("answers") or {}
    questions = list(quiz.questions.prefetch_related("options").all())
    total_points = sum(float(q.points) for q in questions) or 0.0
    earned_points = 0.0
    correct_count = 0

    with transaction.atomic():
        attempt = QuizAttempt.objects.create(
            quiz=quiz,
            student=request.user,
            attempt_number=previous + 1,
            status=QuizAttempt.Status.GRADED,
            submitted_at=timezone.now(),
        )
        for q in questions:
            raw_choice = answers_map.get(str(q.id), answers_map.get(q.id))
            selected_ids = raw_choice if isinstance(raw_choice, list) else ([raw_choice] if raw_choice is not None else [])
            selected_opts = list(QuizOption.objects.filter(question=q, id__in=selected_ids))
            correct_ids = set(q.options.filter(is_correct=True).values_list("id", flat=True))
            is_correct = bool(correct_ids) and {o.id for o in selected_opts} == correct_ids
            awarded = float(q.points) if is_correct else 0.0
            if is_correct:
                earned_points += awarded
                correct_count += 1
            ans = QuizAnswer.objects.create(
                attempt=attempt,
                question=q,
                is_correct=is_correct,
                awarded_points=awarded,
            )
            if selected_opts:
                ans.selected_options.set(selected_opts)

        percentage = round((earned_points / total_points) * 100, 2) if total_points > 0 else 0.0
        attempt.score = earned_points
        attempt.percentage = percentage
        attempt.save(update_fields=["score", "percentage"])

        passed = percentage >= float(quiz.pass_percentage)

        # Quiz rewards are mutually exclusive: an excellent pass receives the
        # excellent reward only, not both the pass reward and excellent bonus.
        if passed and percentage >= 90:
            award_learning_stars(
                user=request.user,
                code="quiz_excellent",
                reference=f"quiz:{quiz.id}:excellent",
                description=f"Excellent quiz result (90%+): {quiz.title}",
            )
        elif passed:
            award_learning_stars(
                user=request.user,
                code="quiz_passed",
                reference=f"quiz:{quiz.id}:passed",
                description=f"Passed quiz: {quiz.title}",
            )

    return Response({
        "success": True,
        "attempt_id": attempt.id,
        "score": earned_points,
        "total_points": total_points,
        "percentage": percentage,
        "passed": passed,
        "total_questions": len(questions),
        "correct_count": correct_count,
    })
