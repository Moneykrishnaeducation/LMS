import React, { useCallback, useEffect, useState } from 'react';
import { MessageCircle, RefreshCw, Search, Send, CheckCircle2, Clock3 } from 'lucide-react';
import { api } from '../../services/api';

type LessonQuestion = {
  id: number; subject: string; description: string; status: string; priority: string;
  course?: number; lesson?: number; student?: number; author_name?: string;
  course_title?: string | null; lesson_title?: string | null; comments?: Array<{ id: number; author_name: string; author_role?: string; comment: string; created_at: string }>;
  created_at: string;
};

export const StaffLessonQandA: React.FC = () => {
  const [items, setItems] = useState<LessonQuestion[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const rows = await api.getStaffLessonQuestions();
      setItems(rows);
      setSelected(current => current && rows.some((row: LessonQuestion) => row.id === current) ? current : rows[0]?.id ?? null);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Unable to load lesson questions.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = items.filter(item => [item.subject, item.description, item.author_name, String(item.id)].some(v => (v || '').toLowerCase().includes(search.toLowerCase())));
  const active = items.find(item => item.id === selected) || null;

  const sendReply = async () => {
    if (!active || !draft.trim()) return;
    setSending(true); setError('');
    try {
      await api.replyToStaffLessonQuestion(active.id, draft.trim());
      setDraft('');
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.response?.data?.error || 'Unable to send reply.');
    } finally { setSending(false); }
  };

  const resolve = async () => {
    if (!active) return;
    try {
      await api.updateStaffLessonQuestion(active.id, { status: 'resolved' });
      await load();
    } catch (err: any) { setError(err?.response?.data?.detail || 'Unable to resolve this question.'); }
  };

  return <div className="w-full space-y-5 p-4 sm:p-6 lg:p-8">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Teaching workspace</p><h1 className="mt-1 text-2xl font-black text-slate-900">Lesson Q&amp;A</h1><p className="mt-1 text-sm text-slate-500">Answer student questions linked to individual lessons.</p></div><button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"><RefreshCw className="h-4 w-4"/>Refresh</button></header>
    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    <section className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs text-slate-500">All questions</p><p className="mt-1 text-2xl font-bold">{items.length}</p></div><div className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs text-amber-700">Awaiting response</p><p className="mt-1 text-2xl font-bold text-amber-900">{items.filter(x => !['resolved','closed'].includes(x.status)).length}</p></div><div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-xs text-emerald-700">Resolved</p><p className="mt-1 text-2xl font-bold text-emerald-900">{items.filter(x => x.status === 'resolved').length}</p></div></section>
    <section className="grid min-h-[560px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[360px_minmax(0,1fr)]">
      <aside className="border-b border-slate-200 lg:border-b-0 lg:border-r"><div className="border-b border-slate-100 p-4"><h2 className="font-bold text-slate-900">Questions</h2><label className="relative mt-3 block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search questions..." className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm"/></label></div><div className="max-h-[560px] overflow-y-auto p-2">{loading ? <p className="p-5 text-sm text-slate-500">Loading...</p> : filtered.length ? filtered.map(item => <button key={item.id} onClick={() => setSelected(item.id)} className={`mb-1 w-full rounded-xl p-3 text-left transition ${selected === item.id ? 'bg-teal-50 ring-1 ring-teal-200' : 'hover:bg-slate-50'}`}><div className="flex items-center justify-between gap-2"><span className="line-clamp-1 text-sm font-semibold text-slate-800">{item.subject}</span><span className="text-[10px] capitalize text-slate-500">{item.status.replace('_',' ')}</span></div><p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.description}</p><p className="mt-2 text-[10px] text-slate-400">Student #{item.student ?? '—'} · {item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}</p></button>) : <p className="p-6 text-center text-sm text-slate-500">No lesson questions found.</p>}</div></aside>
      <main className="flex min-w-0 flex-col">{active ? <><div className="border-b border-slate-100 p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold text-teal-700">Question #{active.id}</p><h2 className="mt-1 text-lg font-bold text-slate-900">{active.subject}</h2><p className="mt-1 text-xs text-slate-500">{active.course_title || `Course #${active.course ?? '—'}`} · {active.lesson_title || `Lesson #${active.lesson ?? '—'}`} · Student #{active.student ?? '—'}</p></div><button onClick={() => void resolve()} disabled={['resolved','closed'].includes(active.status)} className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 disabled:opacity-50"><CheckCircle2 className="h-4 w-4"/>Mark resolved</button></div><p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">{active.description}</p><p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400"><Clock3 className="h-3 w-3"/>{new Date(active.created_at).toLocaleString()}</p></div><div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-5">{(active.comments || []).map(reply => <div key={reply.id} className="rounded-xl border border-slate-200 bg-white p-3"><div className="flex justify-between gap-2"><span className="text-xs font-bold text-slate-800">{reply.author_name}</span><span className="text-[10px] text-slate-400">{reply.author_role || 'Staff'}</span></div><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{reply.comment}</p></div>)}{!active.comments?.length && <p className="text-center text-sm text-slate-400">No replies yet. Send the first response.</p>}</div><form onSubmit={e => { e.preventDefault(); void sendReply(); }} className="flex gap-2 border-t border-slate-100 p-4"><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write an answer to the student..." className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-teal-500"/><button disabled={sending || !draft.trim()} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white disabled:opacity-50">{sending ? 'Sending...' : 'Reply'}<Send className="h-4 w-4"/></button></form></> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center"><MessageCircle className="h-10 w-10 text-slate-300"/><h2 className="mt-3 font-bold text-slate-800">Select a question</h2><p className="mt-1 text-sm text-slate-500">Choose a student question to view and reply.</p></div>}</main>
    </section>
  </div>;
};
