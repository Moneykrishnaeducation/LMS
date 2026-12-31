import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, BookOpen, CalendarDays, CheckCircle2, ClipboardList, Clock3, ExternalLink, FileText, Paperclip, RefreshCw, Send, X } from 'lucide-react';
import { api, apiClient } from '../../services/api';
import { fetchAllPages } from '../../services/adminApiAdapter';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

type Task = { id: number; course: number; title: string; instructions: string; attachment_url?: string; due_at?: string; max_score?: number | string | null; allow_late_submission: boolean };
type Submission = { id: number; assignment: number; text_answer: string; file_url: string; status: string; score?: number | string | null; max_score?: number | string | null; feedback?: string | null; graded_at?: string | null };

export const StudentAssignments: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [courses, setCourses] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'submitted'>('all');
  const [selected, setSelected] = useState<Task | null>(null);
  const [notes, setNotes] = useState('');
  const [url, setUrl] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const modalRef = useFocusTrap<HTMLDivElement>(Boolean(selected));
  useEscapeKey(Boolean(selected) && !saving, () => setSelected(null));

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [assignments, answers, dashboard] = await Promise.all([
        fetchAllPages(apiClient, '/api/student/assignments/'),
        fetchAllPages(apiClient, '/api/student/submissions/'),
        api.getStudentDashboard({ throwOnError: true }),
      ]);
      setTasks(assignments.items as Task[]);
      setSubmissions(answers.items as Submission[]);
      setCourses(Object.fromEntries(dashboard.enrollments.filter(e => e.course).map(e => [e.course.id, e.course.title])));
    } catch { setError('Assignments could not be loaded. Please try again.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const submissionFor = (id: number) => submissions.find(item => item.assignment === id);
  const isClosed = (task: Task) => Boolean(task.due_at && new Date(task.due_at).getTime() < Date.now() && !task.allow_late_submission);
  const openTask = (task: Task) => {
    const existing = submissionFor(task.id);
    setNotes(existing?.text_answer || ''); setUrl(existing?.file_url || '');
    setFormError(''); setNotice(''); setSelected(task);
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    if (!notes.trim() && !url.trim()) { setFormError('Add an answer or a link before submitting.'); return; }
    if (url.trim()) {
      try {
        const parsed = new URL(url.trim());
        if (!['https:', 'http:'].includes(parsed.protocol)) throw new Error();
      } catch { setFormError('Enter a valid HTTP or HTTPS link.'); return; }
    }
    setSaving(true); setFormError('');
    try {
      const existing = submissionFor(selected.id);
      const payload = { assignment: selected.id, text_answer: notes.trim(), file_url: url.trim() };
      if (existing) await apiClient.patch('/api/student/submissions/' + existing.id + '/', payload);
      else await apiClient.post('/api/student/submissions/', payload);
      setSelected(null); setNotice('Submission saved.');
      await load();
    } catch (err: any) {
      setFormError(err?.response?.data?.detail || 'Could not save the submission. Check the deadline and try again.');
    } finally { setSaving(false); }
  };
  const visible = tasks.filter(task => filter === 'all' || (filter === 'submitted' ? Boolean(submissionFor(task.id)) : !submissionFor(task.id)));

  const submittedCount = tasks.filter(task => Boolean(submissionFor(task.id))).length;
  const pendingCount = tasks.length - submittedCount;
  const overdueCount = tasks.filter(task => !submissionFor(task.id) && isClosed(task)).length;

  return <div className="mx-auto w-full max-w-6xl space-y-6 pb-10 sm:space-y-7">
    <header className="relative isolate overflow-hidden rounded-[26px] bg-gradient-to-br from-teal-950 via-teal-900 to-teal-700 px-5 py-7 text-white shadow-lg shadow-teal-950/10 sm:px-7 sm:py-8">
      <div className="pointer-events-none absolute -right-14 -top-20 h-64 w-64 rounded-full border-[34px] border-white/[0.06]" />
      <div className="pointer-events-none absolute -bottom-24 right-[24%] h-48 w-48 rounded-full bg-teal-300/10 blur-3xl" />
      <div className="relative flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold tracking-[0.16em] text-teal-50">
            <ClipboardList className="h-3.5 w-3.5" /> COURSEWORK
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Assignments</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-teal-50/85">Keep track of your coursework, check deadlines and submit your work in one place.</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-wait disabled:opacity-60">
          <RefreshCw className={'h-4 w-4 ' + (loading ? 'animate-spin' : '')} /> Refresh
        </button>
      </div>
    </header>

    <section aria-label="Assignment overview" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-600">Total assignments</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><FileText className="h-[18px] w-[18px]" /></span></div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950">{loading ? '—' : tasks.length}</p><p className="mt-1 text-xs text-slate-500">Across your enrolled courses</p>
      </article>
      <article className="rounded-2xl border border-amber-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-600">To do</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Clock3 className="h-[18px] w-[18px]" /></span></div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950">{loading ? '—' : pendingCount}</p><p className="mt-1 text-xs text-slate-500">{loading ? 'Checking deadlines…' : overdueCount ? overdueCount + ' past deadline' + (overdueCount === 1 ? '' : 's') : 'Awaiting your submission'}</p>
      </article>
      <article className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-600">Submitted</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-[18px] w-[18px]" /></span></div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950">{loading ? '—' : submittedCount}</p><p className="mt-1 text-xs text-slate-500">Work sent for review</p>
      </article>
    </section>

    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-bold tracking-tight text-slate-900">Your coursework</h2><p className="mt-1 text-sm text-slate-500">Select an assignment to review its instructions or manage your submission.</p></div>
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-sm" aria-label="Filter assignments">
          {(['all', 'pending', 'submitted'] as const).map(item => {
            const count = item === 'all' ? tasks.length : item === 'pending' ? pendingCount : submittedCount;
            return <button key={item} aria-pressed={filter === item} onClick={() => setFilter(item)} className={'inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-xs font-semibold capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ' + (filter === item ? 'bg-teal-800 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50')}>
              {item}<span className={'rounded-md px-1.5 py-0.5 text-[10px] ' + (filter === item ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-600')}>{loading ? '—' : count}</span>
            </button>;
          })}
        </div>
      </div>

      {notice && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"><CheckCircle2 className="h-4 w-4 shrink-0" />{notice}</p>}
      {error ? <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center"><AlertCircle className="h-5 w-5 shrink-0 text-rose-700" /><div className="flex-1"><p className="text-sm font-semibold text-rose-900">Assignments could not be loaded</p><p className="mt-1 text-sm text-rose-700">{error}</p></div><button onClick={() => void load()} className="min-h-10 rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-800 hover:bg-rose-100">Try again</button></div> :
      loading ? <div aria-label="Loading assignments" aria-busy="true" className="grid gap-4 md:grid-cols-2"><div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" /><div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" /></div> :
      !visible.length ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center sm:py-12">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-800"><ClipboardList className="h-7 w-7" /></span>
        <h3 className="mt-4 text-base font-bold text-slate-900">{tasks.length === 0 ? 'No assignments yet' : filter === 'pending' ? 'You’re all caught up' : 'No submitted assignments yet'}</h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">{tasks.length === 0 ? 'When an instructor assigns coursework for your enrolled courses, it will appear here.' : filter === 'pending' ? 'There are no assignments waiting for your submission.' : 'Your submitted work will appear here once you send an assignment.'}</p>
        {filter !== 'all' && tasks.length > 0 && <button onClick={() => setFilter('all')} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900">View all assignments <ArrowRight className="h-4 w-4" /></button>}
      </div> :
      <div className="grid gap-4 md:grid-cols-2">
        {visible.map(task => {
          const answer = submissionFor(task.id);
          const closed = isClosed(task);
          const statusLabel = answer ? (answer.status.charAt(0).toUpperCase() + answer.status.slice(1)) : closed ? 'Deadline passed' : 'Pending';
          const statusStyle = answer ? 'bg-emerald-50 text-emerald-800' : closed ? 'bg-rose-50 text-rose-800' : 'bg-amber-50 text-amber-800';
          return <article key={task.id} className="group flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-1.5 text-[11px] font-semibold text-teal-900"><BookOpen className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{courses[task.course] || 'Course'}</span></span>
              <span className={'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ' + statusStyle}>{answer ? <CheckCircle2 className="h-3 w-3" /> : closed ? <AlertCircle className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}{statusLabel}</span>
            </div>
            <h3 className="mt-4 text-base font-bold leading-snug text-slate-950">{task.title}</h3>
            <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">{task.instructions || 'Review the assignment details and prepare your submission.'}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span className={'inline-flex items-center gap-1.5 ' + (closed && !answer ? 'font-semibold text-rose-700' : '')}><CalendarDays className="h-3.5 w-3.5" />{task.due_at ? 'Due ' + new Date(task.due_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'No deadline'}</span>
              {task.allow_late_submission && <span className="text-teal-800">Late submissions allowed</span>}
            </div>
            <div className="mt-auto flex items-center justify-between gap-3 pt-4">
              {answer?.status === 'graded' && answer.score !== undefined && answer.score !== null ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                  Mark: {Number(answer.score)}{answer.max_score ?? task.max_score ? ` / ${Number(answer.max_score ?? task.max_score)}` : ''}
                </span>
              ) : (
                <span className="text-[11px] text-slate-400">{answer ? 'Submission recorded' : closed ? 'Submission window closed' : 'Action required'}</span>
              )}
              <button onClick={() => openTask(task)} className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl bg-teal-800 px-3.5 text-xs font-semibold text-white transition hover:bg-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">{answer?.status === 'graded' || closed ? 'View details' : answer ? 'Edit submission' : 'Submit work'}<ArrowRight className="h-3.5 w-3.5" /></button>
            </div>
          </article>;
        })}
      </div>}
    </section>

    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" onMouseDown={event => { if (event.target === event.currentTarget && !saving) setSelected(null); }}>
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="assignment-dialog-title" className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4"><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.15em] text-teal-800">Assignment details</p><h2 id="assignment-dialog-title" className="mt-1 text-xl font-bold leading-snug text-slate-950">{selected.title}</h2><p className="mt-1 text-xs text-slate-500">{courses[selected.course] || 'Course'}</p></div>
          <button aria-label="Close dialog" disabled={saving} onClick={() => setSelected(null)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-50"><X className="h-5 w-5" /></button></div>
        {selected.instructions && <div className="mt-4 rounded-xl bg-slate-50 p-4"><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Instructions</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{selected.instructions}</p></div>}
        {selected.attachment_url && <a href={selected.attachment_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-teal-800 hover:bg-teal-50"><Paperclip className="h-4 w-4" />Open assignment attachment <ExternalLink className="h-3.5 w-3.5" /></a>}
        <form onSubmit={submit} className="mt-5 space-y-4">
          <label className="block text-sm font-semibold text-slate-800">Written answer<textarea value={notes} readOnly={submissionFor(selected.id)?.status === 'graded' || isClosed(selected)} onChange={e => setNotes(e.target.value)} rows={5} placeholder="Write your answer or add notes about your work…" className="mt-2 block w-full resize-y rounded-xl border border-slate-300 p-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 read-only:bg-slate-50" /></label>
          <label className="block text-sm font-semibold text-slate-800">Link to your work<input type="url" value={url} readOnly={submissionFor(selected.id)?.status === 'graded' || isClosed(selected)} onChange={e => setUrl(e.target.value)} placeholder="https://" className="mt-2 block min-h-11 w-full rounded-xl border border-slate-300 px-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 read-only:bg-slate-50" /></label>
          <p className="text-xs leading-5 text-slate-500">You can provide a written response, a link to your work, or both.</p>
          {formError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{formError}</p>}
          {submissionFor(selected.id)?.status === 'graded' && (() => {
            const gradedSub = submissionFor(selected.id)!;
            const maxMarks = gradedSub.max_score ?? selected.max_score;
            return (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">
                    {gradedSub.score !== undefined && gradedSub.score !== null
                      ? `Mark: ${Number(gradedSub.score)}${maxMarks ? ` / ${Number(maxMarks)}` : ''}`
                      : 'Graded'}
                  </span>
                  {gradedSub.graded_at && (
                    <span className="text-xs text-emerald-700">
                      Graded {new Date(gradedSub.graded_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
                {gradedSub.feedback && (
                  <p className="text-xs text-emerald-800 whitespace-pre-wrap">
                    <span className="font-semibold">Feedback:</span> {gradedSub.feedback}
                  </p>
                )}
                <p className="text-xs text-emerald-700">This assignment has been graded. Your submission is read-only.</p>
              </div>
            );
          })()}
          {isClosed(selected) && !submissionFor(selected.id) && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">The deadline has passed and late submissions are not enabled for this assignment.</p>}
          {submissionFor(selected.id)?.status !== 'graded' && !isClosed(selected) &&
            <button disabled={saving} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-teal-800 px-5 text-sm font-semibold text-white transition hover:bg-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-50"><Send className="h-4 w-4" />{saving ? 'Saving submission…' : submissionFor(selected.id) ? 'Update submission' : 'Submit assignment'}</button>}
        </form>
      </div>
    </div>}
  </div>;
};
