import json
import logging
from datetime import timezone as dt_timezone

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.admin.audit_logs__utils import log_audit_event
from apps.students.models import Enrollment
from apps.roles_permissions.roles_permissions__permissions import IsStaffOrAdmin, is_account_manager_user, is_instructor_or_admin_user

from ..live_classes__emails import send_live_class_meeting_emails
from ..models import LiveClass, LiveClassParticipant, ZoomRecording, ZoomWebhookLog
from ..serializers.live_classes import LiveClassParticipantSerializer, LiveClassSerializer, ZoomRecordingSerializer, ZoomWebhookLogSerializer, compute_join_policy, get_user_role
from ..live_classes__zoom_service import ZoomAPIError, ZoomConfigError, zoom_service

logger = logging.getLogger(__name__)
User = get_user_model()


def _parse_bool(val, default=False):
    if val is None:
        return default
    if isinstance(val, bool):
        return val
    return str(val).strip().lower() in ('1', 'true', 'yes', 'on')


def _compute_duration_minutes(start_dt, end_dt, explicit_duration=None):
    if explicit_duration is not None:
        try:
            d = int(explicit_duration)
            if d > 0:
                return d
        except (TypeError, ValueError):
            pass
    if start_dt and end_dt and end_dt > start_dt:
        return max(15, int(round((end_dt - start_dt).total_seconds() / 60)))
    return 60


def _can_manage_live_class(user, live_class=None):
    role = get_user_role(user)
    if role in ('admin', 'staff'):
        return True
    if role == 'instructor':
        if live_class is None:
            return True
        if live_class.instructor_id == user.id or live_class.created_by_id == user.id:
            return True
        if live_class.course and live_class.course.instructor_id == user.id:
            return True
    return False


def _record_participant_attendance(
    live_class: LiveClass,
    *,
    student_user=None,
    name: str = '',
    email: str = '',
    zoom_participant_id: str = '',
    zoom_user_id: str = '',
    zoom_registrant_id: str = '',
    join_dt=None,
    leave_dt=None,
    duration_minutes=None,
    leave_reason: str = '',
    raw_payload=None,
    increment_join: bool = False,
):
    """
    Stores or updates attendance & user details for anyone attending a live class,
    including both matched LMS users and external Zoom attendees.
    """
    clean_email = (email or '').strip().lower()
    clean_name = (name or '').strip()

    if student_user is None and clean_email:
        student_user = User.objects.filter(email__iexact=clean_email).first()

    if student_user is not None:
        if not clean_email:
            clean_email = (student_user.email or '').strip().lower()
        if not clean_name:
            clean_name = f"{student_user.first_name} {student_user.last_name}".strip() or student_user.username or clean_email

    part = None
    if zoom_registrant_id:
        part = LiveClassParticipant.objects.filter(live_class=live_class, zoom_registrant_id=zoom_registrant_id).first()
    if part is None and student_user is not None:
        part = LiveClassParticipant.objects.filter(live_class=live_class, student=student_user).first()
    if part is None and clean_email:
        part = LiveClassParticipant.objects.filter(live_class=live_class, participant_email__iexact=clean_email).first()
    if part is None and zoom_participant_id:
        part = LiveClassParticipant.objects.filter(live_class=live_class, zoom_participant_id=zoom_participant_id).first()
    if part is None and zoom_user_id:
        part = LiveClassParticipant.objects.filter(live_class=live_class, zoom_user_id=zoom_user_id).first()

    if part is None:
        part = LiveClassParticipant(live_class=live_class, student=student_user, status='attended')

    if student_user is not None and part.student_id is None:
        part.student = student_user
    if clean_name:
        part.participant_name = clean_name[:255]
    if clean_email:
        part.participant_email = clean_email[:255]
    if zoom_participant_id:
        part.zoom_participant_id = str(zoom_participant_id)[:120]
    if zoom_user_id:
        part.zoom_user_id = str(zoom_user_id)[:120]
    if zoom_registrant_id:
        part.zoom_registrant_id = str(zoom_registrant_id)[:120]

    part.status = 'attended'
    if join_dt:
        part.joined_at = part.joined_at or join_dt
    if leave_dt:
        part.left_at = leave_dt
    if increment_join:
        part.join_count = (part.join_count or 0) + 1
    elif not part.join_count:
        part.join_count = 1
    if leave_reason:
        part.leave_reason = str(leave_reason)[:255]
    if isinstance(raw_payload, dict) and raw_payload:
        part.raw_data = raw_payload

    if duration_minutes is not None and duration_minutes > 0:
        part.attendance_minutes = max(part.attendance_minutes or 0, int(duration_minutes))
    elif part.joined_at and part.left_at and part.left_at >= part.joined_at:
        mins = max(1, round((part.left_at - part.joined_at).total_seconds() / 60))
        part.attendance_minutes = max(part.attendance_minutes or 0, mins)

    part.save()
    return part


def _refresh_live_class_attendance(live_class: LiveClass) -> int:
    """
    Finalizes open attendance durations when a class ends, recomputes attended_count
    on LiveClass, and syncs matched LMS users into AttendanceSession / AttendanceRecord.
    """
    if live_class.status == 'completed' and live_class.ended_at:
        open_attendees = live_class.participants.filter(
            joined_at__isnull=False,
            left_at__isnull=True,
        ).exclude(status='cancelled')
        for part in open_attendees:
            part.left_at = live_class.ended_at
            part.status = 'attended'
            if part.left_at >= part.joined_at:
                mins = max(1, round((part.left_at - part.joined_at).total_seconds() / 60))
                part.attendance_minutes = max(part.attendance_minutes or 0, mins)
            part.save(update_fields=['left_at', 'status', 'attendance_minutes'])

    attended_qs = live_class.participants.filter(status='attended').select_related('student')
    attended_count = attended_qs.count()
    if live_class.attended_count != attended_count:
        live_class.attended_count = attended_count
        live_class.save(update_fields=['attended_count'])

    try:
        from apps.staff.models import AttendanceRecord, AttendanceSession

        session_date = (live_class.started_at or live_class.scheduled_start).date()
        session, _ = AttendanceSession.objects.get_or_create(
            live_class=live_class,
            defaults={
                'instructor': live_class.instructor,
                'session_date': session_date,
                'total_students': attended_count,
            },
        )
        if session.total_students != attended_count:
            session.total_students = attended_count
            session.save(update_fields=['total_students'])

        for part in attended_qs:
            if not part.student:
                continue
            AttendanceRecord.objects.update_or_create(
                attendance_session=session,
                student=part.student,
                defaults={
                    'attendance_status': 'present',
                    'remarks': f"Attended live session ({part.attendance_minutes or 0} mins)",
                    'marked_by': live_class.instructor,
                },
            )
    except Exception as exc:
        logger.warning('Attendance app sync warning for LiveClass #%s: %s', live_class.id, exc)

    return attended_count


def _sync_zoom_participants_for_class(live_class: LiveClass):
    """
    Fetches participants from Zoom API for `live_class` and stores every attendee's
    data in LiveClassParticipant + updates attended_count.
    """
    if not (live_class.zoom_meeting_id and zoom_service.is_configured()):
        return False, None
    try:
        z_res = zoom_service.list_participants(live_class.zoom_meeting_id)
        for zp in z_res.get('participants') or []:
            duration_secs = int(zp.get('duration') or 0)
            mins = max(1, round(duration_secs / 60)) if duration_secs > 0 else None
            _record_participant_attendance(
                live_class,
                name=zp.get('name') or zp.get('user_name') or '',
                email=zp.get('user_email') or zp.get('email') or '',
                zoom_participant_id=str(zp.get('id') or zp.get('participant_user_id') or ''),
                zoom_user_id=str(zp.get('user_id') or ''),
                zoom_registrant_id=str(zp.get('registrant_id') or ''),
                join_dt=parse_datetime(zp['join_time']) if zp.get('join_time') else None,
                leave_dt=parse_datetime(zp['leave_time']) if zp.get('leave_time') else None,
                duration_minutes=mins,
                leave_reason=zp.get('leave_reason') or '',
                raw_payload=zp,
            )
        _refresh_live_class_attendance(live_class)
        return True, None
    except ZoomAPIError as exc:
        _refresh_live_class_attendance(live_class)
        return False, exc.message


class LiveClassPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

    def get_paginated_response(self, data):
        payload = {
            'count': self.page.paginator.count,
            'next': self.get_next_link(),
            'previous': self.get_previous_link(),
            'results': data,
        }
        request = getattr(self, 'request', None)
        params = (getattr(request, 'query_params', None) or getattr(request, 'GET', {})) if request else {}
        if str(params.get('include_stats', '')).lower() in ('1', 'true') and get_user_role(getattr(request, 'user', None)) in ('admin', 'staff', 'instructor'):
            all_qs = LiveClass.objects.all()
            completed_count = all_qs.filter(status='completed').count()
            cancelled_count = all_qs.filter(status='cancelled').count()
            finished = completed_count + cancelled_count
            payload['stats'] = {
                'total_count': all_qs.count(),
                'live_count': all_qs.filter(status='live').count(),
                'upcoming_count': all_qs.filter(status='scheduled').count(),
                'completed_count': completed_count,
                'cancelled_count': cancelled_count,
                'total_attendees': LiveClassParticipant.objects.filter(status__in=['registered', 'attended']).count(),
                'completion_rate': round((completed_count / finished) * 100) if finished > 0 else 100,
            }
        return Response(payload)


class LiveClassViewSet(viewsets.ModelViewSet):
    queryset = (
        LiveClass.objects.all()
        .select_related('course', 'instructor', 'created_by')
        .prefetch_related('participants', 'recordings')
    )
    serializer_class = LiveClassSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    pagination_class = LiveClassPagination

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context

    def get_queryset(self):
        qs = super().get_queryset()
        params = getattr(self.request, 'query_params', None) or getattr(self.request, 'GET', {})
        status_param = params.get('status')
        provider_param = params.get('provider')
        course_param = params.get('course')
        search_param = (params.get('search') or '').strip()
        sort_by = (params.get('sort_by') or '').strip()

        if status_param and status_param != 'all':
            qs = qs.filter(status=status_param)
        if provider_param and provider_param != 'all':
            qs = qs.filter(meeting_provider=provider_param)
        if course_param and course_param != 'all':
            qs = qs.filter(course_id=course_param)
        if search_param:
            qs = qs.filter(
                Q(title__icontains=search_param)
                | Q(description__icontains=search_param)
                | Q(meeting_provider__icontains=search_param)
                | Q(course__title__icontains=search_param)
                | Q(instructor__first_name__icontains=search_param)
                | Q(instructor__last_name__icontains=search_param)
                | Q(instructor__username__icontains=search_param)
                | Q(instructor__email__icontains=search_param)
            )

        if sort_by == 'start_asc':
            return qs.order_by('scheduled_start', 'id')
        if sort_by == 'start_desc':
            return qs.order_by('-scheduled_start', '-id')
        if sort_by == 'attendees_desc':
            return qs.annotate(
                reg_cnt=Count('participants', filter=Q(participants__status__in=['registered', 'attended']))
            ).order_by('-reg_cnt', 'scheduled_start', 'id')
        if sort_by == 'title_asc':
            return qs.order_by('title', 'id')

        return qs

    def _provision_zoom_meeting(self, instance: LiveClass, explicit_auto=None):
        """
        Creates a real Zoom meeting via Server-to-Server OAuth if configured.
        Returns (synced: bool, message: str | None).
        """
        if instance.meeting_provider != 'zoom':
            return False, None

        if not zoom_service.is_configured():
            if explicit_auto is True:
                raise ZoomConfigError(
                    'Zoom Server-to-Server OAuth credentials are not configured in the backend environment.'
                )
            return False, 'Zoom credentials not configured in backend .env; saved with manual/fallback URL.'

        start_utc = instance.scheduled_start.astimezone(dt_timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
        settings_payload = {
            'host_video': True,
            'participant_video': True,
            'join_before_host': instance.join_before_host,
            'waiting_room': instance.waiting_room,
            'mute_upon_entry': instance.mute_upon_entry,
            'auto_recording': instance.auto_recording or 'cloud',
        }
        if instance.registration_required:
            settings_payload['approval_type'] = 0  # Automatically approve registered students

        zoom_data = zoom_service.create_meeting(
            topic=instance.title,
            start_time_iso=start_utc,
            duration=instance.duration_minutes or 60,
            timezone_str=instance.timezone or zoom_service.default_timezone,
            agenda=instance.description or '',
            meeting_settings=settings_payload,
            user_id=instance.zoom_host_id or None,
        )

        instance.zoom_meeting_id = str(zoom_data.get('id') or '')
        instance.zoom_host_id = zoom_data.get('host_id') or instance.zoom_host_id or zoom_service.host_user_id
        instance.meeting_url = zoom_data.get('join_url') or instance.meeting_url
        instance.start_url = zoom_data.get('start_url') or ''
        instance.meeting_password = zoom_data.get('password') or ''
        instance.zoom_settings = zoom_data.get('settings') or settings_payload
        instance.zoom_synced_at = timezone.now()
        instance.save(
            update_fields=[
                'zoom_meeting_id',
                'zoom_host_id',
                'meeting_url',
                'start_url',
                'meeting_password',
                'zoom_settings',
                'zoom_synced_at',
            ]
        )
        return True, 'Zoom meeting provisioned via Zoom REST API.'

    def create(self, request, *args, **kwargs):
        if not request.user.is_authenticated or get_user_role(request.user) != 'admin':
            return Response(
                {'detail': 'Only administrators can create or schedule live classes.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if 'course_id' in data and 'course' not in data:
            data['course'] = data['course_id']
        if 'instructor_id' in data and 'instructor' not in data:
            data['instructor'] = data['instructor_id']
        if 'instructor' not in data and request.user.is_authenticated:
            data['instructor'] = request.user.id

        auto_create_zoom = data.pop('auto_create_zoom', None)
        explicit_auto = _parse_bool(auto_create_zoom, default=None) if auto_create_zoom is not None else None
        explicit_duration = data.get('duration_minutes') or data.get('duration')

        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)

        duration = _compute_duration_minutes(
            serializer.validated_data.get('scheduled_start'),
            serializer.validated_data.get('scheduled_end'),
            explicit_duration,
        )
        instance = serializer.save(
            created_by=request.user,
            duration_minutes=duration,
        )

        zoom_synced = False
        zoom_message = None
        if instance.meeting_provider == 'zoom' and not instance.zoom_meeting_id and explicit_auto is not False:
            try:
                zoom_synced, zoom_message = self._provision_zoom_meeting(instance, explicit_auto=explicit_auto)
            except ZoomConfigError as exc:
                instance.delete()
                return Response({'detail': str(exc), 'zoom_configured': False}, status=status.HTTP_400_BAD_REQUEST)
            except ZoomAPIError as exc:
                if explicit_auto is True:
                    instance.delete()
                    return Response(
                        {'detail': f'Zoom API error: {exc.message}', 'zoom_error': exc.payload},
                        status=exc.status_code if 400 <= exc.status_code < 600 else status.HTTP_502_BAD_GATEWAY,
                    )
                zoom_message = f'Saved locally; Zoom API sync failed: {exc.message}'

        email_summary = send_live_class_meeting_emails(instance)

        try:
            from apps.students.notifications__services import send_notification, broadcast_notification
            start_label = instance.scheduled_start.strftime('%b %d, %Y %I:%M %p') if instance.scheduled_start else 'Upcoming'
            if instance.course_id:
                from apps.students.models import Enrollment
                enrolled_students = Enrollment.objects.filter(
                    course_id=instance.course_id,
                    status='active',
                ).select_related('student')
                for enr in enrolled_students:
                    send_notification(
                        enr.student,
                        title=f"Live Session Scheduled: {instance.title}",
                        message=f"A live session for '{instance.course.title}' is scheduled for {start_label}.",
                        notification_type='live_class',
                        reference_type='live_class',
                        reference_id=instance.id,
                    )
            else:
                broadcast_notification(
                    title=f"Live Session Scheduled: {instance.title}",
                    message=f"Join the upcoming live workshop scheduled for {start_label}.",
                    notification_type='live_class',
                    target_group='Students',
                    reference_id=instance.id,
                )
        except Exception:
            pass

        log_audit_event(
            action='LIVE_CLASS_CREATED',
            module='live_classes',
            request=request,
            object_type='LiveClass',
            object_id=instance.id,
            new_values={
                'title': instance.title,
                'provider': instance.meeting_provider,
                'zoom_meeting_id': instance.zoom_meeting_id,
                'zoom_synced': zoom_synced,
                'email_sent_count': email_summary['sent_count'],
                'email_total_recipients': email_summary['total_recipients'],
            },
        )

        out = dict(self.get_serializer(instance).data)
        out['zoom_synced'] = zoom_synced
        out['email_sent_count'] = email_summary['sent_count']
        out['email_failed_count'] = email_summary['failed_count']
        out['email_total_recipients'] = email_summary['total_recipients']
        out['email_queued'] = email_summary.get('queued', False)
        out['email_error'] = email_summary['error']
        if zoom_message:
            out['zoom_message'] = zoom_message
        headers = self.get_success_headers(out)
        return Response(out, status=status.HTTP_201_CREATED, headers=headers)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        if not request.user.is_authenticated or get_user_role(request.user) != 'admin':
            return Response(
                {'detail': 'Only administrators can edit or update live sessions.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if 'course_id' in data and 'course' not in data:
            data['course'] = data['course_id']
        if 'instructor_id' in data and 'instructor' not in data:
            data['instructor'] = data['instructor_id']

        explicit_duration = data.get('duration_minutes') or data.get('duration')
        old_status = instance.status

        serializer = self.get_serializer(instance, data=data, partial=partial)
        serializer.is_valid(raise_exception=True)
        updated_instance = serializer.save()

        new_duration = _compute_duration_minutes(
            updated_instance.scheduled_start,
            updated_instance.scheduled_end,
            explicit_duration,
        )
        update_fields = []
        if updated_instance.duration_minutes != new_duration:
            updated_instance.duration_minutes = new_duration
            update_fields.append('duration_minutes')
        if updated_instance.status == 'live' and old_status != 'live' and not updated_instance.started_at:
            updated_instance.started_at = timezone.now()
            update_fields.append('started_at')
        if updated_instance.status == 'completed' and old_status != 'completed' and not updated_instance.ended_at:
            updated_instance.ended_at = timezone.now()
            update_fields.append('ended_at')
        if update_fields:
            updated_instance.save(update_fields=update_fields)

        zoom_synced = False
        zoom_message = None
        if (
            updated_instance.meeting_provider == 'zoom'
            and updated_instance.zoom_meeting_id
            and zoom_service.is_configured()
        ):
            if updated_instance.status == 'completed' and old_status != 'completed':
                try:
                    zoom_service.end_meeting(updated_instance.zoom_meeting_id)
                    updated_instance.zoom_synced_at = timezone.now()
                    updated_instance.save(update_fields=['zoom_synced_at'])
                    zoom_synced = True
                except ZoomAPIError as exc:
                    zoom_message = f'Session marked completed locally; Zoom end notice: {exc.message}'
                _sync_zoom_participants_for_class(updated_instance)
            else:
                try:
                    patch_payload = {
                        'topic': updated_instance.title[:200],
                        'start_time': updated_instance.scheduled_start.astimezone(dt_timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                        'duration': updated_instance.duration_minutes or 60,
                        'timezone': updated_instance.timezone or zoom_service.default_timezone,
                        'agenda': (updated_instance.description or '')[:2000],
                        'settings': {
                            'join_before_host': updated_instance.join_before_host,
                            'waiting_room': updated_instance.waiting_room,
                            'mute_upon_entry': updated_instance.mute_upon_entry,
                            'auto_recording': updated_instance.auto_recording or 'cloud',
                        },
                    }
                    zoom_service.update_meeting(updated_instance.zoom_meeting_id, patch_payload)
                    updated_instance.zoom_synced_at = timezone.now()
                    updated_instance.save(update_fields=['zoom_synced_at'])
                    zoom_synced = True
                except ZoomAPIError as exc:
                    zoom_message = f'Local record updated; Zoom update warning: {exc.message}'

        log_audit_event(
            action='LIVE_CLASS_UPDATED',
            module='live_classes',
            request=request,
            object_type='LiveClass',
            object_id=updated_instance.id,
            old_values={'status': old_status},
            new_values={'status': updated_instance.status, 'zoom_synced': zoom_synced},
        )

        out = dict(self.get_serializer(updated_instance).data)
        out['zoom_synced'] = zoom_synced
        if zoom_message:
            out['zoom_message'] = zoom_message
        return Response(out)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if not request.user.is_authenticated or get_user_role(request.user) != 'admin':
            return Response(
                {'detail': 'Only administrators can delete live sessions.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if instance.zoom_meeting_id and zoom_service.is_configured():
            try:
                zoom_service.delete_meeting(instance.zoom_meeting_id)
            except ZoomAPIError as exc:
                logger.warning('Zoom delete_meeting failed for %s: %s', instance.zoom_meeting_id, exc.message)

        log_audit_event(
            action='LIVE_CLASS_DELETED',
            module='live_classes',
            request=request,
            object_type='LiveClass',
            object_id=instance.id,
            old_values={'title': instance.title, 'zoom_meeting_id': instance.zoom_meeting_id},
        )
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['get'], url_path='zoom-status', permission_classes=[permissions.IsAuthenticated])
    def zoom_status(self, request):
        return Response(zoom_service.get_status())

    @action(detail=True, methods=['post'], url_path='send-invites', permission_classes=[permissions.IsAuthenticated])
    def send_invites(self, request, pk=None):
        live_class = self.get_object()
        if not _can_manage_live_class(request.user, live_class):
            return Response(
                {'detail': 'Only administrators or session hosts can send meeting invite emails.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        summary = send_live_class_meeting_emails(live_class)
        return Response(
            {
                'live_class_id': live_class.id,
                'email_sent_count': summary['sent_count'],
                'email_failed_count': summary['failed_count'],
                'email_total_recipients': summary['total_recipients'],
                'email_queued': summary.get('queued', False),
                'email_error': summary['error'],
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=['post'], url_path='start', permission_classes=[permissions.IsAuthenticated])
    def start(self, request, pk=None):
        """
        Host-only endpoint returning the sensitive Zoom `start_url`.
        Never accessible to student/client accounts.
        """
        live_class = self.get_object()
        if not _can_manage_live_class(request.user, live_class):
            return Response(
                {'detail': 'Only the assigned host, staff, or admin can start this meeting.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        refreshed = False
        if live_class.zoom_meeting_id and zoom_service.is_configured():
            try:
                zoom_info = zoom_service.get_meeting(live_class.zoom_meeting_id)
                if zoom_info.get('start_url'):
                    live_class.start_url = zoom_info['start_url']
                    refreshed = True
                if zoom_info.get('join_url'):
                    live_class.meeting_url = zoom_info['join_url']
                live_class.zoom_synced_at = timezone.now()
            except ZoomAPIError as exc:
                logger.warning('Unable to refresh Zoom start_url for %s: %s', live_class.zoom_meeting_id, exc.message)

        mark_live = _parse_bool(request.data.get('mark_live', True), default=True)
        if mark_live and live_class.status != 'cancelled':
            live_class.status = 'live'
            if not live_class.started_at:
                live_class.started_at = timezone.now()
        live_class.save()

        start_url = live_class.start_url or live_class.meeting_url or ''
        log_audit_event(
            action='LIVE_CLASS_HOST_STARTED',
            module='live_classes',
            request=request,
            object_type='LiveClass',
            object_id=live_class.id,
            new_values={'zoom_meeting_id': live_class.zoom_meeting_id, 'refreshed_from_zoom': refreshed},
        )
        return Response({
            'id': live_class.id,
            'zoom_meeting_id': live_class.zoom_meeting_id,
            'start_url': start_url,
            'join_url': live_class.meeting_url or '',
            'meeting_password': live_class.meeting_password or '',
            'status': live_class.status,
            'refreshed_from_zoom': refreshed,
        })

    @action(detail=True, methods=['post'], url_path='end', permission_classes=[permissions.IsAuthenticated])
    def end(self, request, pk=None):
        """
        Ends an active live session, closing the live Zoom meeting via Zoom REST API
        and marking the session completed locally.
        """
        live_class = self.get_object()
        if not _can_manage_live_class(request.user, live_class):
            return Response(
                {'detail': 'Only the assigned host, staff, or admin can end this live session.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        zoom_ended = False
        zoom_message = None
        if live_class.meeting_provider == 'zoom' and live_class.zoom_meeting_id and zoom_service.is_configured():
            try:
                zoom_service.end_meeting(live_class.zoom_meeting_id)
                zoom_ended = True
                live_class.zoom_synced_at = timezone.now()
            except ZoomAPIError as exc:
                logger.warning('Zoom end_meeting notice for %s: %s', live_class.zoom_meeting_id, exc.message)
                zoom_message = f'Session closed locally (Zoom: {exc.message})'

        old_status = live_class.status
        live_class.status = 'completed'
        if not live_class.ended_at:
            live_class.ended_at = timezone.now()
        live_class.save()

        participants_synced, sync_err = _sync_zoom_participants_for_class(live_class)
        attended_count = _refresh_live_class_attendance(live_class)

        log_audit_event(
            action='LIVE_CLASS_ENDED',
            module='live_classes',
            request=request,
            object_type='LiveClass',
            object_id=live_class.id,
            old_values={'status': old_status},
            new_values={'status': 'completed', 'zoom_ended': zoom_ended, 'attended_count': attended_count},
        )

        out = dict(self.get_serializer(live_class).data)
        out['zoom_ended'] = zoom_ended
        out['participants_synced'] = participants_synced
        out['attended_count'] = attended_count
        if zoom_message:
            out['zoom_message'] = zoom_message
        elif sync_err:
            out['zoom_message'] = f'Session ended; Zoom attendance report pending ({sync_err}).'
        return Response(out)

    @action(detail=True, methods=['post'], url_path='join', permission_classes=[permissions.IsAuthenticated])
    def join(self, request, pk=None):
        """
        Student/Participant join endpoint returning ONLY `join_url` (never `start_url`),
        enforcing the configured join policy and recording join telemetry.
        """
        live_class = self.get_object()
        role = get_user_role(request.user)
        can_join, policy_message, available_at = compute_join_policy(live_class)
        manages_class = _can_manage_live_class(request.user, live_class)

        if not manages_class:
            enrolled = Enrollment.objects.filter(
                student=request.user,
                course=live_class.course,
                status__in=['active', 'completed'],
            ).exists()
            if not enrolled:
                return Response({'detail': 'An active course enrollment is required to join this live class.'}, status=status.HTTP_403_FORBIDDEN)
            if live_class.registration_required and not LiveClassParticipant.objects.filter(
                live_class=live_class,
                student=request.user,
                status__in=['registered', 'attended'],
            ).exists():
                return Response({'detail': 'Please register for this live class before joining.'}, status=status.HTTP_403_FORBIDDEN)

        if role == 'student' and not can_join:
            return Response(
                {
                    'detail': policy_message,
                    'can_join': False,
                    'join_available_at': available_at,
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        participant = _record_participant_attendance(
            live_class,
            student_user=request.user,
            join_dt=timezone.now(),
            increment_join=True,
        )
        _refresh_live_class_attendance(live_class)

        join_url = participant.zoom_join_url or live_class.meeting_url or ''
        return Response({
            'id': live_class.id,
            'zoom_meeting_id': live_class.zoom_meeting_id,
            'join_url': join_url,
            'meeting_password': live_class.meeting_password or '',
            'status': live_class.status,
            'can_join': True,
            'attended_count': live_class.attended_count,
        })

    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def register(self, request, pk=None):
        live_class = self.get_object()
        role = get_user_role(request.user)
        target_user = request.user
        explicit_student_id = request.data.get('student_id') or request.data.get('user_id')
        admin_adding = False
        manages_class = _can_manage_live_class(request.user, live_class)

        if explicit_student_id:
            try:
                requested_user_id = int(explicit_student_id)
            except (TypeError, ValueError):
                return Response({'detail': 'student_id must be a valid user ID.'}, status=status.HTTP_400_BAD_REQUEST)
            if requested_user_id != request.user.id:
                if not manages_class:
                    return Response(
                        {'detail': 'Only the class host or authorized staff can register another student.'},
                        status=status.HTTP_403_FORBIDDEN,
                    )
                target_user = User.objects.filter(id=requested_user_id, is_active=True).first()
                if not target_user:
                    return Response({'detail': 'Target student not found.'}, status=status.HTTP_404_NOT_FOUND)
                admin_adding = True

        if not manages_class:
            enrolled = Enrollment.objects.filter(
                student=target_user,
                course=live_class.course,
                status__in=['active', 'completed'],
            ).exists()
            if not enrolled:
                return Response({'detail': 'An active course enrollment is required to register for this live class.'}, status=status.HTTP_403_FORBIDDEN)

        participant = LiveClassParticipant.objects.filter(
            live_class=live_class,
            student=target_user,
        ).first()

        full_name = f"{target_user.first_name} {target_user.last_name}".strip() or target_user.username or target_user.email
        if participant:
            if admin_adding:
                if participant.status != 'attended':
                    participant.status = 'registered'
            else:
                if participant.status == 'attended' or participant.joined_at is not None:
                    # Preserve attendance record once a learner has joined the session
                    participant.status = 'attended'
                else:
                    participant.status = 'cancelled' if participant.status == 'registered' else 'registered'
            if not participant.participant_name:
                participant.participant_name = full_name
            if not participant.participant_email:
                participant.participant_email = target_user.email
            participant.save()
        else:
            participant = LiveClassParticipant.objects.create(
                live_class=live_class,
                student=target_user,
                participant_name=full_name,
                participant_email=target_user.email,
                status='registered',
            )

        # Sync registrant with Zoom if registration is enabled on a Zoom meeting
        if (
            participant.status == 'registered'
            and live_class.zoom_meeting_id
            and live_class.registration_required
            and zoom_service.is_configured()
            and not participant.zoom_registrant_id
        ):
            try:
                reg = zoom_service.add_registrant(
                    live_class.zoom_meeting_id,
                    email=target_user.email,
                    first_name=target_user.first_name or target_user.username,
                    last_name=target_user.last_name or '-',
                )
                participant.zoom_registrant_id = str(reg.get('registrant_id') or '')
                participant.zoom_join_url = reg.get('join_url') or ''
                participant.save(update_fields=['zoom_registrant_id', 'zoom_join_url'])
            except ZoomAPIError as exc:
                logger.warning('Zoom add_registrant warning: %s', exc.message)

        serializer = self.get_serializer(live_class)
        return Response(serializer.data)

    @action(detail=True, methods=['get'], url_path='registrants', permission_classes=[permissions.IsAuthenticated])
    def registrants(self, request, pk=None):
        live_class = self.get_object()
        if not _can_manage_live_class(request.user, live_class):
            return Response({'detail': 'Not authorized to view registrants.'}, status=status.HTTP_403_FORBIDDEN)

        qs = live_class.participants.filter(status__in=['registered', 'attended']).select_related('student')
        remote_registrants = []
        if _parse_bool(request.query_params.get('sync')) and live_class.zoom_meeting_id and zoom_service.is_configured():
            try:
                z_res = zoom_service.list_registrants(live_class.zoom_meeting_id)
                remote_registrants = z_res.get('registrants') or []
            except ZoomAPIError as exc:
                logger.warning('Zoom list_registrants failed: %s', exc.message)

        return Response({
            'results': LiveClassParticipantSerializer(qs, many=True).data,
            'zoom_registrants': remote_registrants,
        })

    @action(
        detail=True,
        methods=['delete'],
        url_path=r'registrants/(?P<user_id>[^/.]+)',
        permission_classes=[permissions.IsAuthenticated],
    )
    def remove_registrant(self, request, pk=None, user_id=None):
        live_class = self.get_object()
        if not _can_manage_live_class(request.user, live_class):
            return Response({'detail': 'Not authorized to remove registrants.'}, status=status.HTTP_403_FORBIDDEN)

        participant = LiveClassParticipant.objects.filter(
            live_class=live_class,
            student_id=user_id,
        ).first()
        if not participant:
            return Response({'detail': 'Registrant not found.'}, status=status.HTTP_404_NOT_FOUND)

        if participant.zoom_registrant_id and live_class.zoom_meeting_id and zoom_service.is_configured():
            try:
                zoom_service.remove_registrant(live_class.zoom_meeting_id, participant.zoom_registrant_id)
            except ZoomAPIError as exc:
                logger.warning('Zoom remove_registrant warning: %s', exc.message)

        participant.status = 'cancelled'
        participant.save(update_fields=['status'])
        return Response({'success': True, 'removed_user_id': user_id})

    @action(detail=True, methods=['get'], url_path='participants', permission_classes=[permissions.IsAuthenticated])
    def participants(self, request, pk=None):
        live_class = self.get_object()
        if not _can_manage_live_class(request.user, live_class):
            return Response({'detail': 'Not authorized to view participants.'}, status=status.HTTP_403_FORBIDDEN)

        synced_from_zoom = False
        sync_error = None
        if _parse_bool(request.query_params.get('sync')) and live_class.zoom_meeting_id and zoom_service.is_configured():
            synced_from_zoom, sync_error = _sync_zoom_participants_for_class(live_class)

        attended_count = _refresh_live_class_attendance(live_class)
        qs = live_class.participants.all().select_related('student').order_by('-joined_at', '-id')
        return Response({
            'results': LiveClassParticipantSerializer(qs, many=True).data,
            'attended_count': attended_count,
            'registered_count': live_class.participants.filter(status__in=['registered', 'attended']).count(),
            'synced_from_zoom': synced_from_zoom,
            'sync_error': sync_error,
        })

    @action(detail=True, methods=['post'], url_path='mark-attended', permission_classes=[permissions.IsAuthenticated])
    def mark_attended(self, request, pk=None):
        """
        Allows Admin/Staff/Host to mark a student or external Zoom attendee as attended
        and store their attendance details (useful on Free/Basic Zoom accounts).
        """
        live_class = self.get_object()
        if not _can_manage_live_class(request.user, live_class):
            return Response({'detail': 'Not authorized to record attendance.'}, status=status.HTTP_403_FORBIDDEN)

        student_id = request.data.get('student_id') or request.data.get('user_id')
        student_user = User.objects.filter(id=student_id).first() if student_id else None
        name = (request.data.get('participant_name') or request.data.get('name') or '').strip()
        email = (request.data.get('participant_email') or request.data.get('email') or '').strip().lower()
        duration_mins = request.data.get('attendance_minutes') or request.data.get('duration_minutes')
        try:
            duration_mins = int(duration_mins) if duration_mins is not None else None
        except (TypeError, ValueError):
            duration_mins = None

        if not student_user and not email and not name:
            return Response(
                {'detail': 'Provide student_id, participant_email, or participant_name.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        part = _record_participant_attendance(
            live_class,
            student_user=student_user,
            name=name,
            email=email,
            join_dt=timezone.now(),
            duration_minutes=duration_mins,
            increment_join=True,
        )
        attended_count = _refresh_live_class_attendance(live_class)
        return Response({
            'participant': LiveClassParticipantSerializer(part).data,
            'attended_count': attended_count,
        })

    @action(detail=True, methods=['get'], url_path='recording', permission_classes=[permissions.IsAuthenticated])
    def recording(self, request, pk=None):
        live_class = self.get_object()
        if not _can_manage_live_class(request.user, live_class):
            enrolled = Enrollment.objects.filter(
                student=request.user,
                course=live_class.course,
                status__in=['active', 'completed'],
            ).exists()
            if not enrolled:
                return Response({'detail': 'An active course enrollment is required to access this recording.'}, status=status.HTTP_403_FORBIDDEN)
        synced_from_zoom = False
        sync_error = None

        if (
            _parse_bool(request.query_params.get('sync'))
            and _can_manage_live_class(request.user, live_class)
            and live_class.zoom_meeting_id
            and zoom_service.is_configured()
        ):
            try:
                z_res = zoom_service.get_recordings(live_class.zoom_meeting_id)
                share_url = z_res.get('share_url') or ''
                rec_files = z_res.get('recording_files') or []
                for rf in rec_files:
                    rec_id = str(rf.get('id') or '')
                    play_url = rf.get('play_url') or share_url or ''
                    download_url = rf.get('download_url') or ''
                    ZoomRecording.objects.update_or_create(
                        live_class=live_class,
                        zoom_recording_id=rec_id or None,
                        defaults={
                            'recording_type': rf.get('recording_type') or '',
                            'file_type': rf.get('file_type') or '',
                            'play_url': play_url,
                            'download_url': download_url,
                            'status': rf.get('status') or 'completed',
                            'recording_start': parse_datetime(rf['recording_start']) if rf.get('recording_start') else None,
                            'recording_end': parse_datetime(rf['recording_end']) if rf.get('recording_end') else None,
                            'file_size': int(rf.get('file_size') or 0),
                            'raw_payload': rf,
                        },
                    )
                primary_url = share_url or next((r.get('play_url') for r in rec_files if r.get('play_url')), '')
                if primary_url:
                    live_class.recording_url = primary_url
                    live_class.save(update_fields=['recording_url'])
                synced_from_zoom = True
            except ZoomAPIError as exc:
                sync_error = exc.message

        recs = live_class.recordings.all()
        return Response({
            'id': live_class.id,
            'recording_url': live_class.recording_url or '',
            'recordings': ZoomRecordingSerializer(recs, many=True).data,
            'synced_from_zoom': synced_from_zoom,
            'sync_error': sync_error,
        })

    @action(detail=True, methods=['post'], url_path='submit-report', permission_classes=[permissions.IsAuthenticated])
    def submit_report(self, request, pk=None):
        live_class = self.get_object()
        if not _can_manage_live_class(request.user, live_class):
            return Response(
                {'detail': 'Only staff, instructors, or admins can submit meeting reports.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        report = (request.data.get('staff_report') or request.data.get('report') or '').strip()
        if not report:
            return Response({'detail': 'Report content cannot be empty.'}, status=status.HTTP_400_BAD_REQUEST)
        live_class.staff_report = report
        live_class.save(update_fields=['staff_report', 'updated_at'])
        return Response(self.get_serializer(live_class).data)


class LiveClassParticipantViewSet(viewsets.ModelViewSet):
    queryset = LiveClassParticipant.objects.all().select_related('live_class', 'student')
    serializer_class = LiveClassParticipantSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsStaffOrAdmin()]
        return [permissions.IsAuthenticated()]


    def perform_create(self, serializer):
        live_class = serializer.validated_data.get('live_class')
        student = serializer.validated_data.get('student')
        if not live_class or not _can_manage_live_class(self.request.user, live_class):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied('You can only manage participants for classes you are authorized to host.')
        if student and not is_account_manager_user(self.request.user):
            enrolled = Enrollment.objects.filter(
                student=student,
                course=live_class.course,
                status__in=['active', 'completed'],
            ).exists()
            if not enrolled:
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied('The selected learner is not enrolled in this course.')
        serializer.save()

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return LiveClassParticipant.objects.none()
        qs = LiveClassParticipant.objects.all().select_related('live_class', 'student')
        if is_account_manager_user(user):
            pass
        elif is_instructor_or_admin_user(user):
            qs = qs.filter(live_class__instructor=user)
        else:
            qs = qs.filter(student=user)

        live_class_id = self.request.query_params.get('live_class')
        if live_class_id:
            qs = qs.filter(live_class_id=live_class_id)
        return qs


class ZoomWebhookLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ZoomWebhookLog.objects.all().select_related('live_class')
    serializer_class = ZoomWebhookLogSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if get_user_role(self.request.user) not in ('admin', 'staff'):
            return ZoomWebhookLog.objects.none()
        return super().get_queryset()


class ZoomWebhookView(APIView):
    """
    POST /api/webhooks/zoom/ (and /api/v1/webhooks/zoom/)
    Handles Zoom endpoint URL validation and real-time meeting/participant/recording events.
    """
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request, *args, **kwargs):
        raw_body = request.body or b''
        try:
            body = json.loads(raw_body.decode('utf-8')) if raw_body else (request.data if isinstance(request.data, dict) else {})
        except (ValueError, UnicodeDecodeError):
            return Response({'detail': 'Invalid JSON payload.'}, status=status.HTTP_400_BAD_REQUEST)

        event_type = body.get('event') or ''
        payload = body.get('payload') or {}

        # 1. Zoom Endpoint URL Validation Challenge
        if event_type == 'endpoint.url_validation':
            plain_token = payload.get('plainToken') or ''
            try:
                tokens = zoom_service.generate_url_validation_tokens(plain_token)
                return Response(tokens, status=status.HTTP_200_OK)
            except ZoomConfigError as exc:
                return Response({'detail': str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # 2. Verify Webhook HMAC Signature
        if not zoom_service.webhook_secret_token:
            if not settings.DEBUG:
                return Response(
                    {'detail': 'Zoom webhook secret token is not configured.'},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
        else:
            ts = request.headers.get('x-zm-request-timestamp', '')
            sig = request.headers.get('x-zm-signature', '')
            if not zoom_service.verify_webhook_signature(raw_body, ts, sig):
                return Response({'detail': 'Invalid Zoom webhook signature.'}, status=status.HTTP_401_UNAUTHORIZED)

        obj = payload.get('object') or {}
        zoom_meeting_id = str(obj.get('id') or '')
        live_class = LiveClass.objects.filter(zoom_meeting_id=zoom_meeting_id).first() if zoom_meeting_id else None

        log_entry = ZoomWebhookLog.objects.create(
            event_type=event_type or 'unknown',
            event_ts=body.get('event_ts'),
            zoom_meeting_id=zoom_meeting_id or None,
            live_class=live_class,
            payload=body,
            processed=False,
        )

        notes = self._process_event(event_type, obj, live_class)
        log_entry.processed = True
        log_entry.processing_notes = notes
        log_entry.save(update_fields=['processed', 'processing_notes'])

        return Response({'received': True, 'event': event_type, 'notes': notes}, status=status.HTTP_200_OK)

    def _process_event(self, event_type: str, obj: dict, live_class: LiveClass | None) -> str:
        if not live_class:
            return f'No matching LiveClass found for zoom_meeting_id={obj.get("id")}'

        if event_type == 'meeting.started':
            live_class.status = 'live'
            if not live_class.started_at:
                live_class.started_at = timezone.now()
            live_class.save(update_fields=['status', 'started_at', 'updated_at'])
            return 'Marked LiveClass status=live.'

        if event_type == 'meeting.ended':
            live_class.status = 'completed'
            live_class.ended_at = timezone.now()
            live_class.save(update_fields=['status', 'ended_at', 'updated_at'])
            _sync_zoom_participants_for_class(live_class)
            attended_count = _refresh_live_class_attendance(live_class)
            return f'Marked LiveClass status=completed (attended_count={attended_count}).'

        if event_type in ('meeting.participant_joined', 'meeting.participant_left'):
            participant_data = obj.get('participant') or {}
            email = (participant_data.get('email') or participant_data.get('user_email') or '').strip().lower()
            name = (participant_data.get('user_name') or participant_data.get('name') or '').strip()
            reg_id = str(participant_data.get('registrant_id') or '')
            zp_id = str(participant_data.get('participant_user_id') or participant_data.get('id') or '')
            zu_id = str(participant_data.get('user_id') or '')

            if event_type == 'meeting.participant_joined':
                join_dt = parse_datetime(participant_data.get('join_time') or '') or timezone.now()
                part = _record_participant_attendance(
                    live_class,
                    name=name,
                    email=email,
                    zoom_participant_id=zp_id,
                    zoom_user_id=zu_id,
                    zoom_registrant_id=reg_id,
                    join_dt=join_dt,
                    raw_payload=participant_data,
                    increment_join=True,
                )
                _refresh_live_class_attendance(live_class)
                return f'Recorded join for {part.participant_email or part.participant_name or part.id}.'
            else:
                leave_dt = parse_datetime(participant_data.get('leave_time') or '') or timezone.now()
                part = _record_participant_attendance(
                    live_class,
                    name=name,
                    email=email,
                    zoom_participant_id=zp_id,
                    zoom_user_id=zu_id,
                    zoom_registrant_id=reg_id,
                    leave_dt=leave_dt,
                    leave_reason=participant_data.get('leave_reason') or '',
                    raw_payload=participant_data,
                )
                _refresh_live_class_attendance(live_class)
                return f'Recorded leave for {part.participant_email or part.participant_name or part.id}.'

        if event_type == 'recording.completed':
            share_url = obj.get('share_url') or ''
            rec_files = obj.get('recording_files') or []
            for rf in rec_files:
                rec_id = str(rf.get('id') or '')
                ZoomRecording.objects.update_or_create(
                    live_class=live_class,
                    zoom_recording_id=rec_id or None,
                    defaults={
                        'recording_type': rf.get('recording_type') or '',
                        'file_type': rf.get('file_type') or '',
                        'play_url': rf.get('play_url') or share_url or '',
                        'download_url': rf.get('download_url') or '',
                        'status': rf.get('status') or 'completed',
                        'recording_start': parse_datetime(rf['recording_start']) if rf.get('recording_start') else None,
                        'recording_end': parse_datetime(rf['recording_end']) if rf.get('recording_end') else None,
                        'file_size': int(rf.get('file_size') or 0),
                        'raw_payload': rf,
                    },
                )
            primary_url = share_url or next((r.get('play_url') for r in rec_files if r.get('play_url')), '')
            if primary_url:
                live_class.recording_url = primary_url
                live_class.save(update_fields=['recording_url', 'updated_at'])
            return f'Saved {len(rec_files)} recording file(s).'

        return f'Logged unhandled Zoom event: {event_type}'


__all__ = [
    'LiveClassViewSet',
    'LiveClassParticipantViewSet',
    'ZoomWebhookLogViewSet',
    'ZoomWebhookView',
]
