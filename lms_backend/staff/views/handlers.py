from django.utils import timezone
from django.db import transaction
from django.db.models import Avg, Max, Q
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from admin.models import Assignment, AssignmentGrade, AssignmentSubmission, Course, CourseEnrollment, CourseReview, CourseStaff, Lesson, LiveSession, QueryReply, Quiz, QuizOption, QuizQuestion, StudentCourseProgress, StudentQuery, User
from admin.permissions.roles import IsAdminOrStaff, IsAdminRole, IsStaffRole
from admin.serializers.api import CourseEnrollmentSerializer, CourseSerializer, QuizOptionSerializer, QuizQuestionSerializer
from admin.views.quiz_questions import QuizQuestionsActionMixin
from admin.views.zoom import ZoomLiveSessionActionMixin, create_zoom_meeting_for_session, is_zoom_configured
from ..serializers import StaffAssignmentSerializer, StaffCourseSerializer, StaffGradeSerializer, StaffLessonSerializer, StaffLiveSessionSerializer, StaffQuerySerializer, StaffQuizSerializer, StaffStudentSerializer, StaffSubmissionSerializer

def assigned_course_ids(user):
    return CourseStaff.objects.filter(staff=user).values_list("course_id", flat=True)

class StaffBaseViewSet(viewsets.ModelViewSet):
    permission_classes = (permissions.IsAuthenticated, IsStaffRole)

class StaffCourseViewSet(StaffBaseViewSet):
    serializer_class = CourseSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        return Course.objects.all().order_by("-id")

class StaffLessonViewSet(StaffBaseViewSet):
    serializer_class = StaffLessonSerializer
    permission_classes = (permissions.IsAuthenticated, IsAdminOrStaff)

    def _is_admin(self, user):
        return bool(user.is_superuser or getattr(user, "role", None) == User.Role.ADMIN)

    def get_queryset(self):
        qs = Lesson.objects.select_related("section", "section__course", "video")
        if not self._is_admin(self.request.user):
            qs = qs.filter(section__course_id__in=assigned_course_ids(self.request.user))

        course_param = (self.request.query_params.get("course") or self.request.query_params.get("course_id") or "").strip()
        if course_param:
            try:
                qs = qs.filter(section__course_id=int(course_param))
            except ValueError:
                raise ValidationError({"course": "Course ID must be an integer."})

        section_param = (self.request.query_params.get("section") or self.request.query_params.get("section_id") or "").strip()
        if section_param:
            try:
                qs = qs.filter(section_id=int(section_param))
            except ValueError:
                raise ValidationError({"section": "Section ID must be an integer."})

        return qs.order_by("section_id", "position", "id")

    def perform_create(self, serializer):
        section = serializer.validated_data["section"]
        if not self._is_admin(self.request.user) and not CourseStaff.objects.filter(staff=self.request.user, course=section.course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        position = serializer.validated_data.get("position")
        if position is None or Lesson.objects.filter(section=section, position=position).exists():
            max_pos = Lesson.objects.filter(section=section).aggregate(max_p=Max("position"))["max_p"]
            position = 0 if max_pos is None else max_pos + 1
        serializer.save(position=position)

    def perform_update(self, serializer):
        section = serializer.validated_data.get("section", serializer.instance.section)
        if not self._is_admin(self.request.user) and not CourseStaff.objects.filter(staff=self.request.user, course=section.course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        position = serializer.validated_data.get("position", serializer.instance.position)
        if Lesson.objects.filter(section=section, position=position).exclude(pk=serializer.instance.pk).exists():
            raise ValidationError({"position": "Another lesson in this section already uses this position."})
        serializer.save()

    def perform_destroy(self, instance):
        if not self._is_admin(self.request.user) and not CourseStaff.objects.filter(staff=self.request.user, course=instance.section.course).exists():
            raise PermissionDenied("You are not assigned to this course.")
        instance.delete()

class StaffQuizViewSet(QuizQuestionsActionMixin, StaffBaseViewSet):
    serializer_class = StaffQuizSerializer
    def get_queryset(self):
        return Quiz.objects.all().order_by("-id")
    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class StaffQuizQuestionViewSet(StaffBaseViewSet):
    serializer_class = QuizQuestionSerializer
    queryset = QuizQuestion.objects.all().order_by("quiz_id", "position", "id")


class StaffQuizOptionViewSet(StaffBaseViewSet):
    serializer_class = QuizOptionSerializer
    queryset = QuizOption.objects.all().order_by("question_id", "position", "id")


class StaffAssignmentViewSet(StaffBaseViewSet):
    serializer_class = StaffAssignmentSerializer
    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.IsAuthenticated(), IsAdminOrStaff()]
        return [permissions.IsAuthenticated(), IsAdminRole()]
    def get_queryset(self):
        return Assignment.objects.all().order_by("-id")
    def perform_create(self, serializer):
        serializer.save(assigned_by=self.request.user)

class StaffSubmissionViewSet(StaffBaseViewSet):
    serializer_class = StaffSubmissionSerializer
    http_method_names = ("get", "head", "options")
    def get_queryset(self):
        qs = AssignmentSubmission.objects.select_related("student", "assignment").order_by("-id")
        u = self.request.user
        if not (u.is_superuser or getattr(u, "role", "") == "admin"):
            enrolled_ids = CourseEnrollment.objects.filter(enrolled_by=u).values_list("student_id", flat=True)
            qs = qs.filter(Q(student__created_by=u) | Q(student_id__in=enrolled_ids))
        return qs

class StaffGradeViewSet(StaffBaseViewSet):
    serializer_class = StaffGradeSerializer
    def get_queryset(self):
        qs = AssignmentGrade.objects.all().order_by("-id")
        u = self.request.user
        if not (u.is_superuser or getattr(u, "role", "") == "admin"):
            enrolled_ids = CourseEnrollment.objects.filter(enrolled_by=u).values_list("student_id", flat=True)
            qs = qs.filter(Q(submission__student__created_by=u) | Q(submission__student_id__in=enrolled_ids))
        return qs
    def perform_create(self, serializer):
        serializer.save(graded_by=self.request.user)
    def perform_update(self, serializer):
        serializer.save(graded_by=self.request.user)

class StaffStudentList(generics.ListAPIView):
    serializer_class = StaffStudentSerializer
    permission_classes = (permissions.IsAuthenticated, IsStaffRole)
    def get_queryset(self):
        qs = User.objects.filter(role=User.Role.STUDENT)
        u = self.request.user
        if not (u.is_superuser or getattr(u, "role", "") == "admin"):
            qs = qs.filter(created_by=u)
        return qs.order_by("id")


class StaffEnrollmentViewSet(StaffBaseViewSet):
    serializer_class = CourseEnrollmentSerializer

    def get_queryset(self):
        qs = CourseEnrollment.objects.select_related("student", "course", "enrolled_by").order_by("-id")
        u = self.request.user
        if not (u.is_superuser or getattr(u, "role", "") == "admin"):
            qs = qs.filter(Q(enrolled_by=u) | Q(student__created_by=u))
        return qs

    def perform_create(self, serializer):
        serializer.save(enrolled_by=self.request.user)


class StaffStudentPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 100


class StaffStudentProfileViewSet(viewsets.ViewSet):
    permission_classes = (permissions.IsAuthenticated, IsAdminOrStaff)

    def _serialize_student(self, student, enrollments_by_student, progress_by_student, enrollment_details_by_student=None):
        full_name = f"{student.first_name or ''} {student.last_name or ''}".strip() or student.username or student.email
        return {
            "id": student.id,
            "name": full_name,
            "user_name": full_name,
            "email": student.email,
            "user_email": student.email,
            "avatar": student.avatar_url or None,
            "profile_image": student.avatar_url or None,
            "enrolled_courses": enrollments_by_student.get(student.id, []),
            "assigned_courses": (enrollment_details_by_student or {}).get(student.id, []),
            "progress_average": round(progress_by_student.get(student.id, 0)),
            "last_active": student.last_login.strftime("%b %d, %Y") if student.last_login else "Never",
            "created_at": student.date_joined.isoformat() if student.date_joined else None,
            "created_date": student.date_joined.strftime("%b %d, %Y") if student.date_joined else "—",
            "status": "active" if student.is_active else "inactive",
        }

    def list(self, request):
        is_admin = request.user.is_superuser or getattr(request.user, "role", "") == "admin"
        base_students = User.objects.filter(role=User.Role.STUDENT)
        if not is_admin:
            base_students = base_students.filter(created_by=request.user)

        qs = base_students.order_by("-id")
        search = (request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(first_name__icontains=search)
                | Q(last_name__icontains=search)
                | Q(email__icontains=search)
                | Q(username__icontains=search)
            )
        status_filter = (request.query_params.get("status") or "").strip().lower()
        if status_filter == "active":
            qs = qs.filter(is_active=True)
        elif status_filter == "inactive":
            qs = qs.filter(is_active=False)

        active_count = base_students.filter(is_active=True).count()
        student_ids = list(base_students.values_list("id", flat=True))
        course_enrollment_count = CourseEnrollment.objects.filter(
            student_id__in=student_ids,
            status__in=[CourseEnrollment.Status.ACTIVE, CourseEnrollment.Status.COMPLETED],
        ).count()
        avg_prog = StudentCourseProgress.objects.filter(student_id__in=student_ids).aggregate(avg=Avg("progress_percent")).get("avg") or 0

        paginator = StaffStudentPagination()
        page = paginator.paginate_queryset(qs, request)
        page_ids = [s.id for s in page]

        progress_by_student_course = {}
        progress_totals = {}
        for row in StudentCourseProgress.objects.filter(student_id__in=page_ids).values("student_id", "course_id", "progress_percent"):
            pct = float(row["progress_percent"] or 0)
            progress_by_student_course[(row["student_id"], row["course_id"])] = pct
            progress_totals.setdefault(row["student_id"], []).append(pct)

        progress_by_student = {
            sid: sum(vals) / len(vals) for sid, vals in progress_totals.items() if vals
        }

        enrollments_by_student = {}
        enrollment_details_by_student = {}
        for e in CourseEnrollment.objects.filter(
            student_id__in=page_ids,
            status__in=[CourseEnrollment.Status.ACTIVE, CourseEnrollment.Status.COMPLETED],
        ).select_related("course", "enrolled_by").order_by("-enrolled_at", "-id"):
            enrollments_by_student.setdefault(e.student_id, []).append(e.course.title)
            enrolled_by = e.enrolled_by
            enrolled_by_name = (
                ((enrolled_by.get_full_name() or "").strip() or enrolled_by.username or enrolled_by.email)
                if enrolled_by
                else "—"
            )
            enrollment_details_by_student.setdefault(e.student_id, []).append({
                "id": e.id,
                "course_id": e.course_id,
                "course_title": e.course.title,
                "status": e.status,
                "enrolled_at": e.enrolled_at.strftime("%b %d, %Y") if e.enrolled_at else "—",
                "enrolled_by_name": enrolled_by_name,
                "progress_percent": round(progress_by_student_course.get((e.student_id, e.course_id), 0)),
            })

        results = [
            self._serialize_student(s, enrollments_by_student, progress_by_student, enrollment_details_by_student)
            for s in page
        ]
        response = paginator.get_paginated_response(results)
        response.data["stats"] = {
            "active_count": active_count,
            "course_enrollment_count": course_enrollment_count,
            "average_progress": round(float(avg_prog)),
        }
        return response

    @action(detail=False, methods=["post"], url_path="create-student")
    def create_student(self, request):
        data = request.data
        email = (data.get("email") or "").strip().lower()
        password = data.get("password") or ""
        first_name = (data.get("first_name") or "").strip()
        last_name = (data.get("last_name") or "").strip()
        if not email or not password:
            return Response({"error": "Email and password are required."}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email__iexact=email).exists():
            return Response({"error": "A user with this email already exists."}, status=status.HTTP_400_BAD_REQUEST)

        username = (data.get("username") or "").strip() or email.split("@")[0]
        base_username = username
        suffix = 1
        while User.objects.filter(username__iexact=username).exists():
            username = f"{base_username}_{suffix}"
            suffix += 1

        is_active = (data.get("status") or "active").strip().lower() != "inactive"
        enrolled_courses = []

        with transaction.atomic():
            student = User(
                username=username,
                email=email,
                first_name=first_name,
                last_name=last_name,
                phone_number=(data.get("phone") or "").strip(),
                role=User.Role.STUDENT,
                is_active=is_active,
                created_by=request.user,
            )
            student.set_password(password)
            student.save()

            course_id = data.get("course_id")
            if course_id:
                course = Course.objects.filter(id=course_id).first()
                if course:
                    CourseEnrollment.objects.get_or_create(
                        student=student,
                        course=course,
                        defaults={"status": CourseEnrollment.Status.ACTIVE, "enrolled_by": request.user},
                    )
                    enrolled_courses.append(course.title)

        return Response(
            self._serialize_student(student, {student.id: enrolled_courses}, {}),
            status=status.HTTP_201_CREATED,
        )

class StaffLiveSessionViewSet(ZoomLiveSessionActionMixin, StaffBaseViewSet):
    serializer_class = StaffLiveSessionSerializer
    def get_queryset(self):
        return LiveSession.objects.all().order_by("-starts_at", "-id")
    def perform_create(self, serializer):
        session = serializer.save(host=self.request.user)
        if not session.join_url and is_zoom_configured():
            try:
                create_zoom_meeting_for_session(session)
            except Exception:
                pass

class StaffQueryViewSet(StaffBaseViewSet):
    serializer_class = StaffQuerySerializer
    def get_queryset(self):
        return StudentQuery.objects.select_related("student", "course").prefetch_related("replies__author").order_by("-id")
    def perform_create(self, serializer):
        serializer.save(student=self.request.user)
    def perform_update(self, serializer):
        serializer.save(assigned_to=self.request.user)

    @action(detail=True, methods=["post"], url_path="reply")
    def reply(self, request, pk=None):
        query = self.get_object()
        message = (request.data.get("comment") or request.data.get("message") or "").strip()
        if not message:
            return Response({"error": "Reply message is required."}, status=status.HTTP_400_BAD_REQUEST)
        reply_obj = QueryReply.objects.create(query=query, author=request.user, message=message)
        author_name = (request.user.get_full_name() or "").strip() or request.user.username or request.user.email
        return Response(
            {
                "id": reply_obj.id,
                "author_name": author_name,
                "comment": reply_obj.message,
                "created_at": reply_obj.created_at.isoformat() if reply_obj.created_at else "",
            },
            status=status.HTTP_201_CREATED,
        )

@api_view(("GET",))
@permission_classes((permissions.IsAuthenticated, IsStaffRole))
def dashboard(request):
    from datetime import date
    from django.db.models import Avg
    from admin.models import CourseSection

    period_raw = (request.query_params.get("period") or "12m").strip().lower()
    months_count = 6 if period_raw == "6m" else 12

    is_admin = request.user.is_superuser or getattr(request.user, "role", "") == "admin"
    all_courses = list(Course.objects.all().order_by("-id"))
    students_qs = User.objects.filter(role=User.Role.STUDENT)
    enrollments_qs = CourseEnrollment.objects.select_related("student", "course")
    if not is_admin:
        students_qs = students_qs.filter(created_by=request.user)
        enrollments_qs = enrollments_qs.filter(Q(enrolled_by=request.user) | Q(student__created_by=request.user)).distinct()
    all_students = list(students_qs.order_by("-id"))
    all_enrollments = list(enrollments_qs)
    now = timezone.now()
    all_live_sessions = list(
        LiveSession.objects.select_related("course")
        .filter(Q(status=LiveSession.Status.LIVE) | Q(ends_at__gte=now) | Q(starts_at__gte=now))
        .exclude(status__in=[LiveSession.Status.CANCELLED, LiveSession.Status.COMPLETED])
        .order_by("starts_at", "id")[:20]
    )

    total_courses = len(all_courses)
    total_modules = CourseSection.objects.count()
    active_enrollments = [e for e in all_enrollments if e.status != CourseEnrollment.Status.CANCELLED]
    total_students = len(all_students)

    # Progress lookup
    progress_by_student = {}
    for row in StudentCourseProgress.objects.values("student_id").annotate(avg=Avg("progress_percent")):
        progress_by_student[row["student_id"]] = float(row["avg"] or 0)

    # Enrollments by student & course
    courses_by_student = {}
    enroll_count_by_course = {}
    for e in active_enrollments:
        courses_by_student.setdefault(e.student_id, []).append(e.course.title)
        enroll_count_by_course[e.course_id] = enroll_count_by_course.get(e.course_id, 0) + 1

    # Monthly analytics
    today = timezone.now().date()
    monthly_data = []
    for offset in range(months_count - 1, -1, -1):
        m_total = (today.year * 12 + (today.month - 1)) - offset
        yr, mo = divmod(m_total, 12)
        mo += 1
        dt = date(yr, mo, 1)
        month_enrolls = [
            e for e in active_enrollments
            if e.enrolled_at and e.enrolled_at.year == yr and e.enrolled_at.month == mo
        ]
        completed_in_month = sum(1 for e in month_enrolls if e.status == CourseEnrollment.Status.COMPLETED)
        comp_rate = round((completed_in_month / len(month_enrolls)) * 100) if month_enrolls else 0
        top_course_title = month_enrolls[0].course.title if month_enrolls else (all_courses[0].title if all_courses else "N/A")
        monthly_data.append({
            "month": dt.strftime("%B"),
            "shortMonth": dt.strftime("%b"),
            "year": yr,
            "enrollments": len(month_enrolls),
            "revenue": 0,
            "completionRate": comp_rate,
            "activeLearners": len({e.student_id for e in month_enrolls}),
            "growth": 0,
            "topCourse": top_course_title,
        })

    total_enr_period = sum(m["enrollments"] for m in monthly_data)
    peak_entry = max(monthly_data, key=lambda m: m["enrollments"], default=None)
    avg_comp = round(sum(m["completionRate"] for m in monthly_data) / len(monthly_data)) if monthly_data else 0

    # Clients
    clients = []
    high_performers = 0
    for s in all_students:
        prog = round(progress_by_student.get(s.id, 0))
        if prog >= 75:
            high_performers += 1
        c_list = courses_by_student.get(s.id, [])
        full_name = (s.get_full_name() or "").strip() or s.username or s.email
        clients.append({
            "id": s.id,
            "name": full_name,
            "email": s.email,
            "avatar": s.avatar_url or None,
            "organization": "Individual",
            "clientType": "Individual",
            "enrolledCourses": c_list,
            "progress": prog,
            "lastActive": s.last_login.strftime("%b %d, %Y") if s.last_login else "Never",
            "status": "completed" if prog >= 100 else ("on_track" if s.is_active else "needs_attention"),
            "coursesCount": len(c_list),
            "phone": s.phone_number or "",
        })

    avg_client_prog = round(sum(c["progress"] for c in clients) / len(clients)) if clients else 0

    # Courses & Ratings
    reviews_qs = CourseReview.objects.filter(is_approved=True)
    if not is_admin:
        enrolled_student_ids = CourseEnrollment.objects.filter(enrolled_by=request.user).values_list("student_id", flat=True)
        assigned_course_ids_list = CourseStaff.objects.filter(staff=request.user).values_list("course_id", flat=True)
        reviews_qs = reviews_qs.filter(
            Q(course_id__in=assigned_course_ids_list)
            | Q(course__created_by=request.user)
            | Q(student__created_by=request.user)
            | Q(student_id__in=enrolled_student_ids)
        ).distinct()
    total_reviews = reviews_qs.count()
    avg_rating_val = reviews_qs.aggregate(avg=Avg("rating")).get("avg")
    avg_rating_str = f"{float(avg_rating_val):.1f}" if avg_rating_val else "0.0"
    rating_by_course = {
        row["course_id"]: round(float(row["avg"] or 0), 1)
        for row in reviews_qs.values("course_id").annotate(avg=Avg("rating"))
    }
    courses_payload = []
    for c in CourseSerializer(all_courses, many=True).data:
        c["students_count"] = enroll_count_by_course.get(c["id"], 0)
        c["rating"] = rating_by_course.get(c["id"], 0)
        courses_payload.append(c)

    # Live classes
    live_classes_payload = [
        {
            "id": ls.id,
            "title": ls.title,
            "course": ls.course_id,
            "course_id": ls.course_id,
            "course_title": ls.course.title if ls.course else "General",
            "scheduled_start": ls.starts_at.isoformat() if ls.starts_at else "",
            "scheduled_end": ls.ends_at.isoformat() if ls.ends_at else "",
            "meeting_url": ls.join_url or "",
            "status": ls.status,
        }
        for ls in all_live_sessions
    ]

    prev_m = monthly_data[-2]["enrollments"] if len(monthly_data) >= 2 else 0
    curr_m = monthly_data[-1]["enrollments"] if monthly_data else 0
    growth_rate = round(((curr_m - prev_m) / prev_m) * 100) if prev_m > 0 else (100 if curr_m > 0 else 0)

    return Response({
        "kpis": {
            "totalRevenue": 0,
            "totalStudents": total_students,
            "totalCourses": total_courses,
            "totalModules": total_modules,
            "avgRating": avg_rating_str,
            "totalReviews": total_reviews,
            "growthRate": growth_rate,
        },
        "monthly_analytics": {
            "period": "6m" if months_count == 6 else "12m",
            "monthly_data": monthly_data,
            "summary": {
                "total_enrollments": total_enr_period,
                "total_revenue": 0,
                "avg_completion_rate": avg_comp,
                "peak_month": peak_entry["shortMonth"] if peak_entry else "N/A",
                "avg_monthly_enrollments": round(total_enr_period / months_count, 1) if months_count else 0,
                "avg_monthly_revenue": 0,
                "forecast_growth": 0,
            },
        },
        "clients": clients,
        "client_stats": {
            "total": len(clients),
            "enterpriseCount": 0,
            "avgProgress": avg_client_prog,
            "highPerformers": high_performers,
        },
        "courses": courses_payload,
        "live_classes": live_classes_payload,
    })
