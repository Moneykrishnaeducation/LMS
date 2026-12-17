from rest_framework import viewsets

from ..models import AttendanceRecord, AttendanceSession
from ..serializers.attendance import AttendanceRecordSerializer, AttendanceSessionSerializer
from apps.roles_permissions.roles_permissions__mixins import RoleQuerySetMixin
from apps.roles_permissions.roles_permissions__permissions import IsStaffOrAdminOrAuthenticatedReadOnly, is_account_manager_user, is_instructor_or_admin_user
from apps.students.models import Enrollment
from rest_framework.exceptions import PermissionDenied


class AttendanceSessionViewSet(viewsets.ModelViewSet):
    queryset = AttendanceSession.objects.all().select_related('live_class', 'instructor').order_by('-session_date', '-id')
    serializer_class = AttendanceSessionSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]

    def perform_create(self, serializer):
        user = self.request.user
        live_class = serializer.validated_data.get('live_class')
        if not is_account_manager_user(user):
            if not is_instructor_or_admin_user(user) or not live_class or live_class.instructor_id != user.id:
                raise PermissionDenied('You can only create attendance sessions for your own live classes.')
            serializer.save(instructor=user)
        else:
            serializer.save()

    def perform_update(self, serializer):
        user = self.request.user
        if not is_account_manager_user(user):
            live_class = serializer.validated_data.get('live_class', serializer.instance.live_class)
            if live_class and live_class.instructor_id != user.id:
                raise PermissionDenied('You can only manage attendance sessions for your own live classes.')
            serializer.save(instructor=user)
        else:
            serializer.save()

    def get_queryset(self):
        user = self.request.user
        qs = AttendanceSession.objects.all().select_related('live_class', 'instructor')
        if is_account_manager_user(user):
            return qs.order_by('-session_date', '-id')
        if is_instructor_or_admin_user(user):
            return qs.filter(instructor=user).order_by('-session_date', '-id')
        return qs.filter(records__student=user).distinct().order_by('-session_date', '-id')


class AttendanceRecordViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = (
        AttendanceRecord.objects.all()
        .select_related('attendance_session', 'attendance_session__live_class', 'student')
        .order_by('-marked_at', '-id')
    )
    serializer_class = AttendanceRecordSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]
    user_field = 'student'

    def perform_create(self, serializer):
        user = self.request.user
        session = serializer.validated_data.get('attendance_session')
        student = serializer.validated_data.get('student')
        if not session or not student:
            raise PermissionDenied('An attendance session and learner are required.')
        if not is_account_manager_user(user):
            if not is_instructor_or_admin_user(user) or session.instructor_id != user.id:
                raise PermissionDenied('You can only mark attendance for your own sessions.')
            if session.live_class_id and not Enrollment.objects.filter(
                student=student,
                course=session.live_class.course,
                status__in=['active', 'completed'],
            ).exists():
                raise PermissionDenied('The learner is not enrolled in this course.')
        serializer.save(marked_by=user)

    def get_queryset(self):
        user = self.request.user
        qs = AttendanceRecord.objects.all().select_related(
            'attendance_session', 'attendance_session__live_class', 'student'
        ).order_by('-marked_at', '-id')
        if is_account_manager_user(user):
            return qs
        if is_instructor_or_admin_user(user):
            return qs.filter(attendance_session__instructor=user)
        return qs.filter(student=user)


__all__ = ['AttendanceSessionViewSet', 'AttendanceRecordViewSet']
