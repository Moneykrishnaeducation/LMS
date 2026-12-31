import React, { useState, useEffect } from 'react';
import {
  MessageSquare,
  Search,
  Pin,
  Trash2,
  ThumbsUp,
  Info,
} from 'lucide-react';
import { api, apiClient } from '../../../services/api';
import { CommunityPost } from '../../../types';
import {
  AdminConfirmDialog,
  AdminToast,
  AdminToastMessage,
} from '../../../components/admin';

const isHtmlFallbackResponse = (res: { data: unknown; headers?: any }): boolean => {
  const headerVal =
    typeof res.headers?.get === 'function'
      ? res.headers.get('content-type')
      : res.headers?.['content-type'] ?? res.headers?.['Content-Type'];
  const contentType = String(headerVal ?? '').toLowerCase();
  return contentType.includes('text/html') || typeof res.data === 'string';
};

export const AdminCommunity: React.FC = () => {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [endpointUnavailable, setEndpointUnavailable] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [deletingPost, setDeletingPost] = useState<CommunityPost | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<AdminToastMessage | null>(null);

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadPosts = async () => {
    setLoading(true);
    setEndpointUnavailable(false);
    setLoadError(false);
    try {
      const res = await apiClient.get('/api/admin/community/');
      if (isHtmlFallbackResponse(res)) {
        setPosts([]);
        setEndpointUnavailable(true);
        return;
      }
      const raw = res.data;
      const data = Array.isArray(raw)
        ? raw.filter((item: any) => item != null && typeof item === 'object')
        : raw && typeof raw === 'object' && Array.isArray(raw.results)
          ? raw.results.filter((item: any) => item != null && typeof item === 'object')
          : [];
      const mapped = data.map((p: any) => ({
        id: p.id,
        author_name: p.user?.email || p.author_name || p.user_name || 'Community Member',
        author_avatar: p.author_avatar || '',
        author_role: p.author_role || 'Student',
        title: p.title,
        content: p.content,
        category: p.category || 'Architecture & Security',
        tags: Array.isArray(p.tags) ? p.tags : ['General'],
        upvotes: Number(p.upvotes) || 0,
        replies_count: Number(p.replies_count) || (Array.isArray(p.comments) ? p.comments.length : 0),
        is_pinned: Boolean(p.is_pinned),
        created_at: p.created_at || new Date().toISOString(),
      }));
      setPosts(mapped);
    } catch (err: any) {
      setPosts([]);
      if (err?.response?.status === 404) {
        setEndpointUnavailable(true);
      } else {
        setLoadError(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const handleTogglePin = async (id: number) => {
    const post = posts.find((p) => p.id === id);
    if (!post) return;
    const prevStatus = post.is_pinned;
    const newStatus = !prevStatus;
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, is_pinned: newStatus } : p)));
    try {
      const ok = await api.togglePinPost(id, newStatus);
      if (ok === false) {
        setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, is_pinned: prevStatus } : p)));
        showToast({ type: 'error', title: 'Update failed', message: 'Could not update pin status.' });
      }
    } catch {
      setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, is_pinned: prevStatus } : p)));
      showToast({ type: 'error', title: 'Update failed', message: 'Unable to update pin status.' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPost || deleting) return;
    setDeleting(true);
    try {
      const ok = await api.deleteCommunityPost(deletingPost.id);
      if (ok === false) {
        showToast({ type: 'error', title: 'Delete failed', message: 'Could not delete this post.' });
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== deletingPost.id));
      showToast({ type: 'success', message: `Removed post "${deletingPost.title}".` });
      setDeletingPost(null);
    } catch {
      showToast({ type: 'error', title: 'Delete failed', message: 'Unable to delete this post.' });
    } finally {
      setDeleting(false);
    }
  };

  const filtered = posts.filter((p) => {
    const q = search.toLowerCase();
    const matchesSearch =
      (p.title || '').toLowerCase().includes(q) ||
      (p.author_name || '').toLowerCase().includes(q) ||
      (p.content || '').toLowerCase().includes(q);
    const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const uniqueAuthors = new Set(posts.map((p) => p.author_name).filter(Boolean)).size;

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      {/* Editorial Header */}
      <header className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0d3b2e] text-emerald-100 shadow-sm">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-emerald-800">Discussions &amp; Moderation</p>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">Community forums</h2>
            <p className="mt-0.5 text-xs text-slate-500">Pin announcements and moderate learner discussions.</p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs sm:self-center">
          <span className={`h-2 w-2 rounded-full ${loading ? 'animate-pulse bg-amber-400' : 'bg-emerald-500'}`} />
          <span className="tabular-nums">{posts.length} threads</span>
        </span>
      </header>

      {endpointUnavailable && (
        <div role="note" className="flex items-start gap-3 rounded-xl border-l-4 border-l-amber-500 border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">
            The community forum endpoint (<span className="font-mono font-semibold">/student/community/community-posts/</span>) is not exposed in the current backend API. Discussions cannot be loaded or moderated until this route is mounted.
          </p>
        </div>
      )}

      {/* Architectural Bento KPI Strip */}
      <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm lg:grid-cols-4 lg:divide-y-0">
        <div className="space-y-1.5 p-4 sm:p-5">
          <span className="block h-1 w-7 rounded-full bg-[#0d3b2e]" />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Active threads</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-950 sm:text-3xl">{posts.length}</p>
          <p className="text-[11px] text-emerald-700 font-medium">Live discussions</p>
        </div>
        <div className="space-y-1.5 p-4 sm:p-5">
          <span className="block h-1 w-7 rounded-full bg-emerald-500" />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total replies</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-950 sm:text-3xl">
            {posts.reduce((acc, p) => acc + (p.replies_count || 0), 0)}
          </p>
          <p className="text-[11px] text-slate-500">Peer engagement</p>
        </div>
        <div className="space-y-1.5 p-4 sm:p-5">
          <span className="block h-1 w-7 rounded-full bg-amber-500" />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pinned</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-amber-600 sm:text-3xl">
            {posts.filter((p) => p.is_pinned).length}
          </p>
          <p className="text-[11px] text-slate-500">Highlighted threads</p>
        </div>
        <div className="space-y-1.5 p-4 sm:p-5">
          <span className="block h-1 w-7 rounded-full bg-slate-800" />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Authors</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-950 sm:text-3xl">{uniqueAuthors}</p>
          <p className="text-[11px] text-slate-500">Active contributors</p>
        </div>
      </div>

      {/* Minimal Toolbar */}
      <div className="flex flex-col items-stretch gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-2.5 sm:flex-row sm:items-center sm:justify-between sm:p-3">
        <div className="relative w-full sm:max-w-sm">
          <label htmlFor="admin-community-search" className="sr-only">Search community posts</label>
          <input
            aria-label="Search posts by keyword or author"
            id="admin-community-search"
            type="search"
            placeholder="Search posts by keyword or author..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-4 text-xs font-medium text-slate-800 shadow-2xs outline-none transition placeholder:text-slate-400 focus:border-[#0d3b2e] focus:ring-2 focus:ring-[#0d3b2e]/15"
          />
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        </div>

        <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 shadow-2xs sm:justify-start">
          <span className="shrink-0 text-[10.5px] uppercase tracking-wider text-slate-400">Topic</span>
          <select
            aria-label="Filter posts by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer"
          >
            <option value="all">All Topics</option>
            <option value="General">General</option>
            <option value="Django & Python">Django &amp; Python</option>
            <option value="React & Frontend">React &amp; Frontend</option>
            <option value="AI & Vector DBs">AI &amp; Vector DBs</option>
          </select>
        </label>
      </div>

      {/* Posts Feed */}
      {loading ? (
        <div role="status" className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs font-medium text-slate-500">
          Loading community forum posts...
        </div>
      ) : loadError ? (
        <div role="alert" className="space-y-2 rounded-2xl border border-rose-200 bg-white p-10 text-center">
          <p className="text-sm font-bold text-slate-900">Could not load community posts</p>
          <button
            type="button"
            onClick={loadPosts}
            className="inline-flex min-h-9 items-center rounded-xl bg-[#0d3b2e] px-4 text-xs font-bold text-white hover:bg-[#134e3e] cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : endpointUnavailable ? (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500">
          <Info className="mx-auto h-7 w-7 text-amber-500" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-800">Community forum endpoint not mounted</p>
          <p className="text-xs text-slate-500">The current backend API does not expose the legacy community posts route.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="space-y-2 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
          <MessageSquare className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-700">No discussion posts found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((post) => (
            <article
              key={post.id}
              className={`rounded-2xl border border-l-4 bg-white p-4 shadow-2xs transition hover:shadow-md sm:p-5 ${
                post.is_pinned
                  ? 'border-emerald-200 border-l-[#0d3b2e]'
                  : 'border-slate-200 border-l-slate-300 hover:border-l-emerald-500'
              }`}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="flex min-w-0 items-center gap-3">
                  {post.author_avatar ? (
                    <img
                      src={post.author_avatar}
                      alt={post.author_name}
                      className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xs font-extrabold text-emerald-200">
                      {(post.author_name || 'M').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-slate-950">{post.author_name}</p>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                        {post.author_role}
                      </span>
                      {post.is_pinned && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#0d3b2e] px-2 py-0.5 text-[10px] font-bold text-emerald-100">
                          <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                          Pinned
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                      {post.category} &bull; {new Date(post.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-700">
                    <ThumbsUp className="h-3.5 w-3.5 text-[#0d3b2e]" aria-hidden="true" />
                    {post.upvotes}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-700">
                    <MessageSquare className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    {post.replies_count}
                  </span>
                </div>
              </div>

              <div className="mt-3.5 border-l-2 border-slate-100 pl-3.5">
                <h3 className="text-sm font-extrabold text-slate-900">{post.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{post.content}</p>
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  {Array.isArray(post.tags) && post.tags.map((tag) => (
                    <span key={tag} className="rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                      #{tag}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleTogglePin(post.id)}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition cursor-pointer ${
                      post.is_pinned
                        ? 'bg-[#0d3b2e] text-white hover:bg-[#134e3e]'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{post.is_pinned ? 'Unpin' : 'Pin to top'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeletingPost(post)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(deletingPost)}
        title="Delete community post?"
        description={`Are you sure you want to permanently delete "${deletingPost?.title || ''}"?`}
        confirmLabel="Delete post"
        loading={deleting}
        onCancel={() => setDeletingPost(null)}
        onConfirm={handleConfirmDelete}
        titleId="delete-post-confirm-title"
      />
    </div>
  );
};
