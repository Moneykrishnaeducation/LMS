import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Plus, Search, ThumbsUp, Send, X } from 'lucide-react';
import { api } from '../../services/api';
import type { CommunityPost } from '../../types';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

const categories = ['General Discussion', 'Course Questions', 'Projects', 'Career'];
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
    try { setPosts(await api.getCommunityPosts({ throwOnError: true })); setError(''); }
    catch { setError('Could not load discussions. Please retry.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const publish = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !content.trim() || busy) return;
    setBusy(true); setError('');
    try {
      if (!await api.createCommunityPost({ title: title.trim(), content: content.trim(), category })) throw new Error();
      setTitle(''); setContent(''); setOpen(false); await load();
    } catch { setError('Could not publish your discussion. Please try again.'); }
    finally { setBusy(false); }
  };
  const act = async (id: number, action: 'vote' | 'reply') => {
    if (busy || (action === 'reply' && !reply.trim())) return;
    setBusy(true); setError('');
    try {
      const ok = action === 'vote' ? await api.upvoteCommunityPost(id) : await api.replyToCommunityPost(id, reply.trim());
      if (!ok) throw new Error();
      if (action === 'reply') { setReply(''); setReplyId(null); }
      await load();
    } catch { setError('Could not save your action. Please try again.'); }
    finally { setBusy(false); }
  };
  const visible = posts.filter(p => (filter === 'All' || p.category === filter) &&
    (p.title + ' ' + p.content).toLowerCase().includes(search.trim().toLowerCase()));
  const filters = ['All', ...new Set([...categories, ...posts.map(p => p.category)])];
  return <div className="mx-auto max-w-5xl space-y-5 pb-10">
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
      <div><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Learning community</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Discussions</h1>
        <p className="mt-1 text-sm text-slate-600">Ask questions and share ideas with other learners and staff.</p></div>
      <button onClick={() => { setError(''); setOpen(true); }} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white"><Plus size={18}/> New discussion</button>
    </header>
    {error && <div role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error} <button onClick={() => void load()} className="ml-2 underline">Reload</button></div>}
    <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <label className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3"><Search size={17}/><input aria-label="Search discussions" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search discussions" className="min-w-0 flex-1 py-2.5 outline-none"/></label>
      <select aria-label="Discussion category" value={filter} onChange={e => setFilter(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2">{filters.map(c => <option key={c}>{c}</option>)}</select>
    </div>
    {loading ? <p role="status" className="p-6 text-slate-500">Loading discussions…</p> : visible.length === 0 ?
      <p className="rounded-2xl border bg-white p-8 text-center text-slate-600">{error ? 'Discussions could not be loaded.' : 'No discussions match. Try another filter or start a discussion.'}</p> :
      visible.map(post => <article key={post.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <p className="text-xs font-semibold text-teal-700">{post.category}{post.is_pinned ? ' · Pinned' : ''}</p>
        <h2 className="text-xl font-bold text-slate-900">{post.title}</h2>
        <p className="whitespace-pre-wrap text-sm text-slate-700">{post.content}</p>
        <p className="text-xs text-slate-500">{post.author_name} · {new Date(post.created_at).toLocaleDateString()}</p>
        {(post.comments || []).map(c => <div key={c.id} className="rounded-xl bg-slate-50 p-3 text-sm"><strong>{c.author_name || 'Member'}</strong><p className="whitespace-pre-wrap text-slate-700">{c.comment}</p></div>)}
        <div className="flex gap-4 border-t pt-3 text-sm font-semibold text-teal-700">
          <button disabled={busy} onClick={() => void act(post.id, 'vote')} className="flex items-center gap-2"><ThumbsUp size={16}/> {post.upvotes} Upvote</button>
          <button onClick={() => { setReplyId(replyId === post.id ? null : post.id); setReply(''); }} className="flex items-center gap-2"><MessageSquare size={16}/> Reply ({post.replies_count || 0})</button>
        </div>
        {replyId === post.id && <form onSubmit={e => { e.preventDefault(); void act(post.id, 'reply'); }} className="flex gap-2">
          <input aria-label="Your reply" value={reply} onChange={e => setReply(e.target.value)} required className="min-w-0 flex-1 rounded-lg border p-2"/>
          <button disabled={busy || !reply.trim()} className="rounded-lg bg-teal-700 px-3 text-white"><Send size={17}/><span className="sr-only">Send reply</span></button>
        </form>}
      </article>)}
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={close}>
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="discussion-title" tabIndex={-1} onClick={e => e.stopPropagation()} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex justify-between"><h2 id="discussion-title" className="text-xl font-bold">New discussion</h2><button aria-label="Close" onClick={close}><X size={20}/></button></div>
        <form onSubmit={publish} className="mt-4 space-y-4">
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <label className="block text-sm font-semibold">Title<input required maxLength={240} value={title} onChange={e => setTitle(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label>
          <label className="block text-sm font-semibold">Category<select value={category} onChange={e => setCategory(e.target.value)} className="mt-1 w-full rounded-lg border p-2">{categories.map(c => <option key={c}>{c}</option>)}</select></label>
          <label className="block text-sm font-semibold">Discussion<textarea required rows={5} value={content} onChange={e => setContent(e.target.value)} className="mt-1 w-full rounded-lg border p-2"/></label>
          <button disabled={busy} className="rounded-xl bg-teal-700 px-4 py-2 font-semibold text-white">{busy ? 'Publishing…' : 'Publish discussion'}</button>
        </form>
      </div>
    </div>}
  </div>;
};
