import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardList, RefreshCw, X } from 'lucide-react';
import { api, apiClient } from '../../services/api';
import { fetchAllPages } from '../../services/adminApiAdapter';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

type Task = { id: number; course: number; title: string; instructions: string; attachment_url?: string; due_at?: string; allow_late_submission: boolean };
type Submission = { id: number; assignment: number; text_answer: string; file_url: string; status: string };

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

  return <div className="mx-auto max-w-6xl space-y-6 pb-10">
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
      <div><p className="text-xs font-bold uppercase tracking-wider text-teal-800">Coursework</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Assignments</h1>
        <p className="mt-2 text-sm text-slate-600">Review instructions and submit answers for your enrolled courses.</p></div>
      <button onClick={() => void load()} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold"><RefreshCw className="h-4 w-4" />Refresh</button>
    </header>
    <div className="flex flex-wrap gap-2">{(['all', 'pending', 'submitted'] as const).map(item =>
      <button key={item} aria-pressed={filter === item} onClick={() => setFilter(item)} className={'min-h-10 rounded-xl px-4 text-sm font-semibold capitalize ' + (filter === item ? 'bg-teal-800 text-white' : 'bg-white text-slate-700')}>{item}</button>)}</div>
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {error ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p> :
      loading ? <p role="status" className="text-sm text-slate-600">Loading assignments…</p> :
      !visible.length ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><ClipboardList className="mx-auto h-8 w-8 text-slate-400" /><p className="mt-3 text-sm text-slate-600">No assignments in this view.</p></div> :
      <div className="grid gap-4 md:grid-cols-2">{visible.map(task => {
        const answer = submissionFor(task.id);
        const closed = isClosed(task);
        return <article key={task.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-teal-800">{courses[task.course] || 'Course'}</p>
          <h2 className="mt-2 text-lg font-bold text-slate-900">{task.title}</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{task.instructions}</p>
          <p className="mt-3 text-xs text-slate-600">{task.due_at ? 'Due ' + new Date(task.due_at).toLocaleString() : 'No deadline set'}</p>
          <p className="mt-2 text-xs font-semibold text-teal-800">{answer ? answer.status : closed ? 'Deadline passed' : 'Pending'}</p>
          <button onClick={() => openTask(task)} className="mt-4 min-h-10 self-start rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white">{answer?.status === 'graded' || closed ? 'View submission' : answer ? 'Edit submission' : 'Submit answer'}</button>
        </article>;
      })}</div>}
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="assignment-dialog-title" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3"><h2 id="assignment-dialog-title" className="text-xl font-bold text-slate-900">{selected.title}</h2>
          <button aria-label="Close dialog" disabled={saving} onClick={() => setSelected(null)} className="rounded-lg p-2 text-slate-600"><X className="h-5 w-5" /></button></div>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <label className="block text-sm font-semibold text-slate-700">Written answer<textarea value={notes} readOnly={submissionFor(selected.id)?.status === 'graded' || isClosed(selected)} onChange={e => setNotes(e.target.value)} rows={5} className="mt-1 block w-full rounded-xl border border-slate-300 p-3 font-normal" /></label>
          <label className="block text-sm font-semibold text-slate-700">Link to your work<input type="url" value={url} readOnly={submissionFor(selected.id)?.status === 'graded' || isClosed(selected)} onChange={e => setUrl(e.target.value)} placeholder="https://" className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal" /></label>
          <p className="text-xs text-slate-500">Share a link to a document or repository if needed.</p>
          {formError && <p role="alert" className="text-sm text-rose-700">{formError}</p>}
          {submissionFor(selected.id)?.status !== 'graded' && !(selected.due_at && new Date(selected.due_at).getTime() < Date.now() && !selected.allow_late_submission) &&
            <button disabled={saving} className="min-h-11 rounded-xl bg-teal-800 px-5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save submission'}</button>}
        </form>
      </div>
    </div>}
  </div>;
};
