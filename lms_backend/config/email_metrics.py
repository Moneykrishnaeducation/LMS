"""
Thread-safe in-process email delivery counters for Django terminal visibility.
"""

from __future__ import annotations

import logging
import sys
import threading

logger = logging.getLogger(__name__)

_lock = threading.Lock()
_sent_count = 0
_failed_count = 0


def _is_test_run() -> bool:
    return len(sys.argv) > 1 and sys.argv[1] == 'test'


def record_email_sent(*, to: str | list[str], subject: str, count: int = 1) -> dict[str, int]:
    """Increment the sent counter and print a status line to the server console."""
    global _sent_count
    with _lock:
        _sent_count += max(1, count)
        stats = {'sent_count': _sent_count, 'failed_count': _failed_count}

    recipients = ', '.join(to) if isinstance(to, (list, tuple)) else str(to)
    msg = (
        f"[LMS MAIL SENT] Sent: {stats['sent_count']} | Failed: {stats['failed_count']} "
        f"| To: {recipients} | Subject: {subject}"
    )
    logger.info(msg)
    if not _is_test_run():
        print(msg, flush=True)
    return stats


def record_email_failed(*, to: str | list[str], subject: str, error: str, count: int = 1) -> dict[str, int]:
    """Increment the failed counter and print a status line to the server console."""
    global _failed_count
    with _lock:
        _failed_count += max(1, count)
        stats = {'sent_count': _sent_count, 'failed_count': _failed_count}

    recipients = ', '.join(to) if isinstance(to, (list, tuple)) else str(to)
    msg = (
        f"[LMS MAIL FAILED] Sent: {stats['sent_count']} | Failed: {stats['failed_count']} "
        f"| To: {recipients} | Subject: {subject} | Error: {error}"
    )
    logger.warning(msg)
    if not _is_test_run():
        print(msg, flush=True)
    return stats


def get_email_stats() -> dict[str, int]:
    with _lock:
        return {'sent_count': _sent_count, 'failed_count': _failed_count}
