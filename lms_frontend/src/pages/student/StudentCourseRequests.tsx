import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Clock3, FileText, LoaderCircle, Search, Send, ShieldQuestion, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import { Course } from '../../types';

type CourseRequest = { id: number; course_id: number; message: string; status: string; decision_reason?: string; created_at: string };
const statusMeta: Record<string, { label: string; className: string; icon: React.ComponentType<{ className?: string }> }> = {
  pending: { label: 'Waiting for review', className: 'bg-amber-50 text-amber-800 ring-amber-200', icon: Clock3 },
  under_review: { label: 'Under review', className: 'bg-sky-50 text-sky-800 ring-sky-200', icon: Search },
  needs_info: { label: 'More information needed', className: 'bg-violet-50 text-violet-800 ring-violet-200', icon: ShieldQuestion },
  approved: { label: 'Approved', className: 'bg-emerald-50 text-emerald-800 ring-emerald-200', icon: CheckCircle2 },
  rejected: { label: 'Not approved', className: 'bg-rose-50 text-rose-800 ring-rose-200', icon: XCircle },
};

export const StudentCourseRequests: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [requests, setRequests] = useState<CourseRequest[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [requestRows, courseRows] = await Promise.all([
        api.getStudentCourseRequests(),
        api.getCourses({ approval_status: 'approved' }),
      ]);
      setRequests(requestRows);
      setCourses(courseRows);
    } catch {
      setError('We could not load your course requests. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const courseById = useMemo(() => new Map(courses.map((course) => [course.id, course])), [courses]);
  const requestedIds = new Set(requests.filter((row) => ['pending', 'under_review', 'approved'].includes(row.status)).map((row) => row.course_id));
  const availableCourses = courses.filter((course) => !requestedIds.has(course.id) && course.title.toLowerCase().includes(search.toLowerCase()));

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!courseId) return;
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      await api.createStudentCourseRequest(Number(courseId), message.trim());
      setCourseId('');
      setMessage('');
      setNotice('Your request was sent. You can follow its status below.');
      await load();
    } catch {
      setError('Your request could not be submitted. The course may already have an active request.');
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="mx-auto w-full max-w-6xl space-y-6 pb-10">
    <header className="rounded-[28px] bg-gradient-to-br from-[#064e3b] via-[#047857] to-[#0f766e] px-6 py-7 text-white shadow-lg shadow-emerald-950/10 sm:px-9 sm:py-9">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-100">Course access</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Request a course and track your access</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-emerald-50/90">Choose a published course to request. Staff review your request before protected lessons become available.</p>
      <a href="#request-form" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Choose a course <ArrowRight className="h-4 w-4" /></a>
    </header>

    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

    <section className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Send className="h-5 w-5" /></span><div><h2 className="font-bold text-slate-900">Start a request</h2><p className="mt-0.5 text-xs text-slate-500">You can request each course once while a request is active.</p></div></div>
        <form id="request-form" onSubmit={submitRequest} className="mt-5 space-y-4">
          <label className="block text-sm font-semibold text-slate-800">Find a course
            <span className="relative mt-2 block"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder="Search published courses" className="min-h-11 w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm font-normal outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" /></span>
          </label>
          <label className="block text-sm font-semibold text-slate-800">Published course
            <select value={courseId} onChange={(event) => setCourseId(event.target.value)} required className="mt-2 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100">
              <option value="">Choose a course</option>{availableCourses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-800">Message <span className="font-normal text-slate-500">(optional)</span>
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} maxLength={1000} placeholder="Share any context that may help Staff review your request." className="mt-2 w-full resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal outline-none placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100" />
          </label>
          <button type="submit" disabled={!courseId || submitting} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2">{submitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send request</button>
        </form>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
        <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-sky-700 shadow-sm"><FileText className="h-5 w-5" /></span><h2 className="font-bold text-slate-900">What happens next?</h2></div>
        <ol className="mt-5 space-y-4 text-sm text-slate-600">
          {[['1', 'Staff reviews your request'], ['2', 'Check the status here for updates'], ['3', 'After approval, open your enrolled course']].map(([number, label]) => <li key={number} className="flex items-start gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-emerald-800 ring-1 ring-slate-200">{number}</span><span className="pt-1">{label}</span></li>)}
        </ol>
        <p className="mt-5 rounded-xl bg-white p-3 text-xs leading-5 text-slate-500 ring-1 ring-slate-200">Submitting a request does not unlock protected lessons. Access starts after approval and enrollment.</p>
      </div>
    </section>

    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-xl font-bold tracking-tight text-slate-900">Your requests</h2><p className="mt-1 text-sm text-slate-500">Review current decisions and any notes from Staff.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{requests.length} total</span></div>
      {loading ? <div className="space-y-3" aria-label="Loading requests">{[1, 2].map((n) => <div key={n} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}</div> : requests.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center"><BookOpen className="mx-auto h-8 w-8 text-slate-400" /><h3 className="mt-3 font-semibold text-slate-900">No course requests yet</h3><p className="mt-1 text-sm text-slate-500">Choose a course above when you are ready to request access.</p></div> : <div className="space-y-3">{requests.map((request) => { const meta = statusMeta[request.status] || statusMeta.pending; const Icon = meta.icon; const course = courseById.get(request.course_id); return <article key={request.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><h3 className="font-semibold text-slate-900">{course?.title || `Course request #${request.course_id}`}</h3><p className="mt-1 text-xs text-slate-500">Submitted {new Date(request.created_at).toLocaleDateString([], { dateStyle: 'medium' })}</p></div><span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${meta.className}`}><Icon className="h-3.5 w-3.5" />{meta.label}</span></div>{request.message && <p className="mt-3 text-sm text-slate-600">Your note: {request.message}</p>}{request.decision_reason && <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm leading-5 text-slate-700">Staff note: {request.decision_reason}</p>}{request.status === 'approved' && <Link to="/student/my-courses" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-900">Go to my courses <ArrowRight className="h-4 w-4" /></Link>}</article>; })}</div>}
    </section>
  </div>;
};
