from django.db.models import Q
from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied

from ..models import AttendanceRecord, AttendanceSession, StaffCourseAssignment
from ..serializers.attendance import AttendanceRecordSerializer, AttendanceSessionSerializer
from apps.roles_permissions.roles_permissions__mixins import RoleQuerySetMixin
from apps.roles_permissions.roles_permissions__permissions import (
    IsStaffOrAdminOrAuthenticatedReadOnly,
    is_admin_user,
    is_instructor_or_admin_user,
)
from apps.students.models import Enrollment


def _staff_course_ids(user):
    """Courses explicitly assigned to staff or owned by the legacy instructor."""
    assigned = StaffCourseAssignment.objects.filter(
        staff=user, status='active'
    ).values_list('course_id', flat=True)
    return assigned


def _can_manage_course(user, course):
    if not course:
        return False
    if course.instructor_id == user.id:
        return True
    return StaffCourseAssignment.objects.filter(
        staff=user, course=course, status='active'
    ).exists()


def _staff_session_scope(user, queryset):
    return queryset.filter(
        Q(instructor=user) |
        Q(live_class__course__instructor=user) |
        Q(live_class__course__staff_assignments__staff=user,
          live_class__course__staff_assignments__status='active')
    ).distinct()


class AttendanceSessionViewSet(viewsets.ModelViewSet):
    queryset = AttendanceSession.objects.all().select_related(
        'live_class', 'live_class__course', 'instructor'
    ).order_by('-session_date', '-id')
    serializer_class = AttendanceSessionSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]

    def get_queryset(self):
        user = self.request.user
        qs = AttendanceSession.objects.select_related(
            'live_class', 'live_class__course', 'instructor'
        )
        if is_admin_user(user):
            return qs.order_by('-session_date', '-id')
        if is_instructor_or_admin_user(user):
            return _staff_session_scope(user, qs).order_by('-session_date', '-id')
        return qs.filter(records__student=user).distinct().order_by('-session_date', '-id')

    def perform_create(self, serializer):
        user = self.request.user
        live_class = serializer.validated_data.get('live_class')
        if is_admin_user(user):
            serializer.save()
            return
        if not live_class or not _can_manage_course(user, live_class.course):
            raise PermissionDenied(
                'You can only create attendance sessions for courses assigned to you.'
            )
        serializer.save(instructor=user)

    def perform_update(self, serializer):
        user = self.request.user
        if is_admin_user(user):
            serializer.save()
            return
        live_class = serializer.validated_data.get(
            'live_class', serializer.instance.live_class
        )
        if not live_class or not _can_manage_course(user, live_class.course):
            raise PermissionDenied(
                'You can only update attendance sessions for courses assigned to you.'
            )
        serializer.save(instructor=user)


class AttendanceRecordViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = AttendanceRecord.objects.all().select_related(
        'attendance_session', 'attendance_session__live_class',
        'attendance_session__live_class__course', 'student'
    ).order_by('-marked_at', '-id')
    serializer_class = AttendanceRecordSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]
    user_field = 'student'

    def get_queryset(self):
        user = self.request.user
        qs = AttendanceRecord.objects.select_related(
            'attendance_session', 'attendance_session__live_class',
            'attendance_session__live_class__course', 'student'
        ).order_by('-marked_at', '-id')
        if is_admin_user(user):
            return qs
        if is_instructor_or_admin_user(user):
            return qs.filter(
                Q(attendance_session__instructor=user) |
                Q(attendance_session__live_class__course__instructor=user) |
                Q(attendance_session__live_class__course__staff_assignments__staff=user,
                  attendance_session__live_class__course__staff_assignments__status='active')
            ).distinct()
        return qs.filter(student=user)

    def perform_create(self, serializer):
        user = self.request.user
        session = serializer.validated_data.get('attendance_session')
        student = serializer.validated_data.get('student')
        if not session or not student:
            raise PermissionDenied('An attendance session and learner are required.')

        if is_admin_user(user):
            serializer.save(marked_by=user)
            return

        live_class = session.live_class
        if not live_class or not _can_manage_course(user, live_class.course):
            raise PermissionDenied(
                'You can only mark attendance for sessions in courses assigned to you.'
            )
        if not Enrollment.objects.filter(
            student=student,
            course=live_class.course,
            status__in=['active', 'completed'],
        ).exists():
            raise PermissionDenied('The learner is not enrolled in this course.')
        serializer.save(marked_by=user)

    def perform_update(self, serializer):
        user = self.request.user
        if is_admin_user(user):
            serializer.save()
            return
        instance = serializer.instance
        session = instance.attendance_session
        if not session.live_class or not _can_manage_course(user, session.live_class.course):
            raise PermissionDenied('You cannot update attendance outside your assigned courses.')
        # Staff may correct status/remarks, but cannot move a record to another
        # session or reassign it to a different learner.
        serializer.save(
            attendance_session=instance.attendance_session,
            student=instance.student,
            marked_by=user,
        )


__all__ = ['AttendanceSessionViewSet', 'AttendanceRecordViewSet']
