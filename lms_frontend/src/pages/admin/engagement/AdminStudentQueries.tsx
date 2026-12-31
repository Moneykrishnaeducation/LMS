import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  LifeBuoy,
  Loader2,
  Lock,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  User as UserIcon,
  ChevronRight,
} from 'lucide-react';
import { api, apiClient } from '../../../services/api';
import {
  fetchAllPages,
  normalizeAdminCourse,
  normalizeAdminUser,
} from '../../../services/adminApiAdapter';
import type { Course, User } from '../../../types';
import { useAuth } from '../../../context/AuthContext';
import {
  AdminModal,
  AdminToast,
  AdminToastMessage,
} from '../../../components/admin';

type QueryStatus = 'open' | 'in_progress' | 'waiting' | 'resolved' | 'closed';
type QueryPriority = 'low' | 'normal' | 'high' | 'urgent';

interface StudentQueryRecord {
  id: number;
  student: number;
  course: number | null;
  assigned_to: number | null;
  subject: string;
  description: string;
  status: QueryStatus;
  priority: QueryPriority;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

interface QueryReplyRecord {
  id: number;
  query: number;
  author: number;
  message: string;
  attachment_url?: string;
  is_internal_note: boolean;
  created_at: string;
  updated_at: string;
}

const STATUS_OPTIONS: { value: QueryStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const PRIORITY_OPTIONS: { value: 'all' | QueryPriority; label: string }[] = [
  { value: 'all', label: 'All priorities' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'high', label: 'High' },
  { value: 'normal', label: 'Normal' },
  { value: 'low', label: 'Low' },
];

function userDisplayName(user?: User, fallbackId?: number | null): string {
  if (!user) return fallbackId ? `User #${fallbackId}` : 'Unassigned';
  const combined = `${user.first_name || ''} ${user.last_name || ''}`.trim();
  return combined || user.username || user.email || `User #${user.id}`;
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

function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function statusBadge(status: QueryStatus) {
  switch (status) {
    case 'resolved':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Resolved
        </span>
      );
    case 'closed':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">
          Closed
        </span>
      );
    case 'in_progress':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[10px] font-bold text-teal-800">
          <Clock className="h-3 w-3" aria-hidden="true" />
          In progress
        </span>
      );
    case 'waiting':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[10px] font-bold text-sky-700">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Waiting
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">
          <AlertCircle className="h-3 w-3" aria-hidden="true" />
          Open
        </span>
      );
  }
}

function priorityBadge(priority: QueryPriority) {
  switch (priority) {
    case 'urgent':
      return (
        <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-700">
          Urgent
        </span>
      );
    case 'high':
      return (
        <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
          High
        </span>
      );
    case 'low':
      return (
        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
          Low
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-700">
          Normal
        </span>
      );
  }
}

export const AdminStudentQueries: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [queries, setQueries] = useState<StudentQueryRecord[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | QueryStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | QueryPriority>('all');

  const [activeQuery, setActiveQuery] = useState<StudentQueryRecord | null>(null);
  const [replies, setReplies] = useState<QueryReplyRecord[]>([]);
  const [repliesLoading, setRepliesLoading] = useState(false);
  const [repliesError, setRepliesError] = useState(false);

  const [replyMessage, setReplyMessage] = useState('');
  const [replyAttachmentUrl, setReplyAttachmentUrl] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [postingReply, setPostingReply] = useState(false);
  const [updatingQueryId, setUpdatingQueryId] = useState<number | null>(null);

  const [toast, setToast] = useState<AdminToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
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
      const [queriesData, usersRes, coursesRes] = await Promise.all([
        api.getStudentQueries(),
        fetchAllPages(apiClient, '/api/admin/users/').catch(() => ({ items: [], totalCount: 0 })),
        fetchAllPages(apiClient, '/api/admin/courses/').catch(() => ({ items: [], totalCount: 0 })),
      ]);
      const normalizedUsers = usersRes.items.map(normalizeAdminUser);
      const userMapLocal = new Map<number, User>(normalizedUsers.map((u) => [u.id, u]));
      const normalizedCourses = coursesRes.items.map((c) =>
        normalizeAdminCourse(c, undefined, userMapLocal)
      );
      setQueries(queriesData as StudentQueryRecord[]);
      setUsers(normalizedUsers);
      setCourses(normalizedCourses);
    } catch {
      setQueries([]);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const userMap = useMemo(() => new Map<number, User>(users.map((u) => [u.id, u])), [users]);
  const courseMap = useMemo(() => new Map<number, Course>(courses.map((c) => [c.id, c])), [courses]);

  const assigneeCandidates = useMemo(
    () =>
      users
        .filter((u) => u.is_active && (u.role === 'admin' || u.role === 'staff' || u.role === 'instructor' || u.is_staff || u.is_superuser))
        .sort((a, b) => userDisplayName(a).localeCompare(userDisplayName(b))),
    [users]
  );

  const loadReplies = async (queryId: number) => {
    setRepliesLoading(true);
    setRepliesError(false);
    try {
      const data = await api.getQueryReplies(queryId);
      const sorted = (data as QueryReplyRecord[]).sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      setReplies(sorted);
    } catch {
      setReplies([]);
      setRepliesError(true);
    } finally {
      setRepliesLoading(false);
    }
  };

  const openThread = (query: StudentQueryRecord) => {
    setActiveQuery(query);
    setReplyMessage('');
    setReplyAttachmentUrl('');
    setIsInternalNote(false);
    void loadReplies(query.id);
  };

  const closeThread = () => {
    setActiveQuery(null);
    setReplies([]);
    setRepliesError(false);
    setReplyMessage('');
    setReplyAttachmentUrl('');
    setIsInternalNote(false);
  };

  const handleUpdateQuery = async (
    query: StudentQueryRecord,
    patch: { status?: QueryStatus; assigned_to?: number | null }
  ) => {
    setUpdatingQueryId(query.id);
    try {
      const payload: Record<string, unknown> = { ...patch };
      if (patch.status !== undefined) {
        payload.resolved_at = patch.status === 'resolved' ? new Date().toISOString() : null;
      }
      const updated = (await api.updateStudentQuery(query.id, payload)) as StudentQueryRecord;
      setQueries((prev) => prev.map((q) => (q.id === query.id ? { ...q, ...updated } : q)));
      setActiveQuery((prev) => (prev && prev.id === query.id ? { ...prev, ...updated } : prev));
      showToast({
        type: 'success',
        message:
          patch.status !== undefined
            ? `Query #${query.id} marked as ${patch.status.replace('_', ' ')}.`
            : `Updated assignee for query #${query.id}.`,
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Update failed',
        message: `Could not update query #${query.id}.`,
      });
    } finally {
      setUpdatingQueryId(null);
    }
  };

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuery || postingReply) return;
    const trimmedMessage = replyMessage.trim();
    if (!trimmedMessage) return;
    if (!currentUser?.id) {
      showToast({
        type: 'error',
        title: 'Session required',
        message: 'Could not identify the current admin author for this reply.',
      });
      return;
    }

    setPostingReply(true);
    try {
      const created = (await api.createQueryReply({
        query: activeQuery.id,
        author: currentUser.id,
        message: trimmedMessage,
        attachment_url: replyAttachmentUrl.trim() || '',
        is_internal_note: isInternalNote,
      })) as QueryReplyRecord;
      setReplies((prev) => [...prev, created]);
      setReplyMessage('');
      setReplyAttachmentUrl('');
      setIsInternalNote(false);
      showToast({
        type: 'success',
        message: isInternalNote ? 'Internal note added.' : 'Reply posted to thread.',
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Reply failed',
        message: 'Unable to post reply. Please check the message and attachment URL.',
      });
    } finally {
      setPostingReply(false);
    }
  };

  const counts = useMemo(
    () => ({
      all: queries.length,
      open: queries.filter((q) => q.status === 'open').length,
      in_progress: queries.filter((q) => q.status === 'in_progress').length,
      waiting: queries.filter((q) => q.status === 'waiting').length,
      resolved: queries.filter((q) => q.status === 'resolved').length,
      closed: queries.filter((q) => q.status === 'closed').length,
    }),
    [queries]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...queries]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .filter((q) => {
        if (statusFilter !== 'all' && q.status !== statusFilter) return false;
        if (priorityFilter !== 'all' && q.priority !== priorityFilter) return false;
        if (!term) return true;
        const student = userMap.get(q.student);
        const assignee = q.assigned_to ? userMap.get(q.assigned_to) : undefined;
        const course = q.course ? courseMap.get(q.course) : undefined;
        const haystack = [
          `#${q.id}`,
          q.subject,
          q.description,
          userDisplayName(student, q.student),
          student?.email || '',
          assignee ? userDisplayName(assignee, q.assigned_to) : '',
          course?.title || '',
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(term);
      });
  }, [queries, search, statusFilter, priorityFilter, userMap, courseMap]);

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      {/* Editorial Header */}
      <header className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0d3b2e] text-emerald-100 shadow-sm">
            <LifeBuoy className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-emerald-800">Support Desk</p>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">Student queries</h2>
            <p className="mt-0.5 text-xs text-slate-500">Triage learner questions, assign owners, and reply in thread.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-[#0d3b2e] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#134e3e] disabled:opacity-60 cursor-pointer sm:self-center"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      {/* Architectural Bento KPI Strip */}
      <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm lg:grid-cols-5 lg:divide-y-0">
        <div className="space-y-1 p-4">
          <span className="block h-1 w-7 rounded-full bg-slate-800" />
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">Total</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-950">{counts.all}</p>
        </div>
        <div className="space-y-1 p-4">
          <span className="block h-1 w-7 rounded-full bg-amber-500" />
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-amber-700">Open</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-amber-600">{counts.open}</p>
        </div>
        <div className="space-y-1 p-4">
          <span className="block h-1 w-7 rounded-full bg-teal-600" />
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-teal-700">In progress</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-teal-700">{counts.in_progress}</p>
        </div>
        <div className="space-y-1 p-4">
          <span className="block h-1 w-7 rounded-full bg-sky-500" />
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-sky-700">Waiting</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-sky-700">{counts.waiting}</p>
        </div>
        <div className="col-span-2 space-y-1 p-4 lg:col-span-1">
          <span className="block h-1 w-7 rounded-full bg-emerald-600" />
          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-emerald-700">Resolved</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-emerald-700">{counts.resolved}</p>
        </div>
      </div>

      {/* Segmented Toolbar */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <label htmlFor="student-queries-search" className="sr-only">
              Search student queries
            </label>
            <input
              id="student-queries-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, student, course, or assignee..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-4 text-xs font-medium text-slate-800 shadow-2xs outline-none transition focus:border-[#0d3b2e] focus:ring-2 focus:ring-[#0d3b2e]/15"
            />
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          </div>

          <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 shadow-2xs sm:justify-start">
            <span className="shrink-0 text-[10.5px] uppercase tracking-wider text-slate-400">Priority</span>
            <select
              id="student-queries-priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | QueryPriority)}
              className="h-10 bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer"
            >
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 p-1">
          {(['all', 'open', 'in_progress', 'waiting', 'resolved', 'closed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold capitalize transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#0d3b2e] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
              }`}
            >
              {st.replace('_', ' ')} ({counts[st]})
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div role="status" className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs font-medium text-slate-500">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#0d3b2e]" aria-hidden="true" />
          Loading student queries...
        </div>
      ) : loadError ? (
        <div role="alert" className="space-y-2 rounded-2xl border border-rose-200 bg-white p-10 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-800">Could not load student queries</p>
          <p className="text-xs text-slate-500">Check your connection or permissions and try again.</p>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex min-h-9 items-center rounded-xl bg-[#0d3b2e] px-4 text-xs font-bold text-white hover:bg-[#134e3e] cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="space-y-2 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <LifeBuoy className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-700">No student queries found</p>
          <p className="text-xs text-slate-500">
            {queries.length === 0
              ? 'Learner support queries will appear here once submitted.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600 lg:hidden">
            <span>Swipe horizontally to view all columns</span>
            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
          </div>

          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="bg-[#0d3b2e] text-[10.5px] font-bold uppercase tracking-[0.08em] text-emerald-50">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Query</th>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Student</th>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Course</th>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Assignee</th>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Priority</th>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Status</th>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Created</th>
                  <th className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filtered.map((q) => {
                  const student = userMap.get(q.student);
                  const course = q.course ? courseMap.get(q.course) : undefined;
                  const assignee = q.assigned_to ? userMap.get(q.assigned_to) : undefined;
                  return (
                    <tr key={q.id} className="align-middle transition-colors odd:bg-white even:bg-slate-50/40 hover:bg-emerald-50/40">
                      <td className="max-w-xs px-4 py-3.5 sm:px-5">
                        <p className="font-bold text-slate-900">
                          <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                            #{q.id}
                          </span>
                          {q.subject}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">{q.description}</p>
                      </td>
                      <td className="px-4 py-3.5 sm:px-5">
                        <p className="font-bold text-slate-900">{userDisplayName(student, q.student)}</p>
                        {student?.email && <p className="text-[11px] text-slate-500">{student.email}</p>}
                      </td>
                      <td className="px-4 py-3.5 text-[11px] text-slate-600 sm:px-5">
                        {course ? (
                          <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {course.title}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[11px] text-slate-600 sm:px-5">
                        {assignee ? (
                          <span className="font-semibold text-slate-800">
                            {userDisplayName(assignee, q.assigned_to)}
                          </span>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">{priorityBadge(q.priority)}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                        <label htmlFor={`query-status-${q.id}`} className="sr-only">
                          Status for query #{q.id}
                        </label>
                        <select
                          id={`query-status-${q.id}`}
                          value={q.status}
                          disabled={updatingQueryId === q.id}
                          onChange={(e) =>
                            handleUpdateQuery(q, { status: e.target.value as QueryStatus })
                          }
                          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold text-slate-800 outline-none focus:border-[#0d3b2e] focus:ring-2 focus:ring-[#0d3b2e]/15 disabled:opacity-60 cursor-pointer"
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-[11px] tabular-nums text-slate-500 sm:px-5">
                        {formatDateShort(q.created_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                        <button
                          type="button"
                          onClick={() => openThread(q)}
                          className="inline-flex min-h-8 items-center gap-1.5 rounded-xl bg-[#0d3b2e] px-3 text-[11px] font-bold text-white shadow-2xs transition hover:bg-[#134e3e] cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          Thread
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
        open={Boolean(activeQuery)}
        onClose={closeThread}
        maxWidthClass="max-w-3xl"
        titleId="student-query-thread-title"
        title={activeQuery ? `#${activeQuery.id} · ${activeQuery.subject}` : 'Query thread'}
        description={
          activeQuery
            ? `Opened ${formatDateTime(activeQuery.created_at)} by ${userDisplayName(
                userMap.get(activeQuery.student),
                activeQuery.student
              )}`
            : undefined
        }
        headerIcon={
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <LifeBuoy className="h-5 w-5" aria-hidden="true" />
          </div>
        }
      >
        {activeQuery && (
          <div className="space-y-5">
            {/* Controls bar */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
              <div>
                <label htmlFor="modal-query-status" className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Status
                </label>
                <select
                  id="modal-query-status"
                  value={activeQuery.status}
                  disabled={updatingQueryId === activeQuery.id}
                  onChange={(e) =>
                    handleUpdateQuery(activeQuery, { status: e.target.value as QueryStatus })
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 disabled:opacity-60"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="modal-query-assignee" className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Assigned owner
                </label>
                <select
                  id="modal-query-assignee"
                  value={activeQuery.assigned_to ?? ''}
                  disabled={updatingQueryId === activeQuery.id}
                  onChange={(e) =>
                    handleUpdateQuery(activeQuery, {
                      assigned_to: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 disabled:opacity-60"
                >
                  <option value="">Unassigned</option>
                  {assigneeCandidates.map((staff) => (
                    <option key={staff.id} value={staff.id}>
                      {userDisplayName(staff, staff.id)} ({staff.role})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Metadata + Original description */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                {statusBadge(activeQuery.status)}
                {priorityBadge(activeQuery.priority)}
                {activeQuery.course && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    <BookOpen className="h-3 w-3" aria-hidden="true" />
                    {courseMap.get(activeQuery.course)?.title || `Course #${activeQuery.course}`}
                  </span>
                )}
                {activeQuery.resolved_at && (
                  <span className="text-[11px] text-emerald-700">
                    Resolved {formatDateTime(activeQuery.resolved_at)}
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                {activeQuery.description}
              </p>
            </div>

            {/* Reply thread */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Conversation ({replies.length})
                </h3>
                <button
                  type="button"
                  onClick={() => loadReplies(activeQuery.id)}
                  disabled={repliesLoading}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${repliesLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Reload thread
                </button>
              </div>

              {repliesLoading ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                  <Loader2 className="mx-auto mb-1.5 h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
                  Loading replies...
                </div>
              ) : repliesError ? (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
                  Could not load replies for this query. Try reloading the thread.
                </div>
              ) : replies.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
                  No replies yet. Post a response or internal note below.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {replies.map((reply) => {
                    const author = userMap.get(reply.author);
                    const isStaffAuthor =
                      author && (author.role === 'admin' || author.role === 'staff' || author.role === 'instructor' || author.is_staff);
                    return (
                      <div
                        key={reply.id}
                        className={`rounded-xl border p-3.5 ${
                          reply.is_internal_note
                            ? 'border-dashed border-amber-300 bg-amber-50/70'
                            : isStaffAuthor
                              ? 'border-teal-200 bg-teal-50/40'
                              : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900">
                              {userDisplayName(author, reply.author)}
                            </span>
                            {reply.is_internal_note ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                Internal note
                              </span>
                            ) : author?.role ? (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                                {author.role}
                              </span>
                            ) : null}
                          </div>
                          <span className="text-[10px] text-slate-500">
                            {formatDateTime(reply.created_at)}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                          {reply.message}
                        </p>
                        {reply.attachment_url && (
                          <a
                            href={reply.attachment_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            View attachment
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Reply composer */}
            <form onSubmit={handlePostReply} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <label htmlFor="query-reply-message" className="mb-1 block text-xs font-bold text-slate-700">
                  {isInternalNote ? 'Add internal note' : 'Post a reply'}
                </label>
                <textarea
                  id="query-reply-message"
                  rows={3}
                  required
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder={
                    isInternalNote
                      ? 'Visible only to staff and administrators...'
                      : 'Write a helpful response to the student...'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <div>
                  <label htmlFor="query-reply-attachment" className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Attachment URL (optional)
                  </label>
                  <input
                    id="query-reply-attachment"
                    type="url"
                    value={replyAttachmentUrl}
                    onChange={(e) => setReplyAttachmentUrl(e.target.value)}
                    placeholder="https://..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>

                <button
                  type="submit"
                  disabled={postingReply || !replyMessage.trim()}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-teal-800 disabled:opacity-50"
                >
                  {postingReply ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{postingReply ? 'Sending…' : isInternalNote ? 'Save note' : 'Send reply'}</span>
                </button>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={isInternalNote}
                  onChange={(e) => setIsInternalNote(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Mark as internal note (not visible to student)</span>
              </label>
            </form>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
