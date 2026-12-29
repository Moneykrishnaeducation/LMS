import React, { useCallback, useEffect, useState } from 'react';
import { 
  MessageSquare,
  Pin,
  Send,
  Search,
  ShieldCheck,
  MessagesSquare,
  Plus,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { CommunityPost } from '../../types';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export const StaffCommunity: React.FC = () => {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [search, setSearch] = useState('');
  const [replyInput, setReplyInput] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [pinningPosts, setPinningPosts] = useState<Record<number, boolean>>({});
  const [actionErrors, setActionErrors] = useState<Record<number, string>>({});
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Architecture & Security');
  const [newContent, setNewContent] = useState('');
  const [creatingPost, setCreatingPost] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [createError, setCreateError] = useState('');
  const closeModal = useCallback(() => setIsNewModalOpen(false), []);
  const modalRef = useFocusTrap<HTMLDivElement>(isNewModalOpen);
  useEscapeKey(isNewModalOpen, closeModal);
  const loadPosts = async () => {
    setLoading(true);
    try {
      setPosts(await api.getCommunityPosts({ throwOnError: true }));
      setLoadError('');
    } catch {
      setLoadError('Could not load discussions. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPosts();
  }, []);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim() || creatingPost) return;
    setCreatingPost(true);
    setCreateError('');
    try {
      const created = await api.createCommunityPost({
        title: newTitle.trim(),
        content: newContent.trim(),
        category: newCategory,
      });
      if (created) {
        setPosts((prev) => [created, ...prev]);
        setNewTitle('');
        setNewContent('');
        setIsNewModalOpen(false);
      } else setCreateError('Could not publish your discussion. Please retry.');
    } finally {
      setCreatingPost(false);
    }
  };

  const handleTogglePin = async (post: CommunityPost) => {
    const nextPinnedState = !post.is_pinned;
    setPinningPosts(prev => ({ ...prev, [post.id]: true }));
    setActionErrors(prev => ({ ...prev, [post.id]: '' }));
    try {
      const saved = await api.togglePinPost(post.id, nextPinnedState);
      if (!saved) {
        setActionErrors(prev => ({ ...prev, [post.id]: 'Could not update the pinned status. Please try again.' }));
        return;
      }
      setPosts(prev => prev.map(item => (
        item.id === post.id ? { ...item, is_pinned: nextPinnedState } : item
      )));
    } catch (error) {
      console.error('Failed to update discussion pin:', error);
      setActionErrors(prev => ({ ...prev, [post.id]: 'Could not update the pinned status. Please try again.' }));
    } finally {
      setPinningPosts(prev => ({ ...prev, [post.id]: false }));
    }
  };

  const handleReply = async (postId: number) => {
    const text = replyInput[postId]?.trim();
    if (!text || replyingTo !== null) return;

    setReplyingTo(postId);
    setActionErrors(prev => ({ ...prev, [postId]: '' }));
    try {
      const reply = await api.replyToCommunityPost(postId, text);
      if (!reply) {
        setActionErrors(prev => ({ ...prev, [postId]: 'Your reply could not be saved. Please try again.' }));
        return;
      }

      setPosts(prev => prev.map(post => (
        post.id === postId
          ? {
              ...post,
              comments: [...(post.comments || []), reply],
              replies_count: (post.replies_count || 0) + 1,
            }
          : post
      )));
      setReplyInput(prev => ({ ...prev, [postId]: '' }));
    } catch (error) {
      console.error('Failed to post community reply:', error);
      setActionErrors(prev => ({ ...prev, [postId]: 'Your reply could not be saved. Please try again.' }));
    } finally {
      setReplyingTo(null);
    }
  };

  const filtered = posts.filter(p => {
    const q = (search || '').toLowerCase();
    return (p.title || '').toLowerCase().includes(q) || 
           (p.content || '').toLowerCase().includes(q);
  });
  const pinnedCount = posts.filter(post => post.is_pinned).length;
  const replyCount = posts.reduce((total, post) => total + (post.replies_count || 0), 0);

  return (
    <div className=" space-y-6 pb-12">
      {loadError && <div role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
        {loadError} <button onClick={() => void loadPosts()} className="underline">Retry</button>
      </div>}
      <section className="relative isolate overflow-hidden rounded-[30px] bg-[#102e24] px-5 py-6 text-white shadow-xl shadow-emerald-950/10 sm:px-8 sm:py-8">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_82%_15%,rgba(74,222,128,0.22),transparent_38%),radial-gradient(ellipse_at_8%_100%,rgba(132,204,22,0.12),transparent_34%)]" />
        <div className="absolute -right-10 top-1/2 hidden h-64 w-64 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
        <div className="absolute -right-1 top-1/2 hidden h-44 w-44 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-100/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-100">
              <ShieldCheck className="h-3.5 w-3.5 text-lime-200" />
              Community care
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight">
              The learning<br className="hidden sm:block" /> commons.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/70">
              Guide the conversation, surface helpful answers, and make every learner feel heard.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:flex-row md:w-auto md:items-center">
            <div className="relative w-full md:w-64">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-200/70" />
              <input
                type="text"
                placeholder="Search conversations"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-white/10 pl-10 pr-4 text-sm text-white outline-none backdrop-blur placeholder:text-emerald-100/50 focus:border-emerald-300"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-white shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-400 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Discussion</span>
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {[
          { label: 'Conversations', value: posts.length, icon: MessagesSquare, emphasis: false },
          { label: 'Pinned guidance', value: pinnedCount, icon: Pin, emphasis: true },
          { label: 'Replies shared', value: replyCount, icon: MessageSquare, emphasis: false },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <div key={metric.label} className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${
              metric.emphasis ? 'border-emerald-200 bg-emerald-50/70' : 'border-slate-200 bg-white'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-black uppercase tracking-[0.14em] ${
                  metric.emphasis ? 'text-emerald-800/60' : 'text-slate-400'
                }`}>{metric.label}</span>
                <Icon className={`h-4 w-4 ${metric.emphasis ? 'text-emerald-700' : 'text-emerald-600'}`} />
              </div>
              <p className={`mt-3 text-3xl font-black tracking-tight ${
                metric.emphasis ? 'text-emerald-800' : 'text-slate-900'
              }`}>{metric.value}</p>
            </div>
          );
        })}
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700">Instructor desk</p>
            <h2 className="mt-1 text-xl font-black tracking-tight text-slate-900">Discussion board</h2>
          </div>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-bold text-slate-500 shadow-sm">
            {filtered.length} {filtered.length === 1 ? 'topic' : 'topics'}
          </span>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-48 animate-pulse rounded-3xl border border-slate-200 bg-white p-6">
                <div className="h-10 w-40 rounded-full bg-slate-100" />
                <div className="mt-5 h-5 w-2/3 rounded bg-slate-100" />
                <div className="mt-3 h-3 w-full rounded bg-slate-100" />
                <div className="mt-2 h-3 w-4/5 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-emerald-200 bg-white px-6 py-14 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <MessagesSquare className="h-7 w-7" />
            </div>
            <h3 className="mt-4 text-sm font-black text-slate-900">No conversations found</h3>
            <p className="mt-1 text-xs text-slate-500">Try another search to find a discussion.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((post) => (
              <article
                key={post.id}
                className={`group relative overflow-hidden rounded-3xl border bg-white shadow-sm transition hover:shadow-lg hover:shadow-emerald-950/5 ${
                  post.is_pinned ? 'border-emerald-200' : 'border-slate-200 hover:border-emerald-200'
                }`}
              >
                {post.is_pinned && (
                  <div className="flex items-center gap-2 border-b border-emerald-100 bg-emerald-50/80 px-5 py-2 text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800 sm:px-6">
                    <Pin className="h-3 w-3" />
                    Instructor pinned guidance
                  </div>
                )}

                <div className="space-y-5 p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      {post.author_avatar ? (
                        <img
                          src={post.author_avatar}
                          alt={post.author_name || 'Community member'}
                          className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-emerald-100"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-black text-emerald-800 ring-2 ring-white">
                          {post.author_name?.[0]?.toUpperCase() || 'U'}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-xs font-black text-slate-900">{post.author_name}</span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-slate-500">
                            {post.author_role}
                          </span>
                        </div>
                        <span className="mt-1 block text-[10px] font-medium text-slate-400">
                          {new Date(post.created_at).toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleTogglePin(post)}
                      disabled={Boolean(pinningPosts[post.id])}
                      aria-pressed={post.is_pinned}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-[10px] font-black transition ${
                        post.is_pinned
                          ? 'border-emerald-800 bg-emerald-800 text-white'
                          : 'border-slate-200 bg-white text-slate-500 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800'
                      }`}
                      title={post.is_pinned ? 'Unpin topic' : 'Pin topic'}
                    >
                      <Pin className="h-3.5 w-3.5" />
                      <span>{pinningPosts[post.id] ? 'Saving...' : post.is_pinned ? 'Pinned' : 'Pin topic'}</span>
                    </button>
                  </div>

                  <div className="border-l-2 border-emerald-300 pl-4 sm:pl-5">
                    <h3 className="text-base font-black leading-snug tracking-tight text-slate-900 sm:text-lg">
                      {post.title}
                    </h3>
                    <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-slate-600">{post.content}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                      <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />
                      {post.replies_count || 0} {(post.replies_count || 0) === 1 ? 'reply' : 'replies'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Instructor response
                    </span>
                  </div>

                  {post.comments && post.comments.length > 0 && (
                    <div className="space-y-2 border-l-2 border-emerald-200 pl-4 sm:pl-5">
                      {post.comments.map((comment) => (
                        <div key={comment.id} className="rounded-xl bg-emerald-50/70 p-3">
                          <div className="mb-1.5 flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-black text-emerald-900">
                              {comment.author_name || 'Instructor'}
                            </span>
                            <span className="rounded-full bg-white px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-emerald-700">
                              Official reply
                            </span>
                            <time className="text-[10px] text-slate-400">
                              {new Date(comment.created_at).toLocaleDateString()}
                            </time>
                          </div>
                          <p className="whitespace-pre-wrap text-xs leading-5 text-slate-700">{comment.comment}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {actionErrors[post.id] && (
                    <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                      {actionErrors[post.id]}
                    </p>
                  )}

                  <div className="flex flex-col gap-2 rounded-2xl bg-slate-50 p-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      aria-label={`Reply to ${post.title}`}
                      placeholder="Write an official instructor reply..."
                      value={replyInput[post.id] || ''}
                      onChange={(e) => setReplyInput(prev => ({ ...prev, [post.id]: e.target.value }))}
                      className="h-10 min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-3 text-xs outline-none transition placeholder:text-slate-400 focus:border-emerald-200 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleReply(post.id)}
                      disabled={!replyInput[post.id]?.trim() || replyingTo !== null}
                      className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Send className={`h-3.5 w-3.5 ${replyingTo === post.id ? 'animate-pulse' : ''}`} />
                      {replyingTo === post.id ? 'Sending...' : 'Reply'}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="staff-discussion-title" tabIndex={-1} className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-8">
            <button
              type="button"
              onClick={() => setIsNewModalOpen(false)}
              className="absolute right-5 top-5 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 id="staff-discussion-title" className="text-lg font-black text-slate-900">Start a Discussion</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Share guidance or announcements with learners and moderators.
            </p>

            <form onSubmit={handleCreatePost} className="mt-5 space-y-4 text-xs">
              {createError && <p role="alert" className="text-rose-700">{createError}</p>}
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Title *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Enter discussion topic title"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 outline-none focus:border-emerald-500 focus:bg-white"
                >
                  <option value="Architecture & Security">Architecture & Security</option>
                  <option value="Frontend Engineering">Frontend Engineering</option>
                  <option value="Generative AI">Generative AI</option>
                  <option value="Career & Projects">Career & Projects</option>
                  <option value="General">General</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Content *</label>
                <textarea
                  rows={4}
                  required
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  placeholder="Write your post details..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="rounded-xl px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingPost}
                  className="rounded-xl bg-emerald-700 px-5 py-2.5 font-bold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                >
                  {creatingPost ? 'Publishing...' : 'Publish Topic'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
