import React, { useCallback, useEffect, useState } from 'react';
import { 
  MessageSquare, 
  ThumbsUp, 
  Plus, 
  Search, 
  Pin, 
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { api } from '../../services/api';
import { CommunityPost } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export const StudentCommunity: React.FC = () => {
  const { user, role } = useAuth();
  const isStaffOrAdmin = role === 'admin' || role === 'staff' || role === 'instructor' || Boolean(user?.is_superuser || user?.is_staff);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Architecture & Security');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);
  const topicModalRef = useFocusTrap<HTMLDivElement>(isModalOpen);
  useEscapeKey(isModalOpen, closeModal);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await api.getCommunityPosts({ throwOnError: true });
        if (active) {
          const scoped = !isStaffOrAdmin && user?.id
            ? data.filter((p) => Number(p.user) === Number(user.id))
            : data;
          setPosts(scoped);
          setLoadError('');
        }
      } catch (error) {
        console.error('Failed to load community discussions:', error);
        if (active) {
          setLoadError('Could not load the latest discussions. Your existing view is unchanged.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void load();
    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load();
      }
    }, 15000);

    return () => {
      active = false;
      window.clearInterval(refreshInterval);
    };
  }, [refreshKey, isStaffOrAdmin, user?.id]);

  const handleUpvote = async (id: number) => {
    setPosts(prev => prev.map(p => p.id === id ? { ...p, upvotes: p.upvotes + 1 } : p));
    await api.upvoteCommunityPost(id);
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    const created = await api.createCommunityPost({ title, content, category });
    if (created) {
      setPosts([created, ...posts]);
    }
    setTitle('');
    setContent('');
    setIsModalOpen(false);
  };

  const categories = ['All', 'Architecture & Security', 'Frontend Engineering', 'Generative AI', 'Career & Projects'];

  const filtered = posts.filter(p => {
    const q = (search || '').toLowerCase();
    const matchCat = categoryFilter === 'All' || p.category === categoryFilter;
    const matchSearch = (p.title || '').toLowerCase().includes(q) || (p.content || '').toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  return (
    <div className="space-y-6 sm:space-y-8 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 sm:pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold mb-2">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Learner Network</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Student Community &amp; Discussions
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            Collaborate with peers, ask technical questions, and share architecture insights.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-200 flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Discussion Topic</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2 w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategoryFilter(c)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                categoryFilter === c
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="w-full lg:w-72 relative shrink-0">
          <input
            type="text"
            placeholder="Search discussions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {loadError && (
        <div role="alert" className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => setRefreshKey(key => key + 1)}
            className="inline-flex items-center gap-1.5 self-start font-bold text-emerald-800 hover:text-emerald-900 sm:self-auto"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Posts List */}
      <div className="space-y-4">
        {loading ? (
          <div className="h-48 bg-slate-200 rounded-3xl animate-pulse"></div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-500">
            No topics found matching your criteria.
          </div>
        ) : (
          filtered.map((post) => (
            <div
              key={post.id}
              className={`bg-white rounded-2xl sm:rounded-3xl border p-4 sm:p-7 shadow-2xs hover:shadow-md transition-all space-y-3.5 sm:space-y-4 ${
                post.is_pinned ? 'border-emerald-200 bg-gradient-to-r from-emerald-50/20 to-white' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  {post.author_avatar ? (
                    <img
                      src={post.author_avatar}
                      alt={post.author_name}
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover ring-2 ring-emerald-100 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0">
                      {post.author_name?.[0] || 'U'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="font-bold text-slate-900 text-xs truncate">{post.author_name}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {post.author_role}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(post.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {post.is_pinned && (
                  <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 shrink-0">
                    <Pin className="w-3 h-3" />
                    Pinned
                  </span>
                )}
              </div>

              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">{post.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{post.content}</p>
              </div>

              {post.comments && post.comments.length > 0 && (
                <div className="space-y-2 border-l-2 border-emerald-200 pl-3 sm:pl-4">
                  {post.comments.map((comment) => {
                    const isInstructorReply = comment.author_role === 'Instructor & Moderator';
                    return (
                      <div
                        key={comment.id}
                        className={`rounded-2xl border p-3 sm:p-3.5 ${
                          isInstructorReply
                            ? 'border-emerald-200 bg-emerald-50/80'
                            : 'border-slate-200 bg-slate-50'
                        }`}
                      >
                        <div className="mb-2 flex flex-wrap items-center gap-1.5 sm:gap-2">
                          {comment.author_avatar ? (
                            <img
                              src={comment.author_avatar}
                              alt={comment.author_name || 'Community member'}
                              className="h-7 w-7 rounded-full object-cover ring-1 ring-emerald-100 shrink-0"
                            />
                          ) : (
                            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-black text-emerald-800 shrink-0">
                              {comment.author_name?.[0]?.toUpperCase() || 'U'}
                            </div>
                          )}
                          <span className="text-[11px] font-black text-slate-800">
                            {comment.author_name || 'Community member'}
                          </span>
                          {isInstructorReply && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[9px] font-black uppercase tracking-wide text-emerald-800">
                              <ShieldCheck className="h-3 w-3" />
                              Instructor
                            </span>
                          )}
                          <time className="ml-auto text-[10px] text-slate-400">
                            {new Date(comment.created_at).toLocaleDateString()}
                          </time>
                        </div>
                        <p className="whitespace-pre-wrap text-xs leading-5 text-slate-700">
                          {comment.comment}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold text-[11px]">
                    {post.category}
                  </span>
                  {post.tags?.map(t => (
                    <span key={t} className="text-[11px] text-emerald-700 font-medium">#{t}</span>
                  ))}
                </div>

                <div className="flex items-center gap-4 text-slate-500">
                  <button
                    onClick={() => handleUpvote(post.id)}
                    className="flex items-center gap-1.5 hover:text-emerald-600 transition-colors font-semibold"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{post.upvotes}</span>
                  </button>
                  <div className="flex items-center gap-1.5 font-semibold">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{post.replies_count} replies</span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* New Topic Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          onClick={closeModal}
        >
          <div
            ref={topicModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-community-topic-title"
            className="bg-white rounded-2xl sm:rounded-3xl max-w-lg w-full p-5 sm:p-8 space-y-5 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto lms-scale-in focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 id="new-community-topic-title" className="text-lg font-bold text-slate-900">Start a Community Discussion</h3>
              <p className="text-xs text-slate-500 mt-0.5">Share code snippets, architectural questions, or setup tips.</p>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Topic Title</label>
                <input
                  type="text"
                  placeholder="e.g. Best pattern for JWT silent refresh in React 19"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                >
                  <option value="Architecture & Security">Architecture & Security</option>
                  <option value="Frontend Engineering">Frontend Engineering</option>
                  <option value="Generative AI">Generative AI</option>
                  <option value="Career & Projects">Career & Projects</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Discussion Content</label>
                <textarea
                  rows={4}
                  placeholder="Describe your question or insight in detail..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 sm:gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 sm:flex-initial px-4 py-2.5 sm:py-2 rounded-xl text-slate-600 font-bold bg-slate-100 sm:bg-transparent hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-200 cursor-pointer"
                >
                  Publish Discussion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
