import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, X, RefreshCw, BookOpen, Clock3, UserRound, MessageSquare, LoaderCircle, Search } from 'lucide-react';
import { api } from '../../../services/api';

type EnrollmentRequest = {
  id: number;
  requester: number | { id?: number; email?: string; first_name?: string; last_name?: string };
  subject: string;
  description: string;
  status: string;
  created_at: string;
  metadata?: { course_id?: number; course_title?: string };
  requester_details?: { id: number; name: string; username?: string; email?: string; phone_number?: string; role?: string; date_joined?: string } | null;
  assigned_to_details?: { id: number; name: string; email?: string } | null;
  request_type_details?: { id: number; name: string; code: string } | null;
  course_details?: { id: number; title: string; slug?: string; status?: string; access_type?: string; estimated_duration_minutes?: number; available?: boolean } | null;
  resolved_at?: string | null;
};

export const AdminCourseEnrollmentRequests: React.FC = () => {
  const [requests, setRequests] = useState<EnrollmentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRequests(await api.getCourseEnrollmentRequests());
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Unable to load enrollment requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const decide = async (id: number, decision: 'approve' | 'reject') => {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      const result = decision === 'approve'
        ? await api.approveCourseEnrollmentRequest(id)
        : await api.rejectCourseEnrollmentRequest(id);
      setNotice(result.detail || (decision === 'approve' ? 'Request approved and student enrolled.' : 'Request rejected.'));
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Unable to update this request.');
    } finally {
      setBusyId(null);
    }
  };

  const pending = requests.filter(r => ['open', 'in_review'].includes(r.status));
  const approved = requests.filter(r => r.status === 'approved');
  const studentLabel = (value: EnrollmentRequest['requester']) =>
    typeof value === 'object' && value
      ? [value.first_name, value.last_name].filter(Boolean).join(' ') || value.email || `Student #${value.id || ''}`
      : `Student #${value}`;

  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter(item => {
      const student = [studentLabel(item.requester), item.requester_details?.email, item.requester_details?.phone_number].filter(Boolean).join(' ').toLowerCase();
      const course = (item.metadata?.course_title || item.subject || '').toLowerCase();
      const message = (item.description || '').toLowerCase();
      const matchesSearch = !query || student.includes(query) || course.includes(query) || message.includes(query) || String(item.id).includes(query);
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [requests, search, statusFilter]);

  const statusClass = (status: string) => {
    if (status === 'approved') return 'bg-emerald-50 text-emerald-700 ring-emerald-600/15';
    if (status === 'rejected' || status === 'closed') return 'bg-rose-50 text-rose-700 ring-rose-600/15';
    return 'bg-amber-50 text-amber-800 ring-amber-600/15';
  };

  return (
    <div className="w-full max-w-none space-y-5 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-teal-700">Student management</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">Course Enrollment Requests</h1>
          <p className="mt-1 text-sm text-slate-500">Review and manage student requests for course access.</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </header>

      <section aria-label="Enrollment request summary" className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-medium text-slate-500">Total requests</p><p className="mt-1 text-2xl font-bold text-slate-900">{requests.length}</p></div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4"><p className="text-xs font-medium text-amber-700">Awaiting review</p><p className="mt-1 text-2xl font-bold text-amber-900">{pending.length}</p></div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4"><p className="text-xs font-medium text-emerald-700">Approved</p><p className="mt-1 text-2xl font-bold text-emerald-900">{approved.length}</p></div>
      </section>

      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="font-bold text-slate-900">Requests</h2><p className="mt-0.5 text-xs text-slate-500">{filteredRequests.length} of {requests.length} requests</p></div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student, course..." className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10 sm:w-64" />
            </label>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter by status" className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-teal-500">
              <option value="all">All statuses</option><option value="open">Open</option><option value="in_review">In review</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="closed">Closed</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 px-4 py-16 text-sm text-slate-500"><LoaderCircle className="h-5 w-5 animate-spin text-teal-700" />Loading enrollment requests...</div>
        ) : filteredRequests.length === 0 ? (
          <div className="px-4 py-16 text-center"><BookOpen className="mx-auto h-9 w-9 text-slate-300" /><h3 className="mt-3 font-semibold text-slate-800">{requests.length ? 'No matching requests' : 'No enrollment requests yet'}</h3><p className="mt-1 text-sm text-slate-500">{requests.length ? 'Try changing your search or status filter.' : 'New student requests will appear here.'}</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1320px] divide-y divide-slate-200 text-left">
              <thead className="bg-slate-50">
                <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Request</th><th className="px-4 py-3">Student details</th><th className="px-4 py-3">Course details</th><th className="px-4 py-3">Request details</th><th className="px-4 py-3">Timeline</th><th className="px-4 py-3">Status / Assigned to</th><th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.map(item => {
                  const isPending = ['open', 'in_review'].includes(item.status);
                  return (
                    <tr key={item.id} className="align-top transition hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-4 text-sm font-semibold text-slate-700">#REQ-{String(item.id).padStart(4, '0')}</td>
                      <td className="px-4 py-4"><div className="flex items-start gap-2.5"><span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700"><UserRound className="h-4 w-4" /></span><div className="min-w-[150px]"><p className="text-sm font-semibold text-slate-800">{item.requester_details?.name || studentLabel(item.requester)}</p><p className="mt-1 text-xs text-slate-500">{item.requester_details?.email || 'Email not provided'}</p><p className="mt-1 text-xs text-slate-500">{item.requester_details?.phone_number || 'Phone not provided'}</p><p className="mt-1 text-[11px] text-slate-400">Student ID: {item.requester_details?.id || (typeof item.requester === 'number' ? item.requester : item.requester.id)}</p></div></div></td>
                      <td className="px-4 py-4"><div className="min-w-[150px]"><p className="text-sm font-semibold text-slate-800">{item.course_details?.title || item.metadata?.course_title || item.subject || 'Course request'}</p><p className="mt-1 text-xs text-slate-500">Course ID: {item.course_details?.id || item.metadata?.course_id || '—'}</p><p className="mt-1 text-xs capitalize text-slate-500">Access: {item.course_details?.access_type || '—'}</p><p className="mt-1 text-xs capitalize text-slate-500">Course status: {item.course_details?.status || '—'}</p></div></td>
                      <td className="px-4 py-4"><div className="min-w-[190px] max-w-[280px]"><p className="text-xs font-semibold text-slate-700">{item.request_type_details?.name || 'Course enrollment'}</p><p className="mt-1 whitespace-normal break-words text-sm text-slate-600">{item.description || 'No message provided'}</p><p className="mt-2 text-[11px] text-slate-400">Request ID: #{item.id}</p></div></td>
                      <td className="whitespace-nowrap px-4 py-4"><div className="space-y-1.5 text-xs text-slate-500"><p className="flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" />Submitted: {item.created_at ? new Date(item.created_at).toLocaleString() : '—'}</p>{item.resolved_at && <p>Resolved: {new Date(item.resolved_at).toLocaleString()}</p>}</div></td>
                      <td className="px-4 py-4"><div className="min-w-[120px]"><span className={\`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset \${statusClass(item.status)}\`}>{item.status.replace('_', ' ')}</span><p className="mt-2 text-xs text-slate-500">Assigned: {item.assigned_to_details?.name || 'Not assigned'}</p>{item.assigned_to_details?.email && <p className="mt-1 text-[11px] text-slate-400">{item.assigned_to_details.email}</p>}</div></td>
                      <td className="whitespace-nowrap px-4 py-4"><div className="flex justify-end gap-2">{isPending ? <><button type="button" disabled={busyId === item.id} onClick={() => void decide(item.id, 'reject')} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"><X className="h-3.5 w-3.5" />Reject</button><button type="button" disabled={busyId === item.id} onClick={() => void decide(item.id, 'approve')} className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50">{busyId === item.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}Approve</button></> : <span className="pr-2 text-xs text-slate-400">No actions</span>}</div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && filteredRequests.length > 0 && <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-400">Showing {filteredRequests.length} request{filteredRequests.length === 1 ? '' : 's'}</div>}
      </section>
      <p className="flex items-center gap-2 text-xs text-slate-400"><MessageSquare className="h-3.5 w-3.5" />Review the student message before approving course access.</p>
    </div>
  );
};
