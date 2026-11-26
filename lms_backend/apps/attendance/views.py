from rest_framework import permissions, viewsets

from .models import AttendanceRecord, AttendanceSession
from .serializers import AttendanceRecordSerializer, AttendanceSessionSerializer


class AttendanceSessionViewSet(viewsets.ModelViewSet):
    queryset = AttendanceSession.objects.all().select_related('live_class', 'instructor').order_by('-session_date', '-id')
    serializer_class = AttendanceSessionSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]


class AttendanceRecordViewSet(viewsets.ModelViewSet):
    queryset = (
        AttendanceRecord.objects.all()
        .select_related('attendance_session', 'attendance_session__live_class', 'student')
        .order_by('-marked_at', '-id')
    )
    serializer_class = AttendanceRecordSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]


__all__ = ['AttendanceSessionViewSet', 'AttendanceRecordViewSet']
