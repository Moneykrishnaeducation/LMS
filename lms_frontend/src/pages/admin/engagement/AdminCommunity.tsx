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
  AdminSectionHeader,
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
      const res = await apiClient.get('/student/community/community-posts/');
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

      <AdminSectionHeader
        eyebrow="Discussions & moderation"
        title="Community forums & moderation"
        description="Pin announcements and moderate learner discussions."
      />

      {endpointUnavailable && (
        <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">
            The community forum endpoint (<span className="font-mono font-semibold">/student/community/community-posts/</span>) is not exposed in the current backend API. Discussions cannot be loaded or moderated until this route is mounted.
          </p>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Active threads</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{posts.length}</p>
          <span className="text-[11px] text-teal-700 font-medium mt-1 block">Live discussions</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total replies</span>
          <p className="text-2xl font-bold text-emerald-700 mt-1">
            {posts.reduce((acc, p) => acc + (p.replies_count || 0), 0)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Peer engagement</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Pinned announcements</span>
          <p className="text-2xl font-bold text-amber-600 mt-1">
            {posts.filter((p) => p.is_pinned).length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Highlighted threads</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Active authors</span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{uniqueAuthors}</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Contributors in threads</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <label htmlFor="admin-community-search" className="sr-only">Search community posts</label>
          <input aria-label="Search posts by keyword or author"
            id="admin-community-search"
            type="search"
            placeholder="Search posts by keyword or author..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-9 pr-4 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" aria-hidden="true" />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-600 font-medium">
          <span>Category</span>
          <select
            aria-label="Filter posts by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 font-semibold text-slate-700 outline-none focus:border-teal-600"
          >
            <option value="all">All Topics</option>
            <option value="General">General</option>
            <option value="Django & Python">Django &amp; Python</option>
            <option value="React & Frontend">React &amp; Frontend</option>
            <option value="AI & Vector DBs">AI &amp; Vector DBs</option>
          </select>
        </label>
      </div>

      {/* Posts List */}
      {loading ? (
        <div role="status" className="p-12 text-center text-slate-500 bg-white rounded-2xl border border-slate-200 text-xs">
          Loading community forum posts...
        </div>
      ) : loadError ? (
        <div role="alert" className="p-10 text-center bg-white rounded-2xl border border-rose-200 space-y-2">
          <p className="text-sm font-semibold text-slate-800">Could not load community posts</p>
          <button
            type="button"
            onClick={loadPosts}
            className="inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Retry
          </button>
        </div>
      ) : endpointUnavailable ? (
        <div className="p-10 text-center text-slate-500 bg-white rounded-2xl border border-slate-200 space-y-2">
          <Info className="w-7 h-7 mx-auto text-amber-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">Community forum endpoint not mounted</p>
          <p className="text-xs text-slate-500">The current backend API does not expose the legacy community posts route.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center text-slate-500 bg-white rounded-2xl border border-slate-200 space-y-2">
          <MessageSquare className="w-8 h-8 mx-auto text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">No discussion posts found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((post) => (
            <div
              key={post.id}
              className={`p-5 rounded-2xl border transition-all ${
                post.is_pinned
                  ? 'bg-teal-50/40 border-teal-200 shadow-xs'
                  : 'bg-white border-slate-200 shadow-2xs'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {post.author_avatar ? (
                    <img
                      src={post.author_avatar}
                      alt={post.author_name}
                      className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-teal-50 text-teal-800 font-bold text-xs flex items-center justify-center shrink-0 border border-teal-200">
                      {(post.author_name || 'M').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-slate-900 text-sm truncate">{post.author_name}</p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {post.author_role}
                      </span>
                      {post.is_pinned && (
                        <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-bold inline-flex items-center gap-1">
                          <Pin className="w-3 h-3 fill-teal-700" aria-hidden="true" />
                          Pinned
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {post.category} &bull; Posted {new Date(post.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-slate-600 flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-xl">
                    <ThumbsUp className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    {post.upvotes}
                  </span>
                  <span className="text-xs font-semibold text-slate-600 flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-xl">
                    <MessageSquare className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    {post.replies_count}
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="font-bold text-slate-900 text-sm">{post.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{post.content}</p>
              </div>

              {Array.isArray(post.tags) && post.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {post.tags.map((tag) => (
                    <span key={tag} className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleTogglePin(post.id)}
                  className={`inline-flex min-h-9 items-center gap-1.5 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    post.is_pinned
                      ? 'bg-teal-100 text-teal-900 hover:bg-teal-200'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{post.is_pinned ? 'Unpin' : 'Pin to top'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDeletingPost(post)}
                  className="inline-flex min-h-9 items-center gap-1.5 px-3 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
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
