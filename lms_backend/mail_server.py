"""
Standalone Local SMTP Mail Server + Web Inbox Viewer for LMS Development.

Runs in its own individual terminal and receives all emails sent by Django
(account creation credentials, password reset OTPs, notifications, etc.).

Usage:
    python mail_server.py
    python mail_server.py --host 127.0.0.1 --port 1025 --web-port 8025
    python mail_server.py --no-web
"""

from __future__ import annotations

import argparse
import asyncio
import email
import email.policy
import html
import json
import os
import re
import sys
import threading
from collections import deque
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any


MAX_STORED_MESSAGES = 200


class MailInboxStore:
    """Thread-safe in-memory store for captured SMTP messages and delivery stats."""

    def __init__(self, maxlen: int = MAX_STORED_MESSAGES) -> None:
        self._lock = threading.Lock()
        self._messages: deque[dict[str, Any]] = deque(maxlen=maxlen)
        self._failures: deque[dict[str, Any]] = deque(maxlen=maxlen)
        self._seq = 0
        self._sent_count = 0
        self._failed_count = 0

    def add(self, record: dict[str, Any]) -> tuple[dict[str, Any], dict[str, int]]:
        with self._lock:
            self._seq += 1
            self._sent_count += 1
            entry = {'id': self._seq, 'status': 'sent', **record}
            self._messages.appendleft(entry)
            stats = {
                'sent_count': self._sent_count,
                'failed_count': self._failed_count,
            }
            return entry, stats

    def record_failure(self, *, mail_from: str, rcpt_to: list[str], reason: str) -> tuple[dict[str, Any], dict[str, int]]:
        with self._lock:
            self._failed_count += 1
            failure = {
                'id': self._failed_count,
                'received_at': datetime.now(timezone.utc).astimezone().strftime('%Y-%m-%d %H:%M:%S %Z'),
                'mail_from': mail_from,
                'rcpt_to': rcpt_to,
                'reason': reason,
            }
            self._failures.appendleft(failure)
            stats = {
                'sent_count': self._sent_count,
                'failed_count': self._failed_count,
            }
            return failure, stats

    def get_stats(self) -> dict[str, int]:
        with self._lock:
            return {
                'sent_count': self._sent_count,
                'failed_count': self._failed_count,
                'total_count': self._sent_count + self._failed_count,
            }

    def list_messages(self) -> list[dict[str, Any]]:
        with self._lock:
            return list(self._messages)

    def list_failures(self) -> list[dict[str, Any]]:
        with self._lock:
            return list(self._failures)

    def clear(self) -> None:
        with self._lock:
            self._messages.clear()
            self._failures.clear()
            self._sent_count = 0
            self._failed_count = 0


def _strip_html(raw_html: str) -> str:
    text = re.sub(r'<style[^>]*>.*?</style>', ' ', raw_html, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r'<script[^>]*>.*?</script>', ' ', text, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r'<br\s*/?>', '\n', text, flags=re.IGNORECASE)
    text = re.sub(r'</(p|div|tr|li|h[1-6])>', '\n', text, flags=re.IGNORECASE)
    text = re.sub(r'<[^>]+>', '', text)
    text = html.unescape(text)
    lines = [line.strip() for line in text.splitlines()]
    return '\n'.join(line for line in lines if line)


def parse_email_bytes(raw_bytes: bytes, mail_from: str, rcpt_tos: list[str]) -> dict[str, Any]:
    """Parse raw RFC 5322 email bytes into structured metadata and text/HTML bodies."""
    msg = email.message_from_bytes(raw_bytes, policy=email.policy.default)
    subject = str(msg.get('Subject') or '(No Subject)')
    from_header = str(msg.get('From') or mail_from or '')
    to_header = str(msg.get('To') or ', '.join(rcpt_tos))
    cc_header = str(msg.get('Cc') or '')
    date_header = str(msg.get('Date') or '')

    text_parts: list[str] = []
    html_parts: list[str] = []

    if msg.is_multipart():
        for part in msg.walk():
            if part.is_multipart():
                continue
            disposition = str(part.get_content_disposition() or '')
            if disposition.lower() == 'attachment':
                continue
            ctype = part.get_content_type()
            try:
                content = part.get_content()
            except Exception:
                payload = part.get_payload(decode=True) or b''
                content = payload.decode('utf-8', errors='replace')
            if not isinstance(content, str):
                content = str(content)
            if ctype == 'text/plain':
                text_parts.append(content)
            elif ctype == 'text/html':
                html_parts.append(content)
    else:
        ctype = msg.get_content_type()
        try:
            content = msg.get_content()
        except Exception:
            payload = msg.get_payload(decode=True) or b''
            content = payload.decode('utf-8', errors='replace')
        if not isinstance(content, str):
            content = str(content)
        if ctype == 'text/html':
            html_parts.append(content)
        else:
            text_parts.append(content)

    text_body = '\n\n'.join(p.strip() for p in text_parts if p.strip())
    html_body = '\n\n'.join(p.strip() for p in html_parts if p.strip())
    if not text_body and html_body:
        text_body = _strip_html(html_body)

    return {
        'received_at': datetime.now(timezone.utc).astimezone().strftime('%Y-%m-%d %H:%M:%S %Z'),
        'mail_from': mail_from,
        'rcpt_to': rcpt_tos,
        'from': from_header,
        'to': to_header,
        'cc': cc_header,
        'subject': subject,
        'date': date_header,
        'text_body': text_body,
        'html_body': html_body,
        'raw_size': len(raw_bytes),
    }


def print_email_to_terminal(record: dict[str, Any], stats: dict[str, int]) -> None:
    """Print a clean, readable summary of a captured email and counters to stdout."""
    border = '=' * 72
    sub_border = '-' * 72
    print(f"\n{border}", flush=True)
    print(
        f" [MAIL #{record.get('id', '?')}] SENT at {record['received_at']} "
        f"| Sent: {stats['sent_count']} | Failed: {stats['failed_count']}",
        flush=True,
    )
    print(sub_border, flush=True)
    print(f" From    : {record['from'] or record['mail_from']}", flush=True)
    print(f" To      : {record['to'] or ', '.join(record['rcpt_to'])}", flush=True)
    if record.get('cc'):
        print(f" Cc      : {record['cc']}", flush=True)
    print(f" Subject : {record['subject']}", flush=True)
    print(sub_border, flush=True)
    body = record.get('text_body') or '(Empty body)'
    print(body, flush=True)
    print(f"{border}\n", flush=True)


def print_failure_to_terminal(failure: dict[str, Any], stats: dict[str, int]) -> None:
    """Print a failed SMTP delivery attempt and updated counters to stdout."""
    border = '=' * 72
    print(f"\n{border}", flush=True)
    print(
        f" [MAIL FAILED #{failure.get('id', '?')}] {failure['received_at']} "
        f"| Sent: {stats['sent_count']} | Failed: {stats['failed_count']}",
        flush=True,
    )
    print(f" From   : {failure.get('mail_from') or '(unknown)'}", flush=True)
    print(f" To     : {', '.join(failure.get('rcpt_to') or []) or '(none)'}", flush=True)
    print(f" Reason : {failure.get('reason')}", flush=True)
    print(f"{border}\n", flush=True)


class AsyncSMTPServer:
    """Minimal RFC 5321 asyncio SMTP server supporting PLAIN/LOGIN auth and DATA."""

    def __init__(self, host: str, port: int, store: MailInboxStore) -> None:
        self.host = host
        self.port = port
        self.store = store
        self._server: asyncio.AbstractServer | None = None

    async def start(self) -> None:
        self._server = await asyncio.start_server(self._handle_client, self.host, self.port)

    async def stop(self) -> None:
        if self._server is not None:
            self._server.close()
            await self._server.wait_closed()

    async def _send_line(self, writer: asyncio.StreamWriter, line: str) -> None:
        writer.write((line + '\r\n').encode('utf-8'))
        await writer.drain()

    async def _handle_client(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        mail_from = ''
        rcpt_tos: list[str] = []
        in_data = False
        data_lines: list[bytes] = []
        auth_stage: str | None = None

        try:
            await self._send_line(writer, f'220 {self.host} LMS Local SMTP Mail Server ready')

            while True:
                raw_line = await reader.readline()
                if not raw_line:
                    break

                if in_data:
                    stripped = raw_line.rstrip(b'\r\n')
                    if stripped == b'.':
                        in_data = False
                        raw_bytes = b'\r\n'.join(data_lines)
                        data_lines.clear()
                        try:
                            record = parse_email_bytes(raw_bytes, mail_from, list(rcpt_tos))
                            stored, stats = self.store.add(record)
                            print_email_to_terminal(stored, stats)
                            mail_from = ''
                            rcpt_tos.clear()
                            await self._send_line(writer, '250 2.0.0 OK: message queued')
                        except Exception as exc:
                            failure, stats = self.store.record_failure(
                                mail_from=mail_from,
                                rcpt_to=list(rcpt_tos),
                                reason=f'Failed to parse email payload: {exc}',
                            )
                            print_failure_to_terminal(failure, stats)
                            await self._send_line(writer, '554 5.6.0 Error: invalid message payload')
                        continue

                    if stripped.startswith(b'..'):
                        stripped = stripped[1:]
                    data_lines.append(stripped)
                    continue

                line = raw_line.decode('utf-8', errors='replace').strip()
                if auth_stage == 'plain_wait':
                    auth_stage = None
                    await self._send_line(writer, '235 2.7.0 Authentication successful')
                    continue
                if auth_stage == 'login_user':
                    auth_stage = 'login_pass'
                    await self._send_line(writer, '334 UGFzc3dvcmQ6')
                    continue
                if auth_stage == 'login_pass':
                    auth_stage = None
                    await self._send_line(writer, '235 2.7.0 Authentication successful')
                    continue

                if not line:
                    await self._send_line(writer, '500 5.5.2 Error: bad syntax')
                    continue

                parts = line.split(' ', 1)
                cmd = parts[0].upper()
                arg = parts[1].strip() if len(parts) > 1 else ''

                if cmd == 'EHLO':
                    domain = arg or 'localhost'
                    await self._send_line(writer, f'250-{self.host} Hello {domain}')
                    await self._send_line(writer, '250-SIZE 33554432')
                    await self._send_line(writer, '250-8BITMIME')
                    await self._send_line(writer, '250-SMTPUTF8')
                    await self._send_line(writer, '250 AUTH PLAIN LOGIN')
                elif cmd == 'HELO':
                    domain = arg or 'localhost'
                    await self._send_line(writer, f'250 {self.host} Hello {domain}')
                elif cmd == 'AUTH':
                    auth_parts = arg.split(' ', 1)
                    mech = auth_parts[0].upper() if auth_parts else ''
                    if mech == 'PLAIN':
                        if len(auth_parts) > 1 and auth_parts[1].strip():
                            await self._send_line(writer, '235 2.7.0 Authentication successful')
                        else:
                            auth_stage = 'plain_wait'
                            await self._send_line(writer, '334 ')
                    elif mech == 'LOGIN':
                        if len(auth_parts) > 1 and auth_parts[1].strip():
                            auth_stage = 'login_pass'
                            await self._send_line(writer, '334 UGFzc3dvcmQ6')
                        else:
                            auth_stage = 'login_user'
                            await self._send_line(writer, '334 VXNlcm5hbWU6')
                    else:
                        await self._send_line(writer, '504 5.5.4 Unrecognized authentication type')
                elif cmd == 'MAIL':
                    match = re.search(r'FROM:\s*<([^>]*)>', arg, re.IGNORECASE)
                    mail_from = match.group(1) if match else arg.replace('FROM:', '').strip()
                    rcpt_tos.clear()
                    await self._send_line(writer, '250 2.1.0 OK')
                elif cmd == 'RCPT':
                    match = re.search(r'TO:\s*<([^>]*)>', arg, re.IGNORECASE)
                    addr = match.group(1) if match else arg.replace('TO:', '').strip()
                    if addr:
                        rcpt_tos.append(addr)
                    await self._send_line(writer, '250 2.1.5 OK')
                elif cmd == 'DATA':
                    if not rcpt_tos:
                        failure, stats = self.store.record_failure(
                            mail_from=mail_from,
                            rcpt_to=list(rcpt_tos),
                            reason='503 5.5.1 Error: need RCPT command',
                        )
                        print_failure_to_terminal(failure, stats)
                        await self._send_line(writer, '503 5.5.1 Error: need RCPT command')
                    else:
                        in_data = True
                        data_lines.clear()
                        await self._send_line(writer, '354 End data with <CR><LF>.<CR><LF>')
                elif cmd == 'RSET':
                    mail_from = ''
                    rcpt_tos.clear()
                    in_data = False
                    data_lines.clear()
                    await self._send_line(writer, '250 2.0.0 OK')
                elif cmd == 'NOOP':
                    await self._send_line(writer, '250 2.0.0 OK')
                elif cmd == 'VRFY':
                    await self._send_line(writer, '252 2.1.5 Cannot VRFY user')
                elif cmd == 'QUIT':
                    await self._send_line(writer, '221 2.0.0 Bye')
                    break
                else:
                    await self._send_line(writer, f'502 5.5.2 Command not implemented: {cmd}')
        except (ConnectionResetError, BrokenPipeError, asyncio.CancelledError):
            if in_data:
                failure, stats = self.store.record_failure(
                    mail_from=mail_from,
                    rcpt_to=list(rcpt_tos),
                    reason='Client disconnected before finishing DATA transmission',
                )
                print_failure_to_terminal(failure, stats)
        finally:
            try:
                writer.close()
                await writer.wait_closed()
            except Exception:
                pass


WEB_INBOX_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>LMS Local Mail Server Inbox</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: #f8fafc; color: #0f172a; }
    header { background: #064e3b; color: #fff; padding: 14px 24px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    header h1 { margin: 0; font-size: 18px; }
    header p { margin: 2px 0 0; font-size: 12px; color: #a7f3d0; }
    .stats { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .stat-pill { padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; }
    .stat-sent { background: rgba(16, 185, 129, 0.22); border: 1px solid rgba(167, 243, 208, 0.45); color: #ecfdf5; }
    .stat-failed { background: rgba(244, 63, 94, 0.24); border: 1px solid rgba(253, 164, 175, 0.45); color: #ffe4e6; }
    .actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    button { border: 0; border-radius: 8px; padding: 8px 14px; font-weight: 600; font-size: 12px; cursor: pointer; }
    .btn-refresh { background: #10b981; color: #fff; }
    .btn-clear { background: #e11d48; color: #fff; }
    .layout { display: grid; grid-template-columns: 360px 1fr; height: calc(100vh - 64px); }
    .list { border-right: 1px solid #e2e8f0; background: #fff; overflow-y: auto; }
    .item { padding: 14px 16px; border-bottom: 1px solid #f1f5f9; cursor: pointer; }
    .item:hover { background: #f0fdf4; }
    .item.active { background: #ecfdf5; border-left: 4px solid #059669; }
    .item-subj { font-weight: 700; font-size: 14px; color: #0f172a; margin-bottom: 4px; }
    .item-meta { font-size: 12px; color: #475569; }
    .item-time { font-size: 11px; color: #94a3b8; margin-top: 4px; }
    .viewer { padding: 24px; overflow-y: auto; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; box-shadow: 0 1px 3px rgba(0,0,0,.05); }
    .meta-grid { display: grid; grid-template-columns: 90px 1fr; gap: 6px 12px; font-size: 13px; border-bottom: 1px solid #e2e8f0; padding-bottom: 14px; margin-bottom: 16px; }
    .meta-label { font-weight: 700; color: #64748b; }
    .tabs { display: flex; gap: 8px; margin-bottom: 12px; }
    .tab { background: #f1f5f9; color: #334155; }
    .tab.active { background: #059669; color: #fff; }
    pre { white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; line-height: 1.5; background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #e2e8f0; }
    iframe { width: 100%; min-height: 440px; border: 1px solid #e2e8f0; border-radius: 8px; background: #fff; }
    .empty { padding: 48px 24px; text-align: center; color: #64748b; font-size: 14px; }
    @media (max-width: 820px) { .layout { grid-template-columns: 1fr; height: auto; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>LMS Local Mail Server Inbox</h1>
      <p id="status">Loading messages...</p>
    </div>
    <div class="actions">
      <div class="stats">
        <span class="stat-pill stat-sent">Sent: <strong id="sentCount">0</strong></span>
        <span class="stat-pill stat-failed">Failed: <strong id="failedCount">0</strong></span>
      </div>
      <button class="btn-refresh" onclick="loadMessages()">Refresh</button>
      <button class="btn-clear" onclick="clearMessages()">Clear Inbox</button>
    </div>
  </header>
  <div class="layout">
    <div class="list" id="msgList"></div>
    <div class="viewer" id="msgViewer">
      <div class="empty">Select an email on the left to inspect its contents.</div>
    </div>
  </div>
  <script>
    let messages = [];
    let selectedId = null;
    let viewMode = 'html';

    function esc(s) {
      return String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }

    async function loadMessages() {
      try {
        const res = await fetch('/api/messages');
        const data = await res.json();
        messages = data.messages || [];
        const sentCount = Number(data.sent_count ?? messages.length);
        const failedCount = Number(data.failed_count ?? 0);
        document.getElementById('sentCount').textContent = String(sentCount);
        document.getElementById('failedCount').textContent = String(failedCount);
        document.getElementById('status').textContent =
          `${messages.length} captured email(s) • Sent: ${sentCount} • Failed: ${failedCount}`;
        if (messages.length && !messages.some(m => m.id === selectedId)) {
          selectedId = messages[0].id;
        }
        renderList();
        renderViewer();
      } catch (e) {
        document.getElementById('status').textContent = 'Disconnected from mail server';
      }
    }

    async function clearMessages() {
      await fetch('/api/messages/clear', { method: 'POST' });
      selectedId = null;
      await loadMessages();
    }

    function selectMsg(id) {
      selectedId = id;
      renderList();
      renderViewer();
    }

    function setMode(mode) {
      viewMode = mode;
      renderViewer();
    }

    function renderList() {
      const el = document.getElementById('msgList');
      if (!messages.length) {
        el.innerHTML = '<div class="empty">No emails captured yet.<br/>Create a user or trigger Forgot Password OTP in LMS.</div>';
        return;
      }
      el.innerHTML = messages.map(m => `
        <div class="item ${m.id === selectedId ? 'active' : ''}" onclick="selectMsg(${m.id})">
          <div class="item-subj">${esc(m.subject)}</div>
          <div class="item-meta">To: ${esc(m.to || (m.rcpt_to || []).join(', '))}</div>
          <div class="item-time">#${m.id} &bull; ${esc(m.received_at)}</div>
        </div>
      `).join('');
    }

    function renderViewer() {
      const el = document.getElementById('msgViewer');
      const m = messages.find(x => x.id === selectedId);
      if (!m) {
        el.innerHTML = '<div class="empty">Select an email on the left to inspect its contents.</div>';
        return;
      }
      const hasHtml = Boolean(m.html_body);
      const effectiveMode = (viewMode === 'html' && hasHtml) ? 'html' : 'text';
      el.innerHTML = `
        <div class="card">
          <h2 style="margin:0 0 14px;font-size:18px;">${esc(m.subject)}</h2>
          <div class="meta-grid">
            <div class="meta-label">From</div><div>${esc(m.from || m.mail_from)}</div>
            <div class="meta-label">To</div><div>${esc(m.to || (m.rcpt_to || []).join(', '))}</div>
            <div class="meta-label">Received</div><div>${esc(m.received_at)}</div>
          </div>
          <div class="tabs">
            ${hasHtml ? `<button class="tab ${effectiveMode === 'html' ? 'active' : ''}" onclick="setMode('html')">HTML Preview</button>` : ''}
            <button class="tab ${effectiveMode === 'text' ? 'active' : ''}" onclick="setMode('text')">Plain Text</button>
          </div>
          ${effectiveMode === 'html'
            ? `<iframe sandbox srcdoc="${esc(m.html_body)}"></iframe>`
            : `<pre>${esc(m.text_body || '(No text content)')}</pre>`}
        </div>
      `;
    }

    loadMessages();
    setInterval(loadMessages, 3000);
  </script>
</body>
</html>
"""


def start_web_inbox(host: str, port: int, store: MailInboxStore) -> ThreadingHTTPServer:
    """Start the lightweight HTTP web inbox viewer in a daemon thread."""

    class InboxHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return

        def _send_json(self, payload: dict[str, Any], status_code: int = 200) -> None:
            raw = json.dumps(payload).encode('utf-8')
            self.send_response(status_code)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self) -> None:  # noqa: N802
            if self.path.startswith('/api/messages'):
                msgs = store.list_messages()
                failures = store.list_failures()
                stats = store.get_stats()
                self._send_json({
                    'count': len(msgs),
                    'sent_count': stats['sent_count'],
                    'failed_count': stats['failed_count'],
                    'total_count': stats['total_count'],
                    'messages': msgs,
                    'failures': failures,
                })
                return

            body = WEB_INBOX_HTML.encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_POST(self) -> None:  # noqa: N802
            if self.path == '/api/messages/clear':
                store.clear()
                self._send_json({'cleared': True})
                return
            self._send_json({'error': 'Not found'}, status_code=404)

    httpd = ThreadingHTTPServer((host, port), InboxHandler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd


async def serve_mail_server(
    smtp_host: str = '127.0.0.1',
    smtp_port: int = 1025,
    web_host: str = '127.0.0.1',
    web_port: int = 8025,
    enable_web: bool = True,
) -> None:
    """Run the SMTP mail server (and optional Web Inbox) until interrupted."""
    store = MailInboxStore()
    smtp = AsyncSMTPServer(smtp_host, smtp_port, store)
    await smtp.start()

    httpd: ThreadingHTTPServer | None = None
    if enable_web:
        httpd = start_web_inbox(web_host, web_port, store)

    print('=' * 72, flush=True)
    print(' LMS LOCAL MAIL SERVER RUNNING', flush=True)
    print('=' * 72, flush=True)
    print(f' SMTP Server : {smtp_host}:{smtp_port}', flush=True)
    if enable_web:
        print(f' Web Inbox   : http://{web_host}:{web_port}', flush=True)
    print(f' Django .env : EMAIL_HOST={smtp_host}  EMAIL_PORT={smtp_port}  EMAIL_USE_TLS=False', flush=True)
    print(' Email Stats : Sent: 0  |  Failed: 0', flush=True)
    print(' Press Ctrl+C to stop the mail server.', flush=True)
    print('=' * 72, flush=True)

    try:
        while True:
            await asyncio.sleep(1)
    except (asyncio.CancelledError, KeyboardInterrupt):
        pass
    finally:
        await smtp.stop()
        if httpd is not None:
            httpd.shutdown()
            httpd.server_close()
        print('\nMail server stopped.', flush=True)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description='Run the LMS Local SMTP Mail Server.')
    parser.add_argument(
        '--host',
        default=os.getenv('MAIL_SERVER_HOST', '127.0.0.1'),
        help='SMTP bind host (default: 127.0.0.1)',
    )
    parser.add_argument(
        '--port',
        type=int,
        default=int(os.getenv('MAIL_SERVER_PORT', '1025')),
        help='SMTP bind port (default: 1025)',
    )
    parser.add_argument(
        '--web-host',
        default=os.getenv('MAIL_WEB_HOST', '127.0.0.1'),
        help='Web Inbox bind host (default: 127.0.0.1)',
    )
    parser.add_argument(
        '--web-port',
        type=int,
        default=int(os.getenv('MAIL_WEB_PORT', '8025')),
        help='Web Inbox bind port (default: 8025)',
    )
    parser.add_argument(
        '--no-web',
        action='store_true',
        help='Disable the HTTP Web Inbox viewer',
    )
    args = parser.parse_args(argv)

    try:
        asyncio.run(
            serve_mail_server(
                smtp_host=args.host,
                smtp_port=args.port,
                web_host=args.web_host,
                web_port=args.web_port,
                enable_web=not args.no_web,
            )
        )
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == '__main__':
    sys.exit(main())
