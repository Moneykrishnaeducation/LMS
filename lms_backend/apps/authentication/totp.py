"""
RFC 6238 TOTP (Time-based One-Time Password) helpers using Python's standard library.
Compatible with Google Authenticator, Microsoft Authenticator, Authy, and 1Password.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote


def generate_base32_secret(num_bytes: int = 20) -> str:
    return base64.b32encode(secrets.token_bytes(num_bytes)).decode('ascii').rstrip('=')


def _decode_base32_secret(secret: str) -> bytes:
    cleaned = secret.strip().replace(' ', '').upper()
    padding = (-len(cleaned)) % 8
    return base64.b32decode(cleaned + ('=' * padding), casefold=True)


def get_totp_code(secret: str, *, for_time: int | None = None, step: int = 30, digits: int = 6) -> str:
    if for_time is None:
        for_time = int(time.time())
    counter = int(for_time // step)
    key = _decode_base32_secret(secret)
    msg = struct.pack('>Q', counter)
    digest = hmac.new(key, msg, hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    binary = struct.unpack('>I', digest[offset : offset + 4])[0] & 0x7FFFFFFF
    otp = binary % (10 ** digits)
    return str(otp).zfill(digits)


def verify_totp_code(secret: str, code: str, *, valid_window: int = 1, step: int = 30, digits: int = 6) -> bool:
    cleaned_code = (code or '').strip().replace(' ', '')
    if not secret or not cleaned_code.isdigit() or len(cleaned_code) != digits:
        return False
    now = int(time.time())
    try:
        for offset in range(-valid_window, valid_window + 1):
            expected = get_totp_code(secret, for_time=now + (offset * step), step=step, digits=digits)
            if hmac.compare_digest(expected, cleaned_code):
                return True
    except Exception:
        return False
    return False


def build_otpauth_uri(secret: str, email: str, issuer: str = 'Moneykrishna Education') -> str:
    label = quote(f"{issuer}:{email}")
    issuer_param = quote(issuer)
    return f"otpauth://totp/{label}?secret={secret}&issuer={issuer_param}&algorithm=SHA1&digits=6&period=30"
