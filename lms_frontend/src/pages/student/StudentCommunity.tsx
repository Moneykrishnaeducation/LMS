import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { MessageSquare, Plus, Search, ThumbsUp, Send, X, Users, Pin, Sparkles, RefreshCw, MessagesSquare, ArrowUpRight } from 'lucide-react';
import { api } from '../../services/api';
import type { CommunityPost } from '../../types';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

const categories = ['General Discussion', 'Course Questions', 'Projects', 'Career'];
const initials = (name?: string) => (name || 'Learner').trim().split(/\\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
const dateLabel = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Recently' : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

export const StudentCommunity: React.FC = () => {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [busy, setBusy] = useState(false);
  const [replyId, setReplyId] = useState<number | null>(null);
  const [reply, setReply] = useState('');
  const close = useCallback(() => setOpen(false), []);
  const modalRef = useFocusTrap<HTMLDivElement>(open);
  useEscapeKey(open, close);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPosts(await api.getCommunityPosts({ throwOnError: true }));
      setError('');
    } catch {
      setError('We could not load the community discussions. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const publish = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !content.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      if (!await api.createCommunityPost({ title: title.trim(), content: content.trim(), category })) throw new Error();
      setTitle('');
      setContent('');
      setOpen(false);
      await load();
    } catch {
      setError('Your discussion was not published. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const act = async (id: number, action: 'vote' | 'reply') => {
    if (busy || (action === 'reply' && !reply.trim())) return;
    setBusy(true);
    setError('');
    try {
      const ok = action === 'vote'
        ? await api.upvoteCommunityPost(id)
        : await api.replyToCommunityPost(id, reply.trim());
      if (!ok) throw new Error();
      if (action === 'reply') { setReply(''); setReplyId(null); }
      await load();
    } catch {
      setError('That action could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const filters = useMemo(() => ['All', ...new Set([...categories, ...posts.map(post => post.category)])], [posts]);
  const visible = useMemo(() => posts
    .filter(post => (filter === 'All' || post.category === filter)
      && (post.title + ' ' + post.content + ' ' + post.category).toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => Number(Boolean(b.is_pinned)) - Number(Boolean(a.is_pinned))
      || new Date(b.created_at).getTime() - new Date(a.created_at).getTime()), [posts, filter, search]);
  const pinnedCount = posts.filter(post => post.is_pinned).length;
  const replyCount = posts.reduce((total, post) => total + (post.replies_count || 0), 0);

  return <main className="mx-auto w-full max-w-6xl space-y-6 pb-12">
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-teal-800 to-emerald-600 px-6 py-8 text-white shadow-sm sm:px-9 sm:py-10">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border-[34px] border-white/10" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-32 h-64 w-64 rounded-full bg-emerald-300/10 blur-2xl" />
      <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-emerald-50"><Users size={14}/> Student network</div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Learn better, together.</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50/90 sm:text-base">Share what you are learning, get help when you are stuck, and exchange ideas with your learning community.</p>
        </div>
        <button onClick={() => { setError(''); setOpen(true); }} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-emerald-900 shadow-sm transition hover:bg-emerald-50 focus:outline-none focus:ring-4 focus:ring-white/30"><Plus size={18}/> Start a discussion</button>
      </div>
    </section>

    <section aria-label="Community overview" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="rounded-xl bg-teal-50 p-3 text-teal-700"><MessagesSquare size={20}/></div><div><p className="text-xs font-medium text-slate-500">Discussions</p><p className="mt-0.5 text-2xl font-bold text-slate-900">{loading ? '—' : posts.length}</p></div></div>
      <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="rounded-xl bg-amber-50 p-3 text-amber-700"><Pin size={20}/></div><div><p className="text-xs font-medium text-slate-500">Pinned topics</p><p className="mt-0.5 text-2xl font-bold text-slate-900">{loading ? '—' : pinnedCount}</p></div></div>
      <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"><div className="rounded-xl bg-violet-50 p-3 text-violet-700"><MessageSquare size={20}/></div><div><p className="text-xs font-medium text-slate-500">Community replies</p><p className="mt-0.5 text-2xl font-bold text-slate-900">{loading ? '—' : replyCount}</p></div></div>
    </section>

    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><span>{error}</span><button onClick={() => void load()} className="inline-flex items-center gap-2 font-semibold underline underline-offset-2"><RefreshCw size={14}/> Retry</button></div>}

    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-teal-700">Connect and collaborate</p><h2 className="mt-1 text-2xl font-bold text-slate-900">Community discussions</h2><p className="mt-1 text-sm text-slate-500">Questions, conversations and ideas from your learning community.</p></div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''}/> Refresh</button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-100"><Search size={18} className="shrink-0 text-slate-400"/><input aria-label="Search discussions" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search topics, questions or keywords..." className="min-w-0 flex-1 bg-transparent py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"/></label>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter discussions by category">{filters.map(item => <button key={item} aria-pressed={filter === item} onClick={() => setFilter(item)} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-teal-500 focus:ring-offset-2 ${filter === item ? 'bg-teal-800 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{item}</button>)}</div>
      </div>

      {loading ? <div className="space-y-3" role="status" aria-label="Loading discussions">{[1, 2, 3].map(item => <div key={item} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5"><div className="h-3 w-28 rounded bg-slate-200"/><div className="mt-4 h-5 w-2/3 rounded bg-slate-200"/><div className="mt-3 h-3 w-full rounded bg-slate-100"/><div className="mt-2 h-3 w-4/5 rounded bg-slate-100"/><div className="mt-5 h-8 w-36 rounded bg-slate-100"/></div>)}</div>
      : visible.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700"><Search size={22}/></div><h3 className="mt-4 font-bold text-slate-900">{error ? 'Discussions unavailable' : 'No discussions found'}</h3><p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{error ? 'Try refreshing the discussion feed.' : 'Try a different search or category, or start a new conversation.'}</p>{!error && <button onClick={() => { setSearch(''); setFilter('All'); setOpen(true); }} className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-teal-800 hover:underline"><Plus size={16}/> Start a discussion</button>}</div>
      : <div className="space-y-3">{visible.map(post => <article key={post.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-200 hover:shadow-md sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-100 to-emerald-50 text-sm font-bold text-teal-800 ring-1 ring-teal-100">{initials(post.author_name)}</div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500"><span className="font-semibold text-slate-800">{post.author_name || 'Community member'}</span><span aria-hidden="true">·</span><time dateTime={post.created_at}>{dateLabel(post.created_at)}</time>{post.is_pinned && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800"><Pin size={11}/> Pinned</span>}</div>
            <div className="mt-2 flex flex-wrap items-start justify-between gap-2"><h3 className="text-lg font-bold leading-snug text-slate-900">{post.title}</h3><span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800">{post.category}</span></div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{post.content}</p>
            {(post.comments || []).length > 0 && <div className="mt-4 space-y-2 border-l-2 border-teal-100 pl-3">{(post.comments || []).map(comment => <div key={comment.id} className="rounded-r-xl bg-slate-50 px-3 py-2.5 text-sm"><p className="font-semibold text-slate-800">{comment.author_name || 'Community member'}</p><p className="mt-1 whitespace-pre-wrap leading-5 text-slate-600">{comment.comment}</p></div>)}</div>}
            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3">
              <button disabled={busy} onClick={() => void act(post.id, 'vote')} className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-teal-50 hover:text-teal-800 disabled:opacity-50"><ThumbsUp size={15}/> {post.upvotes} <span>Upvotes</span></button>
              <button onClick={() => { setReplyId(replyId === post.id ? null : post.id); setReply(''); }} aria-expanded={replyId === post.id} className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-teal-50 hover:text-teal-800"><MessageSquare size={15}/> {post.replies_count || 0} <span>Replies</span></button>
              <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-slate-400">Join the conversation <ArrowUpRight size={13}/></span>
            </div>
            {replyId === post.id && <form onSubmit={event => { event.preventDefault(); void act(post.id, 'reply'); }} className="mt-3 flex flex-col gap-2 sm:flex-row"><input aria-label="Your reply" value={reply} onChange={event => setReply(event.target.value)} required maxLength={2000} placeholder="Write a helpful reply..." className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"/><button disabled={busy || !reply.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:opacity-50"><Send size={15}/> Send reply</button></form>}
          </div>
        </div>
      </article>)}</div>}
    </section>

    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm" onClick={close}>
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="discussion-title" tabIndex={-1} onClick={event => event.stopPropagation()} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/60 bg-white p-6 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Community post</p><h2 id="discussion-title" className="mt-1 text-2xl font-bold text-slate-900">Start a discussion</h2><p className="mt-1 text-sm text-slate-500">Share a question or an idea with fellow learners.</p></div><button aria-label="Close dialog" onClick={close} className="rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"><X size={20}/></button></div>
        <form onSubmit={publish} className="mt-6 space-y-4">
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
          <label className="block text-sm font-semibold text-slate-700">Discussion title<input required maxLength={240} value={title} onChange={event => setTitle(event.target.value)} placeholder="What would you like to discuss?" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-3 font-normal outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"/></label>
          <label className="block text-sm font-semibold text-slate-700">Category<select value={category} onChange={event => setCategory(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 font-normal outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100">{categories.map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="block text-sm font-semibold text-slate-700">Your message<textarea required rows={6} maxLength={10000} value={content} onChange={event => setContent(event.target.value)} placeholder="Add context, details or a question to get the conversation started..." className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3.5 py-3 font-normal leading-6 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"/></label>
          <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-4 sm:flex-row"><button type="button" onClick={close} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button><button disabled={busy || !title.trim() || !content.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-800 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"><Sparkles size={16}/>{busy ? 'Publishing…' : 'Publish discussion'}</button></div>
        </form>
      </div>
    </div>}
  </main>;
};
