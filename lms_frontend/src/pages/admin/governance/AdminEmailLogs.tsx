import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  FileCode2,
  Loader2,
  Mail,
  MailCheck,
  RefreshCw,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import { api } from '../../../services/api';
import {
  AdminModal,
  AdminSectionHeader,
  AdminToast,
  AdminToastMessage,
} from '../../../components/admin';

type EmailLogStatus = 'queued' | 'sent' | 'delivered' | 'failed' | 'bounced';

interface EmailTemplateRecord {
  id: number;
  code: string;
  subject: string;
  body_text?: string;
  body_html?: string;
  is_active: boolean;
}

interface EmailLogRecord {
  id: number;
  recipient: string;
  subject: string;
  body_text?: string;
  template: number | null;
  status: EmailLogStatus;
  provider_message_id: string;
  error_message: string;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function emailStatusBadge(status: EmailLogStatus) {
  switch (status) {
    case 'delivered':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Delivered
        </span>
      );
    case 'sent':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[10px] font-bold text-teal-800">
          <Send className="h-3 w-3" aria-hidden="true" />
          Sent
        </span>
      );
    case 'queued':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Queued
        </span>
      );
    case 'bounced':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-800">
          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
          Bounced
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700">
          <XCircle className="h-3 w-3" aria-hidden="true" />
          Failed
        </span>
      );
  }
}

export const AdminEmailLogs: React.FC = () => {
  const [logs, setLogs] = useState<EmailLogRecord[]>([]);
  const [templates, setTemplates] = useState<EmailTemplateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EmailLogStatus>('all');
  const [templateFilter, setTemplateFilter] = useState<string>('all');
  const [inspectLog, setInspectLog] = useState<EmailLogRecord | null>(null);

  const [toast, setToast] = useState<AdminToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadData = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [logsData, templatesData] = await Promise.all([
        api.getEmailLogs(),
        api.getEmailTemplates().catch(() => [] as EmailTemplateRecord[]),
      ]);
      setLogs(logsData as EmailLogRecord[]);
      setTemplates(templatesData as EmailTemplateRecord[]);
    } catch {
      setLogs([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const templateMap = useMemo(
    () => new Map<number, EmailTemplateRecord>(templates.map((t) => [t.id, t])),
    [templates]
  );

  const counts = useMemo(
    () => ({
      all: logs.length,
      queued: logs.filter((l) => l.status === 'queued').length,
      sent: logs.filter((l) => l.status === 'sent').length,
      delivered: logs.filter((l) => l.status === 'delivered').length,
      failed: logs.filter((l) => l.status === 'failed').length,
      bounced: logs.filter((l) => l.status === 'bounced').length,
    }),
    [logs]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...logs]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .filter((log) => {
        if (statusFilter !== 'all' && log.status !== statusFilter) return false;
        if (templateFilter === 'none' && log.template !== null) return false;
        if (templateFilter !== 'all' && templateFilter !== 'none' && String(log.template) !== templateFilter) {
          return false;
        }
        if (!term) return true;
        const tpl = log.template ? templateMap.get(log.template) : undefined;
        return [
          `#${log.id}`,
          log.recipient,
          log.subject,
          tpl?.code || '',
          tpl?.subject || '',
          log.provider_message_id || '',
          log.error_message || '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(term);
      });
  }, [logs, search, statusFilter, templateFilter, templateMap]);

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast({ type: 'info', message: `${label} copied to clipboard.` });
    } catch {
      showToast({ type: 'warning', message: 'Clipboard access unavailable.' });
    }
  };

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      <AdminSectionHeader
        eyebrow="Outbound delivery"
        title="Email logs"
        description="Monitor transactional email status, template usage, provider IDs, and delivery error messages."
        actions={
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-teal-700' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">Total logs</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{counts.all}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-emerald-700">Sent & delivered</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">{counts.sent + counts.delivered}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {counts.delivered} delivered &bull; {counts.sent} sent
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-amber-700">Queued</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{counts.queued}</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-rose-700">Failed & bounced</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">{counts.failed + counts.bounced}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {counts.failed} failed &bull; {counts.bounced} bounced
          </p>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-80">
            <label htmlFor="email-logs-search" className="sr-only">
              Search email logs
            </label>
            <input
              id="email-logs-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search recipient, subject, template, or error..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-4 text-xs outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
            />
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="email-logs-template" className="text-xs font-semibold text-slate-500">
              Template
            </label>
            <select
              id="email-logs-template"
              value={templateFilter}
              onChange={(e) => setTemplateFilter(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
            >
              <option value="all">All templates</option>
              <option value="none">No template</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={String(tpl.id)}>
                  {tpl.code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'queued', 'sent', 'delivered', 'failed', 'bounced'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {st} ({counts[st]})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div role="status" className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-teal-700" aria-hidden="true" />
          Loading email logs...
        </div>
      ) : loadError ? (
        <div role="alert" className="space-y-2 rounded-2xl border border-rose-200 bg-white p-10 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-800">Could not load email logs</p>
          <p className="text-xs text-slate-500">Verify your connection or admin permissions and retry.</p>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <MailCheck className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">No email logs found</p>
          <p className="text-xs text-slate-500">
            {logs.length === 0
              ? 'Outbound transactional emails will be logged here.'
              : 'Try broadening your search or status filter.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          {/* Mobile cards */}
          <div className="space-y-3 p-3 lg:hidden">
            {filtered.map((log) => {
              const tpl = log.template ? templateMap.get(log.template) : undefined;
              return (
                <article key={log.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{log.subject}</p>
                      <p className="truncate text-xs text-slate-500">{log.recipient}</p>
                    </div>
                    {emailStatusBadge(log.status)}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                    {tpl ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                        <FileCode2 className="h-3 w-3" aria-hidden="true" />
                        {tpl.code}
                      </span>
                    ) : log.template ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                        Template #{log.template}
                      </span>
                    ) : null}
                    {log.error_message && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Error recorded
                      </span>
                    )}
                  </div>

                  {log.error_message && (
                    <p className="line-clamp-2 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 py-1.5 font-mono text-[11px] text-rose-800">
                      {log.error_message}
                    </p>
                  )}

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                    <span className="text-[11px] text-slate-500">
                      {formatDateTime(log.sent_at || log.created_at)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setInspectLog(log)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Inspect
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Recipient & subject</th>
                  <th className="px-5 py-3.5">Template</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Provider ID</th>
                  <th className="px-5 py-3.5">Sent / Created</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filtered.map((log) => {
                  const tpl = log.template ? templateMap.get(log.template) : undefined;
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="max-w-sm px-5 py-4">
                        <p className="font-bold text-slate-900">{log.subject}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                          <Mail className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="truncate">{log.recipient}</span>
                        </p>
                        {log.error_message && (
                          <p className="mt-1 line-clamp-1 font-mono text-[10px] font-semibold text-rose-600">
                            {log.error_message}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {tpl ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-semibold text-slate-700">
                            {tpl.code}
                          </span>
                        ) : log.template ? (
                          <span className="font-mono text-[11px] text-slate-500">#{log.template}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4">{emailStatusBadge(log.status)}</td>
                      <td className="max-w-[160px] truncate px-5 py-4 font-mono text-[11px] text-slate-500">
                        {log.provider_message_id || <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-5 py-4 text-[11px] text-slate-500 whitespace-nowrap">
                        {formatDateTime(log.sent_at || log.created_at)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setInspectLog(log)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AdminModal
        open={Boolean(inspectLog)}
        onClose={() => setInspectLog(null)}
        maxWidthClass="max-w-2xl"
        titleId="email-log-inspect-title"
        title={inspectLog ? `Email log #${inspectLog.id}` : 'Email log'}
        description={inspectLog?.subject}
        headerIcon={
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              inspectLog?.error_message || inspectLog?.status === 'failed' || inspectLog?.status === 'bounced'
                ? 'bg-rose-50 text-rose-600'
                : 'bg-teal-50 text-teal-700'
            }`}
          >
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
        }
        footer={
          <button
            type="button"
            onClick={() => setInspectLog(null)}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Close
          </button>
        }
      >
        {inspectLog && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Recipient</p>
                <p className="mt-0.5 break-all text-xs font-semibold text-slate-900">{inspectLog.recipient}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</p>
                <div className="mt-1">{emailStatusBadge(inspectLog.status)}</div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Template</p>
                {inspectLog.template ? (
                  <p className="mt-0.5 font-mono text-xs font-semibold text-slate-800">
                    {templateMap.get(inspectLog.template)?.code || `Template #${inspectLog.template}`}
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-slate-400">None</p>
                )}
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Provider message ID</p>
                {inspectLog.provider_message_id ? (
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="truncate font-mono text-xs text-slate-800">
                      {inspectLog.provider_message_id}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(inspectLog.provider_message_id, 'Message ID')}
                      aria-label="Copy provider message ID"
                      className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                    >
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <p className="mt-0.5 text-xs text-slate-400">—</p>
                )}
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Created at</p>
                <p className="mt-0.5 text-xs text-slate-700">{formatDateTime(inspectLog.created_at)}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Sent at</p>
                <p className="mt-0.5 text-xs text-slate-700">{formatDateTime(inspectLog.sent_at)}</p>
              </div>
            </div>

            {(() => {
              const linkedTpl = inspectLog.template ? templateMap.get(inspectLog.template) : undefined;
              const rawBody = (inspectLog.body_text || linkedTpl?.body_text || '').trim();
              const mailBody = rawBody.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n');
              const paragraphs = mailBody ? mailBody.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean) : [];
              return (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                      <Mail className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                      Mail Output Preview
                    </span>
                    {mailBody && (
                      <button
                        type="button"
                        onClick={() => copyText(mailBody, 'Email content')}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        Copy Body
                      </button>
                    )}
                  </div>
                  <div className="border-b border-slate-100 bg-slate-50/40 px-4 py-2.5 text-[11px] text-slate-600 space-y-1">
                    <p><span className="font-semibold text-slate-500">To:</span> {inspectLog.recipient}</p>
                    <p><span className="font-semibold text-slate-500">Subject:</span> {inspectLog.subject}</p>
                  </div>
                  <div className="max-h-64 overflow-y-auto p-4 space-y-3 text-xs leading-relaxed text-slate-800">
                    {paragraphs.length > 0 ? (
                      paragraphs.map((para, idx) => {
                        const isUrlOnly = /^https?:\/\/\S+$/i.test(para);
                        if (isUrlOnly) {
                          return (
                            <div key={idx} className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2">
                              <a
                                href={para}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono text-[11px] font-semibold text-teal-800 underline break-all hover:text-teal-950"
                              >
                                {para}
                              </a>
                            </div>
                          );
                        }
                        return (
                          <p key={idx} className="whitespace-pre-line break-words text-slate-700">
                            {para}
                          </p>
                        );
                      })
                    ) : (
                      <span className="italic text-slate-400">No email body content was recorded for this log.</span>
                    )}
                  </div>
                </div>
              );
            })()}

            {inspectLog.error_message ? (
              <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-800">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    Error message
                  </p>
                  <button
                    type="button"
                    onClick={() => copyText(inspectLog.error_message, 'Error message')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy
                  </button>
                </div>
                <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-rose-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-rose-900">
                  {inspectLog.error_message}
                </pre>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>No delivery errors were recorded for this email log.</span>
              </div>
            )}
          </div>
        )}
      </AdminModal>
    </div>
  );
};
