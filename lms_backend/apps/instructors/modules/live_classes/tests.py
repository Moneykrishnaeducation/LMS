import hashlib
import hmac
import json
import secrets
import uuid
from datetime import timedelta
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.staff.modules.attendance.models import AttendanceRecord
from apps.instructors.modules.courses.models import Course
from apps.students.modules.enrollments.models import Enrollment
from apps.instructors.modules.live_classes.models import LiveClass, LiveClassParticipant, ZoomRecording, ZoomWebhookLog
from apps.instructors.modules.live_classes.zoom_service import ZoomAPIService

User = get_user_model()


def _mock_response(status_code=200, json_data=None):
    resp = MagicMock()
    resp.status_code = status_code
    resp.json.return_value = json_data or {}
    resp.text = json.dumps(json_data or {})
    return resp


def _rand_token(prefix='tok'):
    return f'{prefix}_{secrets.token_hex(8)}'


def _rand_meeting_id():
    return str(10_000_000_000 + secrets.randbelow(89_999_999_999))


def _create_test_user(role_prefix: str, *, is_staff=False, is_superuser=False):
    uid = uuid.uuid4().hex[:8]
    password = secrets.token_urlsafe(12)
    kwargs = {
        'email': f'{role_prefix}_{uid}@local.test',
        'username': f'{role_prefix}_{uid}',
        'password': password,
        'first_name': role_prefix.capitalize(),
        'last_name': uid.upper(),
    }
    if is_superuser:
        return User.objects.create_superuser(**kwargs)
    return User.objects.create_user(is_staff=is_staff, **kwargs)


class ZoomMeetingIntegrationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.zoom_account_id = _rand_token('acct')
        self.zoom_client_id = _rand_token('cid')
        self.zoom_client_secret = _rand_token('csec')
        self.webhook_secret = _rand_token('whsec')

        self.admin = _create_test_user('admin', is_staff=True, is_superuser=True)
        self.staff = _create_test_user('staff', is_staff=True)
        self.student = _create_test_user('student')
        self.course = Course.objects.create(
            instructor=self.staff,
            title=f'Course {uuid.uuid4().hex[:6]}',
            slug=f'course-{uuid.uuid4().hex[:8]}',
            status='published',
            approval_status='approved',
        )
        Enrollment.objects.create(student=self.student, course=self.course)
        ZoomAPIService._memory_token = {'access_token': None, 'expires_at': 0.0, 'key': None}

    def _zoom_settings_ctx(self):
        return override_settings(
            ZOOM_ACCOUNT_ID=self.zoom_account_id,
            ZOOM_CLIENT_ID=self.zoom_client_id,
            ZOOM_CLIENT_SECRET=self.zoom_client_secret,
            ZOOM_HOST_USER_ID='me',
            ZOOM_WEBHOOK_SECRET_TOKEN=self.webhook_secret,
            ZOOM_JOIN_WINDOW_MINUTES_BEFORE=15,
        )

    @patch('apps.instructors.modules.live_classes.zoom_service.requests.request')
    @patch('apps.instructors.modules.live_classes.zoom_service.requests.post')
    def test_admin_create_zoom_meeting_and_protect_start_url(self, mock_post, mock_request):
        meeting_id = _rand_meeting_id()
        access_token = _rand_token('s2s')
        initial_start_url = f'https://zoom.us/s/{_rand_token("start")}'
        refreshed_start_url = f'https://zoom.us/s/{_rand_token("refresh")}'
        join_url = f'https://zoom.us/j/{meeting_id}'
        passcode = secrets.token_hex(3)
        topic = f'Live Session {uuid.uuid4().hex[:6]}'

        mock_post.return_value = _mock_response(
            200,
            {'access_token': access_token, 'token_type': 'bearer', 'expires_in': 3600},
        )
        mock_request.return_value = _mock_response(
            201,
            {
                'id': int(meeting_id),
                'host_id': _rand_token('host'),
                'topic': topic,
                'join_url': join_url,
                'start_url': initial_start_url,
                'password': passcode,
                'status': 'waiting',
                'settings': {'waiting_room': True, 'auto_recording': 'cloud'},
            },
        )

        with self._zoom_settings_ctx():
            self.client.force_authenticate(user=self.admin)
            start = timezone.now() + timedelta(hours=2)
            end = start + timedelta(hours=1)
            res = self.client.post(
                '/api/meetings/create/',
                {
                    'course_id': self.course.id,
                    'instructor_id': self.staff.id,
                    'title': topic,
                    'description': f'Agenda {uuid.uuid4().hex[:8]}',
                    'meeting_provider': 'zoom',
                    'scheduled_start': start.isoformat(),
                    'scheduled_end': end.isoformat(),
                    'timezone': 'Asia/Kolkata',
                    'auto_create_zoom': True,
                },
                format='json',
            )

            self.assertEqual(res.status_code, status.HTTP_201_CREATED)
            self.assertTrue(res.data['zoom_synced'])
            self.assertEqual(res.data['zoom_meeting_id'], meeting_id)
            self.assertEqual(res.data['meeting_url'], join_url)
            self.assertEqual(res.data['meeting_password'], passcode)
            # Security: start_url must NOT be leaked on general serialization
            self.assertNotIn('start_url', res.data)

            # Student cannot call /start/
            self.client.force_authenticate(user=self.student)
            student_start = self.client.post(f"/api/meetings/{res.data['id']}/start/")
            self.assertEqual(student_start.status_code, status.HTTP_403_FORBIDDEN)

            # Staff host CAN call /start/ and gets refreshed start_url
            mock_request.return_value = _mock_response(
                200,
                {
                    'id': int(meeting_id),
                    'start_url': refreshed_start_url,
                    'join_url': join_url,
                },
            )
            self.client.force_authenticate(user=self.staff)
            staff_start = self.client.post(f"/api/meetings/{res.data['id']}/start/")
            self.assertEqual(staff_start.status_code, status.HTTP_200_OK)
            self.assertEqual(staff_start.data['start_url'], refreshed_start_url)
            self.assertEqual(staff_start.data['status'], 'live')

    @patch('apps.instructors.modules.live_classes.zoom_service.requests.request')
    @patch('apps.instructors.modules.live_classes.zoom_service.requests.post')
    def test_student_join_policy_and_registration(self, mock_post, mock_request):
        meeting_id = _rand_meeting_id()
        registrant_id = _rand_token('reg')
        personal_join_url = f'https://zoom.us/w/{meeting_id}?tk={registrant_id}'

        mock_post.return_value = _mock_response(
            200,
            {'access_token': _rand_token('s2s'), 'token_type': 'bearer', 'expires_in': 3600},
        )
        mock_request.return_value = _mock_response(
            201,
            {
                'registrant_id': registrant_id,
                'join_url': personal_join_url,
            },
        )

        with self._zoom_settings_ctx():
            future_start = timezone.now() + timedelta(hours=3)
            live_class = LiveClass.objects.create(
                course=self.course,
                instructor=self.staff,
                title=f'Session {uuid.uuid4().hex[:6]}',
                meeting_provider='zoom',
                zoom_meeting_id=meeting_id,
                meeting_url=f'https://zoom.us/j/{meeting_id}',
                start_url=f'https://zoom.us/s/{_rand_token("host")}',
                meeting_password=secrets.token_hex(3),
                scheduled_start=future_start,
                scheduled_end=future_start + timedelta(hours=1),
                registration_required=True,
                join_before_host=False,
                status='scheduled',
            )

            self.client.force_authenticate(user=self.student)
            reg_res = self.client.post(f'/api/meetings/{live_class.id}/register/')
            self.assertEqual(reg_res.status_code, status.HTTP_200_OK)
            self.assertTrue(reg_res.data['is_registered'])
            participant = LiveClassParticipant.objects.get(live_class=live_class, student=self.student)
            self.assertEqual(participant.zoom_registrant_id, registrant_id)

            # Join blocked outside 15-min window while scheduled
            early_join = self.client.post(f'/api/meetings/{live_class.id}/join/')
            self.assertEqual(early_join.status_code, status.HTTP_403_FORBIDDEN)

            # Once status transitions to live, student gets join_url (never start_url)
            live_class.status = 'live'
            live_class.save(update_fields=['status'])
            live_join = self.client.post(f'/api/meetings/{live_class.id}/join/')
            self.assertEqual(live_join.status_code, status.HTTP_200_OK)
            self.assertEqual(live_join.data['join_url'], personal_join_url)
            self.assertNotIn('start_url', live_join.data)

            # Clicking register after joining must preserve attended status (not cancel attendance)
            re_reg = self.client.post(f'/api/meetings/{live_class.id}/register/')
            self.assertEqual(re_reg.status_code, status.HTTP_200_OK)
            participant.refresh_from_db()
            self.assertEqual(participant.status, 'attended')
            self.assertEqual(re_reg.data['attended_count'], 1)

    def test_unenrolled_student_cannot_register_or_join_live_class(self):
        live_class = LiveClass.objects.create(
            course=self.course,
            instructor=self.staff,
            title=f'Private Session {uuid.uuid4().hex[:6]}',
            scheduled_start=timezone.now() + timedelta(hours=2),
            scheduled_end=timezone.now() + timedelta(hours=3),
            registration_required=False,
            status='scheduled',
        )
        outsider = _create_test_user('outsider')
        self.client.force_authenticate(user=outsider)
        register_response = self.client.post(f'/api/meetings/{live_class.id}/register/')
        join_response = self.client.post(f'/api/meetings/{live_class.id}/join/')
        self.assertEqual(register_response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(join_response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(LiveClassParticipant.objects.filter(live_class=live_class, student=outsider).exists())

    @patch('apps.instructors.modules.live_classes.zoom_service.requests.request')
    @patch('apps.instructors.modules.live_classes.zoom_service.requests.post')
    def test_zoom_webhooks_validation_and_events(self, mock_post, mock_request):
        mock_post.return_value = _mock_response(
            200,
            {'access_token': _rand_token('s2s'), 'token_type': 'bearer', 'expires_in': 3600},
        )
        mock_request.return_value = _mock_response(200, {'participants': []})

        meeting_id = _rand_meeting_id()
        plain_token = _rand_token('plain')
        recording_share_url = f'https://zoom.us/rec/share/{_rand_token("rec")}'

        with self._zoom_settings_ctx():
            live_class = LiveClass.objects.create(
                course=self.course,
                instructor=self.staff,
                title=f'Webhook Session {uuid.uuid4().hex[:6]}',
                meeting_provider='zoom',
                zoom_meeting_id=meeting_id,
                meeting_url=f'https://zoom.us/j/{meeting_id}',
                scheduled_start=timezone.now(),
                scheduled_end=timezone.now() + timedelta(hours=1),
                status='scheduled',
            )

            # 1. URL validation challenge
            val_res = self.client.post(
                '/api/webhooks/zoom/',
                {'event': 'endpoint.url_validation', 'payload': {'plainToken': plain_token}},
                format='json',
            )
            self.assertEqual(val_res.status_code, status.HTTP_200_OK)
            expected_enc = hmac.new(
                self.webhook_secret.encode('utf-8'),
                plain_token.encode('utf-8'),
                hashlib.sha256,
            ).hexdigest()
            self.assertEqual(val_res.data['plainToken'], plain_token)
            self.assertEqual(val_res.data['encryptedToken'], expected_enc)

            def send_signed_webhook(payload_dict):
                raw = json.dumps(payload_dict).encode('utf-8')
                ts = str(int(timezone.now().timestamp()))
                sig_hash = hmac.new(
                    self.webhook_secret.encode('utf-8'),
                    f'v0:{ts}:'.encode('utf-8') + raw,
                    hashlib.sha256,
                ).hexdigest()
                return self.client.post(
                    '/api/webhooks/zoom/',
                    data=raw,
                    content_type='application/json',
                    HTTP_X_ZM_REQUEST_TIMESTAMP=ts,
                    HTTP_X_ZM_SIGNATURE=f'v0={sig_hash}',
                )

            # 2. Bad signature rejected
            bad_res = self.client.post(
                '/api/webhooks/zoom/',
                {'event': 'meeting.started', 'payload': {'object': {'id': meeting_id}}},
                format='json',
                HTTP_X_ZM_REQUEST_TIMESTAMP=str(int(timezone.now().timestamp())),
                HTTP_X_ZM_SIGNATURE='v0=invalid',
            )
            self.assertEqual(bad_res.status_code, status.HTTP_401_UNAUTHORIZED)

            # 3. meeting.started
            res_start = send_signed_webhook({'event': 'meeting.started', 'payload': {'object': {'id': int(meeting_id)}}})
            self.assertEqual(res_start.status_code, status.HTTP_200_OK)
            live_class.refresh_from_db()
            self.assertEqual(live_class.status, 'live')

            # 4. participant_joined & participant_left
            join_ts = timezone.now().isoformat()
            leave_ts = (timezone.now() + timedelta(minutes=25)).isoformat()
            send_signed_webhook({
                'event': 'meeting.participant_joined',
                'payload': {
                    'object': {
                        'id': int(meeting_id),
                        'participant': {
                            'email': self.student.email,
                            'join_time': join_ts,
                        },
                    }
                },
            })
            send_signed_webhook({
                'event': 'meeting.participant_left',
                'payload': {
                    'object': {
                        'id': int(meeting_id),
                        'participant': {
                            'email': self.student.email,
                            'leave_time': leave_ts,
                        },
                    }
                },
            })
            part = LiveClassParticipant.objects.get(live_class=live_class, student=self.student)
            self.assertEqual(part.status, 'attended')
            self.assertGreaterEqual(part.attendance_minutes, 25)

            # 5. recording.completed
            send_signed_webhook({
                'event': 'recording.completed',
                'payload': {
                    'object': {
                        'id': int(meeting_id),
                        'share_url': recording_share_url,
                        'recording_files': [
                            {
                                'id': _rand_token('recfile'),
                                'recording_type': 'shared_screen_with_speaker_view',
                                'file_type': 'MP4',
                                'play_url': recording_share_url,
                                'download_url': f'{recording_share_url}/dl',
                                'file_size': 102400,
                            }
                        ],
                    }
                },
            })
            live_class.refresh_from_db()
            self.assertEqual(live_class.recording_url, recording_share_url)
            self.assertEqual(ZoomRecording.objects.filter(live_class=live_class).count(), 1)

            # 6. meeting.ended
            send_signed_webhook({'event': 'meeting.ended', 'payload': {'object': {'id': int(meeting_id)}}})
            live_class.refresh_from_db()
            self.assertEqual(live_class.status, 'completed')
            self.assertEqual(live_class.attended_count, 1)
            self.assertEqual(ZoomWebhookLog.objects.filter(live_class=live_class, processed=True).count(), 5)

    def test_staff_submit_meeting_report(self):
        meeting_id = _rand_meeting_id()
        report_text = f'Report summary {uuid.uuid4().hex}'
        live_class = LiveClass.objects.create(
            course=self.course,
            instructor=self.staff,
            title=f'QA Session {uuid.uuid4().hex[:6]}',
            meeting_provider='zoom',
            meeting_url=f'https://zoom.us/j/{meeting_id}',
            scheduled_start=timezone.now(),
            scheduled_end=timezone.now() + timedelta(hours=1),
            status='completed',
        )
        self.client.force_authenticate(user=self.staff)
        res = self.client.post(
            f'/api/v1/live-classes/live-classes/{live_class.id}/submit-report/',
            {'staff_report': report_text},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        live_class.refresh_from_db()
        self.assertEqual(live_class.staff_report, report_text)

    @patch('apps.instructors.modules.live_classes.zoom_service.requests.request')
    @patch('apps.instructors.modules.live_classes.zoom_service.requests.post')
    def test_end_live_meeting_closes_zoom_session_and_stores_attendees(self, mock_post, mock_request):
        meeting_id = _rand_meeting_id()
        guest_email = f'guest_{uuid.uuid4().hex[:8]}@external.test'
        guest_name = f'Guest {uuid.uuid4().hex[:4]}'
        guest_zp_id = _rand_token('zp')

        mock_post.return_value = _mock_response(
            200,
            {'access_token': _rand_token('s2s'), 'token_type': 'bearer', 'expires_in': 3600},
        )
        mock_request.side_effect = [
            _mock_response(204, {}),
            _mock_response(
                200,
                {
                    'participants': [
                        {
                            'id': _rand_token('zp'),
                            'user_id': _rand_token('zu'),
                            'name': self.student.get_full_name(),
                            'user_email': self.student.email,
                            'join_time': (timezone.now() - timedelta(minutes=45)).isoformat(),
                            'leave_time': timezone.now().isoformat(),
                            'duration': 2700,
                        },
                        {
                            'id': guest_zp_id,
                            'user_id': _rand_token('zu'),
                            'name': guest_name,
                            'user_email': guest_email,
                            'join_time': (timezone.now() - timedelta(minutes=30)).isoformat(),
                            'leave_time': timezone.now().isoformat(),
                            'duration': 1800,
                        },
                    ]
                },
            ),
        ]

        with self._zoom_settings_ctx():
            live_class = LiveClass.objects.create(
                course=self.course,
                instructor=self.staff,
                title=f'Live Session {uuid.uuid4().hex[:6]}',
                meeting_provider='zoom',
                zoom_meeting_id=meeting_id,
                meeting_url=f'https://zoom.us/j/{meeting_id}',
                scheduled_start=timezone.now(),
                scheduled_end=timezone.now() + timedelta(hours=1),
                status='live',
            )

            # Student cannot end a live session
            self.client.force_authenticate(user=self.student)
            forbidden_res = self.client.post(f'/api/meetings/{live_class.id}/end/')
            self.assertEqual(forbidden_res.status_code, status.HTTP_403_FORBIDDEN)

            # Admin can end and close the live Zoom session
            self.client.force_authenticate(user=self.admin)
            end_res = self.client.post(f'/api/meetings/{live_class.id}/end/')
            self.assertEqual(end_res.status_code, status.HTTP_200_OK)
            self.assertTrue(end_res.data['zoom_ended'])
            self.assertTrue(end_res.data['participants_synced'])
            self.assertEqual(end_res.data['status'], 'completed')
            self.assertEqual(end_res.data['attended_count'], 2)

            live_class.refresh_from_db()
            self.assertEqual(live_class.status, 'completed')
            self.assertEqual(live_class.attended_count, 2)
            self.assertIsNotNone(live_class.ended_at)

            self.assertEqual(LiveClassParticipant.objects.filter(live_class=live_class, status='attended').count(), 2)
            guest = LiveClassParticipant.objects.get(live_class=live_class, participant_email=guest_email)
            self.assertEqual(guest.participant_name, guest_name)
            self.assertEqual(guest.attendance_minutes, 30)
            self.assertEqual(guest.zoom_participant_id, guest_zp_id)

            self.assertTrue(
                AttendanceRecord.objects.filter(
                    attendance_session__live_class=live_class,
                    student=self.student,
                    attendance_status='present',
                ).exists()
            )

            att_res = self.client.get('/api/v1/attendance/attendance-records/')
            self.assertEqual(att_res.status_code, status.HTTP_200_OK)
            records = att_res.data.get('results', att_res.data)
            matched = [r for r in records if r.get('live_class_id') == live_class.id]
            self.assertTrue(len(matched) >= 1)
            self.assertEqual(matched[0]['student_email'], self.student.email)
            self.assertEqual(matched[0]['duration_minutes'], 45)
            self.assertEqual(matched[0]['status'], 'present')

            first_call_kwargs = mock_request.call_args_list[0].kwargs
            self.assertEqual(first_call_kwargs['method'], 'PUT')
            self.assertIn(f'/meetings/{meeting_id}/status', first_call_kwargs['url'])
            self.assertEqual(first_call_kwargs['json'], {'action': 'end'})

    def test_staff_cannot_create_edit_or_delete_live_class(self):
        live_class = LiveClass.objects.create(
            course=self.course,
            instructor=self.staff,
            title=f'Admin Scheduled {uuid.uuid4().hex[:6]}',
            meeting_provider='zoom',
            meeting_url=f'https://zoom.us/j/{_rand_meeting_id()}',
            scheduled_start=timezone.now() + timedelta(hours=1),
            scheduled_end=timezone.now() + timedelta(hours=2),
            status='scheduled',
        )

        self.client.force_authenticate(user=self.staff)
        create_res = self.client.post(
            '/api/meetings/create/',
            {
                'course_id': self.course.id,
                'title': 'Blocked Staff Session',
                'meeting_provider': 'zoom',
                'scheduled_start': (timezone.now() + timedelta(hours=3)).isoformat(),
                'scheduled_end': (timezone.now() + timedelta(hours=4)).isoformat(),
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_403_FORBIDDEN)

        patch_res = self.client.patch(
            f'/api/meetings/{live_class.id}/update/',
            {'title': 'Edited By Staff'},
            format='json',
        )
        self.assertEqual(patch_res.status_code, status.HTTP_403_FORBIDDEN)

        delete_res = self.client.delete(f'/api/meetings/{live_class.id}/delete/')
        self.assertEqual(delete_res.status_code, status.HTTP_403_FORBIDDEN)

        # Admin cannot save a Zoom meeting join URL as recording_url
        self.client.force_authenticate(user=self.admin)
        bad_rec_res = self.client.patch(
            f'/api/meetings/{live_class.id}/update/',
            {'recording_url': f'https://zoom.us/j/{_rand_meeting_id()}'},
            format='json',
        )
        self.assertEqual(bad_rec_res.status_code, status.HTTP_400_BAD_REQUEST)

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend')
    @patch('apps.instructors.modules.live_classes.zoom_service.requests.request')
    @patch('apps.instructors.modules.live_classes.zoom_service.requests.post')
    def test_admin_create_zoom_meeting_emails_all_active_students(self, mock_post, mock_request):
        student_two = _create_test_user('client')
        inactive_student = _create_test_user('inactive')
        inactive_student.is_active = False
        inactive_student.save(update_fields=['is_active'])

        meeting_id = _rand_meeting_id()
        join_url = f'https://zoom.us/j/{meeting_id}'
        start_url = f'https://zoom.us/s/{_rand_token("host")}'
        passcode = 'ZoomPass99'
        topic = f'All Clients Zoom {uuid.uuid4().hex[:6]}'

        mock_post.return_value = _mock_response(
            200,
            {'access_token': _rand_token('s2s'), 'token_type': 'bearer', 'expires_in': 3600},
        )
        mock_request.return_value = _mock_response(
            201,
            {
                'id': int(meeting_id),
                'host_id': _rand_token('host'),
                'topic': topic,
                'join_url': join_url,
                'start_url': start_url,
                'password': passcode,
                'status': 'waiting',
                'settings': {'waiting_room': True, 'auto_recording': 'cloud'},
            },
        )

        mail.outbox.clear()
        with self._zoom_settings_ctx():
            self.client.force_authenticate(user=self.admin)
            start = timezone.now() + timedelta(hours=2)
            end = start + timedelta(hours=1)
            res = self.client.post(
                '/api/v1/live-classes/live-classes/',
                {
                    'course_id': self.course.id,
                    'instructor_id': self.staff.id,
                    'title': topic,
                    'description': 'Architecture Q&A session',
                    'meeting_provider': 'zoom',
                    'scheduled_start': start.isoformat(),
                    'scheduled_end': end.isoformat(),
                    'timezone': 'Asia/Kolkata',
                    'auto_create_zoom': True,
                },
                format='json',
            )

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['email_sent_count'], 2)
        self.assertEqual(res.data['email_total_recipients'], 2)
        self.assertIsNone(res.data['email_error'])

        recipients = {m.to[0] for m in mail.outbox}
        self.assertEqual(recipients, {self.student.email, student_two.email})
        self.assertNotIn(self.admin.email, recipients)
        self.assertNotIn(self.staff.email, recipients)
        self.assertNotIn(inactive_student.email, recipients)

        for sent_msg in mail.outbox:
            self.assertIn(join_url, sent_msg.body)
            self.assertIn(meeting_id, sent_msg.body)
            self.assertIn(passcode, sent_msg.body)
            self.assertNotIn(start_url, sent_msg.body)
            self.assertEqual(len(sent_msg.alternatives), 1)
            html_body, mimetype = sent_msg.alternatives[0]
            self.assertEqual(mimetype, 'text/html')
            self.assertIn(topic, html_body)
            self.assertIn(join_url, html_body)
            self.assertIn(passcode, html_body)
            self.assertNotIn(start_url, html_body)

    @patch('apps.instructors.modules.live_classes.emails.get_connection', side_effect=ConnectionRefusedError('SMTP offline'))
    def test_admin_create_manual_meeting_succeeds_when_smtp_offline(self, _mock_conn):
        self.client.force_authenticate(user=self.admin)
        start = timezone.now() + timedelta(hours=2)
        end = start + timedelta(hours=1)
        res = self.client.post(
            '/api/v1/live-classes/live-classes/',
            {
                'course_id': self.course.id,
                'instructor_id': self.staff.id,
                'title': 'Manual Zoom Link Session',
                'meeting_provider': 'zoom',
                'meeting_url': 'https://zoom.us/j/99887766554',
                'scheduled_start': start.isoformat(),
                'scheduled_end': end.isoformat(),
                'auto_create_zoom': False,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['email_sent_count'], 0)
        self.assertIn('SMTP offline', res.data['email_error'])

    @override_settings(EMAIL_BACKEND='django.core.mail.backends.smtp.EmailBackend')
    @patch('apps.instructors.modules.live_classes.emails.get_connection')
    def test_admin_create_meeting_dispatches_background_thread_for_smtp(self, mock_get_conn):
        mock_conn = MagicMock()
        mock_get_conn.return_value = mock_conn
        self.client.force_authenticate(user=self.admin)
        start = timezone.now() + timedelta(hours=2)
        end = start + timedelta(hours=1)
        res = self.client.post(
            '/api/v1/live-classes/live-classes/',
            {
                'course_id': self.course.id,
                'instructor_id': self.staff.id,
                'title': 'Async SMTP Session',
                'meeting_provider': 'zoom',
                'meeting_url': 'https://zoom.us/j/11223344556',
                'scheduled_start': start.isoformat(),
                'scheduled_end': end.isoformat(),
                'auto_create_zoom': False,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data['email_queued'])
        self.assertEqual(res.data['email_total_recipients'], 1)
        import threading
        for t in threading.enumerate():
            if t.name.startswith('live-class-mail-'):
                t.join(timeout=3)
        mock_conn.open.assert_called_once()
        mock_conn.send_messages.assert_called_once()
        mock_conn.close.assert_called_once()

    def test_live_classes_backend_pagination_filters_sorting_and_stats(self):
        start_base = timezone.now() + timedelta(hours=3)
        for i in range(1, 8):
            LiveClass.objects.create(
                course=self.course,
                instructor=self.staff,
                created_by=self.admin,
                title=f'Webinar Session {i}',
                meeting_provider='zoom' if i <= 5 else 'builtin',
                meeting_url=f'https://zoom.us/j/555000{i}',
                scheduled_start=start_base + timedelta(hours=i),
                scheduled_end=start_base + timedelta(hours=i + 1),
                status='scheduled' if i <= 4 else ('completed' if i <= 6 else 'cancelled'),
            )

        self.client.force_authenticate(user=self.admin)
        page1 = self.client.get('/api/v1/live-classes/live-classes/?page=1&page_size=5&include_stats=1')
        self.assertEqual(page1.status_code, status.HTTP_200_OK)
        self.assertEqual(page1.data['count'], 7)
        self.assertEqual(len(page1.data['results']), 5)
        self.assertIsNotNone(page1.data['next'])
        self.assertEqual(page1.data['stats']['total_count'], 7)
        self.assertEqual(page1.data['stats']['upcoming_count'], 4)
        self.assertEqual(page1.data['stats']['completed_count'], 2)
        self.assertEqual(page1.data['stats']['cancelled_count'], 1)

        page2 = self.client.get('/api/v1/live-classes/live-classes/?page=2&page_size=5&include_stats=1')
        self.assertEqual(page2.status_code, status.HTTP_200_OK)
        self.assertEqual(len(page2.data['results']), 2)
        self.assertIsNone(page2.data['next'])

        filtered = self.client.get(
            '/api/v1/live-classes/live-classes/?status=scheduled&provider=zoom&search=Webinar&sort_by=title_asc&page_size=5'
        )
        self.assertEqual(filtered.status_code, status.HTTP_200_OK)
        self.assertEqual(filtered.data['count'], 4)


