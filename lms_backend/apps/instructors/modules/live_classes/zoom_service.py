import base64
import hashlib
import hmac
import logging
import threading
import time
from typing import Any, Dict, Optional

import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger(__name__)


class ZoomConfigError(Exception):
    """Raised when Zoom Server-to-Server OAuth credentials are missing."""


class ZoomAPIError(Exception):
    """Raised when Zoom REST API returns an error or cannot be reached."""

    def __init__(self, message: str, status_code: int = 502, payload: Optional[Dict[str, Any]] = None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.payload = payload or {}


class ZoomAPIService:
    """
    Server-to-Server OAuth 2.0 client for Zoom Meeting REST API v2.
    Credentials are read solely from Django settings / backend environment.
    """

    _token_lock = threading.Lock()
    _memory_token: Dict[str, Any] = {'access_token': None, 'expires_at': 0.0, 'key': None}

    def __init__(self, timeout: int = 15):
        self.timeout = timeout

    @property
    def account_id(self) -> str:
        return getattr(settings, 'ZOOM_ACCOUNT_ID', '') or ''

    @property
    def client_id(self) -> str:
        return getattr(settings, 'ZOOM_CLIENT_ID', '') or ''

    @property
    def client_secret(self) -> str:
        return getattr(settings, 'ZOOM_CLIENT_SECRET', '') or ''

    @property
    def host_user_id(self) -> str:
        return getattr(settings, 'ZOOM_HOST_USER_ID', 'me') or 'me'

    @property
    def webhook_secret_token(self) -> str:
        return getattr(settings, 'ZOOM_WEBHOOK_SECRET_TOKEN', '') or ''

    @property
    def api_base_url(self) -> str:
        return (getattr(settings, 'ZOOM_API_BASE_URL', 'https://api.zoom.us/v2') or 'https://api.zoom.us/v2').rstrip('/')

    @property
    def oauth_token_url(self) -> str:
        return getattr(settings, 'ZOOM_OAUTH_TOKEN_URL', 'https://zoom.us/oauth/token') or 'https://zoom.us/oauth/token'

    @property
    def default_timezone(self) -> str:
        return getattr(settings, 'ZOOM_DEFAULT_TIMEZONE', 'Asia/Kolkata') or 'Asia/Kolkata'

    @property
    def join_window_minutes_before(self) -> int:
        return int(getattr(settings, 'ZOOM_JOIN_WINDOW_MINUTES_BEFORE', 15))

    def is_configured(self) -> bool:
        return bool(self.account_id and self.client_id and self.client_secret)

    def get_status(self) -> Dict[str, Any]:
        return {
            'configured': self.is_configured(),
            'webhook_configured': bool(self.webhook_secret_token),
            'host_user_id': self.host_user_id,
            'default_timezone': self.default_timezone,
            'join_window_minutes_before': self.join_window_minutes_before,
            'api_base_url': self.api_base_url,
        }

    def _cache_key(self) -> str:
        digest = hashlib.sha256(f'{self.account_id}:{self.client_id}'.encode('utf-8')).hexdigest()[:16]
        return f'zoom_s2s_oauth_token_{digest}'

    def get_access_token(self, force_refresh: bool = False) -> str:
        if not self.is_configured():
            raise ZoomConfigError(
                'Zoom Server-to-Server OAuth credentials (ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET) '
                'are not configured in the backend environment.'
            )

        cache_key = self._cache_key()
        now = time.time()

        if not force_refresh:
            cached = cache.get(cache_key)
            if cached:
                return cached
            mem = self._memory_token
            if mem.get('key') == cache_key and mem.get('access_token') and mem.get('expires_at', 0) > now + 30:
                return mem['access_token']

        with self._token_lock:
            if not force_refresh:
                cached = cache.get(cache_key)
                if cached:
                    return cached
                mem = self._memory_token
                if mem.get('key') == cache_key and mem.get('access_token') and mem.get('expires_at', 0) > now + 30:
                    return mem['access_token']

            raw_creds = f'{self.client_id}:{self.client_secret}'.encode('utf-8')
            basic_auth = base64.b64encode(raw_creds).decode('ascii')

            try:
                response = requests.post(
                    self.oauth_token_url,
                    params={
                        'grant_type': 'account_credentials',
                        'account_id': self.account_id,
                    },
                    headers={
                        'Authorization': f'Basic {basic_auth}',
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                    timeout=self.timeout,
                )
            except requests.RequestException as exc:
                logger.error('Failed to connect to Zoom OAuth endpoint: %s', exc)
                raise ZoomAPIError(f'Unable to reach Zoom OAuth endpoint: {exc}', status_code=502) from exc

            if response.status_code >= 400:
                payload = self._safe_json(response)
                msg = payload.get('reason') or payload.get('message') or f'Zoom OAuth failed ({response.status_code})'
                logger.error('Zoom OAuth error (%s): %s', response.status_code, msg)
                raise ZoomAPIError(msg, status_code=response.status_code, payload=payload)

            data = self._safe_json(response)
            access_token = data.get('access_token')
            if not access_token:
                raise ZoomAPIError('Zoom OAuth response did not include an access_token.', status_code=502, payload=data)

            expires_in = int(data.get('expires_in') or 3600)
            ttl = max(60, expires_in - 60)
            cache.set(cache_key, access_token, timeout=ttl)
            ZoomAPIService._memory_token = {
                'key': cache_key,
                'access_token': access_token,
                'expires_at': time.time() + ttl,
            }
            return access_token

    @staticmethod
    def _safe_json(response: requests.Response) -> Dict[str, Any]:
        try:
            data = response.json()
            return data if isinstance(data, dict) else {'data': data}
        except ValueError:
            return {'raw': response.text}

    def _request(
        self,
        method: str,
        path: str,
        params: Optional[Dict[str, Any]] = None,
        json_data: Optional[Dict[str, Any]] = None,
        retry_on_401: bool = True,
    ) -> Dict[str, Any]:
        token = self.get_access_token()
        url = f"{self.api_base_url}/{path.lstrip('/')}"
        headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json',
        }

        try:
            response = requests.request(
                method=method.upper(),
                url=url,
                params=params,
                json=json_data,
                headers=headers,
                timeout=self.timeout,
            )
        except requests.RequestException as exc:
            logger.error('Zoom API request failed [%s %s]: %s', method, path, exc)
            raise ZoomAPIError(f'Zoom API request error: {exc}', status_code=502) from exc

        if response.status_code == 401 and retry_on_401:
            token = self.get_access_token(force_refresh=True)
            headers['Authorization'] = f'Bearer {token}'
            try:
                response = requests.request(
                    method=method.upper(),
                    url=url,
                    params=params,
                    json=json_data,
                    headers=headers,
                    timeout=self.timeout,
                )
            except requests.RequestException as exc:
                raise ZoomAPIError(f'Zoom API retry error: {exc}', status_code=502) from exc

        if response.status_code == 204:
            return {'success': True}

        payload = self._safe_json(response)
        if response.status_code >= 400:
            msg = payload.get('message') or f'Zoom API error ({response.status_code})'
            logger.warning('Zoom API error [%s %s] (%s): %s', method, path, response.status_code, msg)
            raise ZoomAPIError(msg, status_code=response.status_code, payload=payload)

        return payload

    # ------------------------------------------------------------------
    # Zoom Meeting REST API v2 Endpoints
    # ------------------------------------------------------------------

    def create_meeting(
        self,
        topic: str,
        start_time_iso: str,
        duration: int = 60,
        timezone_str: Optional[str] = None,
        agenda: str = '',
        meeting_settings: Optional[Dict[str, Any]] = None,
        user_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        host = user_id or self.host_user_id
        default_settings = {
            'host_video': True,
            'participant_video': True,
            'join_before_host': False,
            'waiting_room': True,
            'mute_upon_entry': True,
            'auto_recording': 'cloud',
        }
        if meeting_settings:
            default_settings.update({k: v for k, v in meeting_settings.items() if v is not None})

        body = {
            'topic': topic[:200],
            'type': 2,  # Scheduled meeting
            'start_time': start_time_iso,
            'duration': max(1, int(duration or 60)),
            'timezone': timezone_str or self.default_timezone,
            'agenda': (agenda or '')[:2000],
            'settings': default_settings,
        }
        return self._request('POST', f'/users/{host}/meetings', json_data=body)

    def list_meetings(self, user_id: Optional[str] = None, meeting_type: str = 'scheduled') -> Dict[str, Any]:
        host = user_id or self.host_user_id
        return self._request('GET', f'/users/{host}/meetings', params={'type': meeting_type, 'page_size': 100})

    def get_meeting(self, zoom_meeting_id: str) -> Dict[str, Any]:
        return self._request('GET', f'/meetings/{zoom_meeting_id}')

    def update_meeting(self, zoom_meeting_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        return self._request('PATCH', f'/meetings/{zoom_meeting_id}', json_data=data)

    def delete_meeting(self, zoom_meeting_id: str) -> Dict[str, Any]:
        return self._request('DELETE', f'/meetings/{zoom_meeting_id}')

    def end_meeting(self, zoom_meeting_id: str) -> Dict[str, Any]:
        """Ends an active Zoom meeting immediately (PUT /meetings/{meetingId}/status)."""
        return self._request('PUT', f'/meetings/{zoom_meeting_id}/status', json_data={'action': 'end'})

    def list_participants(self, zoom_meeting_id: str) -> Dict[str, Any]:
        """
        Fetches Zoom participants across Zoom's Past Meeting, Report, and Live Metrics endpoints.
        Note: Zoom restricts past/report/metrics participant APIs to Paid (Pro/Business) accounts.
        """
        attempts = [
            ('GET', f'/past_meetings/{zoom_meeting_id}/participants', {'page_size': 100}),
            ('GET', f'/report/meetings/{zoom_meeting_id}/participants', {'page_size': 100}),
            ('GET', f'/metrics/meetings/{zoom_meeting_id}/participants', {'type': 'live', 'page_size': 100}),
        ]
        last_exc = None
        for method, path, params in attempts:
            try:
                return self._request(method, path, params=params)
            except ZoomAPIError as exc:
                last_exc = exc
                if exc.status_code in (400, 404, 429):
                    continue
                raise
        if last_exc is not None:
            msg = last_exc.message
            if 'Paid or ZMP' in msg or 'Business' in msg:
                raise ZoomAPIError(
                    'Zoom REST participant reports require a Paid/Pro Zoom account. '
                    'LMS join tracking and Zoom webhooks are used for attendance on Basic accounts.',
                    status_code=last_exc.status_code,
                    payload=last_exc.payload,
                )
            raise last_exc
        return {'participants': []}

    def get_recordings(self, zoom_meeting_id: str) -> Dict[str, Any]:
        return self._request('GET', f'/meetings/{zoom_meeting_id}/recordings')

    def add_registrant(
        self,
        zoom_meeting_id: str,
        email: str,
        first_name: str,
        last_name: str = '',
    ) -> Dict[str, Any]:
        body = {
            'email': email,
            'first_name': first_name or email.split('@')[0],
            'last_name': last_name or '-',
        }
        return self._request('POST', f'/meetings/{zoom_meeting_id}/registrants', json_data=body)

    def list_registrants(self, zoom_meeting_id: str) -> Dict[str, Any]:
        return self._request('GET', f'/meetings/{zoom_meeting_id}/registrants', params={'page_size': 100})

    def remove_registrant(self, zoom_meeting_id: str, registrant_id: str) -> Dict[str, Any]:
        return self._request('DELETE', f'/meetings/{zoom_meeting_id}/registrants/{registrant_id}')

    # ------------------------------------------------------------------
    # Webhook Validation & Signature Verification
    # ------------------------------------------------------------------

    def generate_url_validation_tokens(self, plain_token: str) -> Dict[str, str]:
        secret = self.webhook_secret_token
        if not secret:
            raise ZoomConfigError('ZOOM_WEBHOOK_SECRET_TOKEN is not configured.')
        encrypted = hmac.new(
            secret.encode('utf-8'),
            plain_token.encode('utf-8'),
            hashlib.sha256,
        ).hexdigest()
        return {
            'plainToken': plain_token,
            'encryptedToken': encrypted,
        }

    def verify_webhook_signature(self, raw_body: bytes, timestamp: str, signature: str) -> bool:
        secret = self.webhook_secret_token
        if not secret:
            # If no webhook secret is configured, cannot cryptographically verify
            return False
        if not timestamp or not signature:
            return False
        body_text = raw_body.decode('utf-8', errors='replace')
        message = f'v0:{timestamp}:{body_text}'.encode('utf-8')
        expected_hash = hmac.new(secret.encode('utf-8'), message, hashlib.sha256).hexdigest()
        expected_sig = f'v0={expected_hash}'
        return hmac.compare_digest(expected_sig, signature)


zoom_service = ZoomAPIService()
