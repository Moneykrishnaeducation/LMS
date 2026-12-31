import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, MessageCircle, RefreshCw, Search, Send } from 'lucide-react';
import { api } from '../../../services/api';

type Question = {
  id: number; subject: string; description: string; status: string; priority?: string;
  course?: number; lesson?: number; student?: number; course_title?: string | null;
  lesson_title?: string | null; created_at: string;
};
type Reply = { id: number; author_name?: string; author_role?: string; message: string; created_at: string; is_internal_note?: boolean };

export const AdminLessonQandA: React.FC = () => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const loadQuestions = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const rows = await api.getStudentQueries();
      setQuestions(rows);
      setSelected(current => current && rows.some((row: Question) => row.id === current) ? current : rows[0]?.id ?? null);
    } catch (err: any) { setError(err?.response?.data?.detail || 'Unable to load student questions.'); }
    finally { setLoading(false); }
  }, []);

  const loadReplies = useCallback(async (id: number) => {
    try { setReplies(await api.getQueryReplies(id)); }
    catch (err: any) { setError(err?.response?.data?.detail || 'Unable to load replies.'); }
  }, []);

  useEffect(() => { void loadQuestions(); }, [loadQuestions]);
  useEffect(() => { if (selected !== null) void loadReplies(selected); else setReplies([]); }, [selected, loadReplies]);

  const active = questions.find(q => q.id === selected) || null;
  const filtered = questions.filter(q => [q.subject, q.description, String(q.id)].some(v => (v || '').toLowerCase().includes(search.toLowerCase())));

  const sendReply = async () => {
    if (!active || !draft.trim()) return;
    setSending(true); setError('');
    try {
      await api.replyToAdminStudentQuery(active.id, draft.trim());
      setDraft('');
      await loadReplies(active.id);
      await loadQuestions();
    } catch (err: any) { setError(err?.response?.data?.detail || 'Unable to send admin reply.'); }
    finally { setSending(false); }
  };

  const resolve = async () => {
    if (!active) return;
    try { await api.updateStudentQuery(active.id, { status: 'resolved' }); await loadQuestions(); }
    catch (err: any) { setError(err?.response?.data?.detail || 'Unable to resolve this question.'); }
  };

  return <div className="w-full space-y-5 p-4 sm:p-6 lg:p-8">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-indigo-700">Administration</p><h1 className="mt-1 text-2xl font-black text-slate-900">Student Lesson Q&amp;A</h1><p className="mt-1 text-sm text-slate-500">Review student questions and respond as an administrator.</p></div><button onClick={() => void loadQuestions()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"><RefreshCw className="h-4 w-4"/>Refresh</button></header>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <section className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">All questions</p><p className="mt-1 text-2xl font-bold">{questions.length}</p></div><div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs text-amber-700">Open</p><p className="mt-1 text-2xl font-bold text-amber-900">{questions.filter(q => !['resolved','closed'].includes(q.status)).length}</p></div><div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-xs text-emerald-700">Resolved</p><p className="mt-1 text-2xl font-bold text-emerald-900">{questions.filter(q => q.status === 'resolved').length}</p></div></section>
    <section className="grid min-h-[560px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[360px_minmax(0,1fr)]">
      <aside className="border-b border-slate-200 lg:border-b-0 lg:border-r"><div className="border-b border-slate-100 p-4"><h2 className="font-bold text-slate-900">Student questions</h2><label className="relative mt-3 block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search questions..." className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm"/></label></div><div className="max-h-[560px] overflow-y-auto p-2">{loading ? <p className="p-5 text-sm text-slate-500">Loading...</p> : filtered.length ? filtered.map(q => <button key={q.id} onClick={() => setSelected(q.id)} className={`mb-1 w-full rounded-xl p-3 text-left ${selected === q.id ? 'bg-indigo-50 ring-1 ring-indigo-200' : 'hover:bg-slate-50'}`}><div className="flex items-center justify-between gap-2"><span className="line-clamp-1 text-sm font-semibold text-slate-800">{q.subject}</span><span className="text-[10px] capitalize text-slate-500">{q.status.replace('_',' ')}</span></div><p className="mt-1 line-clamp-2 text-xs text-slate-500">{q.description}</p><p className="mt-2 text-[10px] text-slate-400">Student #{q.student ?? '—'} · {q.created_at ? new Date(q.created_at).toLocaleDateString() : ''}</p></button>) : <p className="p-6 text-center text-sm text-slate-500">No student questions found.</p>}</div></aside>
      <main className="flex min-w-0 flex-col">{active ? <><div className="border-b border-slate-100 p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold text-indigo-700">Question #{active.id}</p><h2 className="mt-1 text-lg font-bold text-slate-900">{active.subject}</h2><p className="mt-1 text-xs text-slate-500">Course #{active.course ?? '—'} · Lesson #{active.lesson ?? '—'} · Student #{active.student ?? '—'}</p></div><button onClick={() => void resolve()} disabled={['resolved','closed'].includes(active.status)} className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 disabled:opacity-50"><CheckCircle2 className="h-4 w-4"/>Mark resolved</button></div><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">{active.description}</p></div><div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-5">{replies.filter(r => !r.is_internal_note).map(r => <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-3"><div className="flex justify-between gap-2"><span className="text-xs font-bold text-slate-800">{r.author_name || 'Support team'}</span><span className="text-[10px] text-slate-400">{r.author_role || 'Staff/Admin'}</span></div><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{r.message}</p><p className="mt-1 text-[10px] text-slate-400">{r.created_at ? new Date(r.created_at).toLocaleString() : ''}</p></div>)}{!replies.length && <p className="text-center text-sm text-slate-400">No replies yet. Send the first response.</p>}</div><form onSubmit={e => { e.preventDefault(); void sendReply(); }} className="flex gap-2 border-t border-slate-100 p-4"><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write an administrator response..." className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-indigo-500"/><button disabled={sending || !draft.trim()} className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 text-sm font-bold text-white disabled:opacity-50">{sending ? 'Sending...' : 'Reply'}<Send className="h-4 w-4"/></button></form></> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><MessageCircle className="h-10 w-10 text-slate-300"/><h2 className="mt-3 font-bold text-slate-800">Select a question</h2><p className="mt-1 text-sm text-slate-500">Choose a student question to review and reply.</p></div>}</main>
    </section>
  </div>;
};
