from rest_framework import viewsets

from .models import AttendanceRecord, AttendanceSession
from .serializers import AttendanceRecordSerializer, AttendanceSessionSerializer
from apps.roles_permissions.mixins import RoleQuerySetMixin
from apps.roles_permissions.permissions import IsStaffOrAdminOrAuthenticatedReadOnly


class AttendanceSessionViewSet(viewsets.ModelViewSet):
    queryset = AttendanceSession.objects.all().select_related('live_class', 'instructor').order_by('-session_date', '-id')
    serializer_class = AttendanceSessionSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]


class AttendanceRecordViewSet(RoleQuerySetMixin, viewsets.ModelViewSet):
    queryset = (
        AttendanceRecord.objects.all()
        .select_related('attendance_session', 'attendance_session__live_class', 'student')
        .order_by('-marked_at', '-id')
    )
    serializer_class = AttendanceRecordSerializer
    permission_classes = [IsStaffOrAdminOrAuthenticatedReadOnly]
    user_field = 'student'


__all__ = ['AttendanceSessionViewSet', 'AttendanceRecordViewSet']
