import csv
from datetime import timedelta
from django.utils import timezone
from django.db.models import Q
from django.http import HttpResponse
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import AuditLog
from .serializers import AuditLogSerializer
from .utils import log_audit_event


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AuditLog.objects.all().select_related('user').order_by('-created_at')
    serializer_class = AuditLogSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = AuditLog.objects.all().select_related('user').order_by('-created_at')

        search = self.request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                Q(action__icontains=search) |
                Q(module__icontains=search) |
                Q(object_type__icontains=search) |
                Q(object_id__icontains=search) |
                Q(ip_address__icontains=search) |
                Q(user__email__icontains=search) |
                Q(user__first_name__icontains=search) |
                Q(user__last_name__icontains=search)
            )

        module = self.request.query_params.get('module', '').strip()
        if module and module.lower() != 'all':
            qs = qs.filter(module__iexact=module)

        action_param = self.request.query_params.get('action', '').strip()
        if action_param and action_param.lower() != 'all':
            qs = qs.filter(action__iexact=action_param)

        return qs

    def list(self, request, *args, **kwargs):
        # Allow client to request full collection via ?all=true
        if request.query_params.get('all') == 'true' or request.query_params.get('fetch_all') == 'true':
            queryset = self.filter_queryset(self.get_queryset())
            serializer = self.get_serializer(queryset, many=True)
            return Response(serializer.data)
        return super().list(request, *args, **kwargs)

    @action(detail=False, methods=['get'])
    def stats(self, request):
        now = timezone.now()
        since_24h = now - timedelta(hours=24)
        since_7d = now - timedelta(days=7)

        total_events = AuditLog.objects.count()

        user_actor_count = AuditLog.objects.filter(user__isnull=False).values('user').distinct().count()
        system_actor_count = 1 if AuditLog.objects.filter(user__isnull=True).exists() else 0
        unique_actors = user_actor_count + system_actor_count

        events_today = AuditLog.objects.filter(created_at__gte=since_24h).count()
        events_week = AuditLog.objects.filter(created_at__gte=since_7d).count()

        distinct_modules = list(
            AuditLog.objects.order_by('module')
            .values_list('module', flat=True)
            .distinct()
        )
        distinct_actions = list(
            AuditLog.objects.order_by('action')
            .values_list('action', flat=True)
            .distinct()[:30]
        )

        anomalous_events = AuditLog.objects.filter(
            Q(action__icontains='FAIL') |
            Q(action__icontains='DENIED') |
            Q(action__icontains='ALERT') |
            Q(action__icontains='TAMPER') |
            Q(action__icontains='BLOCKED')
        ).count()

        oldest = AuditLog.objects.order_by('created_at').first()
        days_active = (now - oldest.created_at).days if oldest else 1
        retention_window = max(365, days_active)

        return Response({
            'total_events': total_events,
            'unique_actors': unique_actors,
            'events_today': events_today,
            'events_week': events_week,
            'anomalous_events': anomalous_events,
            'retention_window_days': retention_window,
            'modules': distinct_modules,
            'actions': distinct_actions,
        })

    @action(detail=False, methods=['get'])
    def export_csv(self, request):
        queryset = self.filter_queryset(self.get_queryset())

        response = HttpResponse(content_type='text/csv; charset=utf-8')
        filename = f"lms_audit_logs_{timezone.now().strftime('%Y%m%d_%H%M%S')}.csv"
        response['Content-Disposition'] = f'attachment; filename="{filename}"'

        writer = csv.writer(response)
        writer.writerow([
            'Log ID',
            'Timestamp (ISO)',
            'Actor Email',
            'Actor Name',
            'Actor Role',
            'Action',
            'Module',
            'Target Object Type',
            'Target Object ID',
            'IP Address',
            'New Values Payload',
            'Old Values Payload'
        ])

        for log in queryset[:10000]:
            user_email = log.user.email if log.user else 'System / Automated'
            first = getattr(log.user, 'first_name', '') if log.user else ''
            last = getattr(log.user, 'last_name', '') if log.user else ''
            user_name = f"{first} {last}".strip() if log.user else 'System'
            
            user_role = 'SYSTEM'
            if log.user:
                if hasattr(log.user, 'role') and log.user.role:
                    user_role = getattr(log.user.role, 'code', str(log.user.role))
                elif getattr(log.user, 'is_superuser', False):
                    user_role = 'SUPER_ADMIN'
                elif getattr(log.user, 'is_staff', False):
                    user_role = 'STAFF'
                else:
                    user_role = 'USER'

            writer.writerow([
                log.id,
                log.created_at.isoformat() if log.created_at else '',
                user_email,
                user_name,
                user_role,
                log.action,
                log.module,
                log.object_type,
                log.object_id,
                log.ip_address or '',
                str(log.new_values),
                str(log.old_values)
            ])

        return response

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def record(self, request):
        action_name = request.data.get('action')
        module_name = request.data.get('module', 'system')
        if not action_name:
            return Response({'error': 'action is required'}, status=status.HTTP_400_BAD_REQUEST)

        log = log_audit_event(
            action=action_name,
            module=module_name,
            user=request.user,
            request=request,
            object_type=request.data.get('object_type', ''),
            object_id=str(request.data.get('object_id', '')),
            old_values=request.data.get('old_values', {}),
            new_values=request.data.get('new_values', {})
        )
        if log:
            return Response(AuditLogSerializer(log).data, status=status.HTTP_201_CREATED)
        return Response({'error': 'Failed to record audit log'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
