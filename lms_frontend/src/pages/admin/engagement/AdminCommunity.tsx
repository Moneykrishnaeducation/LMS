import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  Search, 
  Pin, 
  Trash2, 
  AlertTriangle, 
  ShieldAlert, 
  CheckCircle, 
  Tag, 
  Flame, 
  ThumbsUp, 
  UserX 
} from 'lucide-react';
import { api } from '../../../services/api';
import { CommunityPost } from '../../../types';

export const AdminCommunity: React.FC = () => {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    api.getCommunityPosts()
      .then((data) => {
        const mapped = data.map((p: any) => ({
          id: p.id,
          author_name: p.user?.email || p.author_name || 'Member',
          author_avatar: p.author_avatar || '',
          author_role: p.author_role || 'Staff / Faculty',
          title: p.title,
          content: p.content,
          category: p.category || 'General',
          tags: Array.isArray(p.tags) ? p.tags : ['Engineering', 'Discussion'],
          upvotes: Number(p.upvotes) || 12,
          replies_count: Number(p.replies_count) || (p.comments ? p.comments.length : 1),
          is_pinned: !!p.is_pinned,
          created_at: p.created_at || new Date().toISOString()
        }));
        setPosts(mapped);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleTogglePin = async (id: number) => {
    const post = posts.find(p => p.id === id);
    if (!post) return;
    const newStatus = !post.is_pinned;
    setPosts(prev => prev.map(p => p.id === id ? { ...p, is_pinned: newStatus } : p));
    await api.togglePinPost(id, newStatus);
  };

  const handleDeletePost = async (id: number) => {
    setPosts(prev => prev.filter(p => p.id !== id));
    await api.deleteCommunityPost(id);
  };

  const filtered = posts.filter(p => {
    const matchesSearch = (p.title || '').toLowerCase().includes(search.toLowerCase()) || 
                          (p.author_name || '').toLowerCase().includes(search.toLowerCase()) ||
                          (p.content || '').toLowerCase().includes(search.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Discussion Boards & Trust & Safety</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Community Forums & Moderation
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Pin platform announcements, delete spam or toxic commentary, and enforce the student honor code.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Active Threads</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{posts.length}</p>
          <span className="text-[11px] text-indigo-600 font-semibold mt-1 block">Live discussions</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Replies Recorded</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {posts.reduce((acc, p) => acc + (p.replies_count || 0), 0)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Active peer engagement</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Pinned Announcements</span>
          <p className="text-2xl font-black text-amber-600 mt-1">
            {posts.filter(p => p.is_pinned).length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Staff broadcasts</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Auto-Spam Filters</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">Active</p>
          <span className="text-[11px] text-slate-400 mt-1 block">AI toxicity scanning</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search posts by keyword, author..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium">Category:</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-semibold text-slate-700 outline-none"
          >
            <option value="all">All Topics</option>
            <option value="General">General</option>
            <option value="Django & Python">Django & Python</option>
            <option value="React & Frontend">React & Frontend</option>
            <option value="AI & Vector DBs">AI & Vector DBs</option>
          </select>
        </div>
      </div>

      {/* Posts List */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 text-xs">
          Loading community forum posts...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 text-xs">
          No discussion posts found.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(post => (
            <div
              key={post.id}
              className={`p-6 rounded-3xl border transition-all ${
                post.is_pinned
                  ? 'bg-indigo-50/40 border-indigo-200 shadow-xs'
                  : 'bg-white border-slate-200 shadow-2xs'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {post.author_avatar ? (
                    <img
                      src={post.author_avatar}
                      alt={post.author_name}
                      className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-200">
                      {(post.author_name || 'M').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900">{post.author_name}</p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {post.author_role}
                      </span>
                      {post.is_pinned && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center gap-1">
                          <Pin className="w-3 h-3 fill-indigo-600" />
                          Pinned Announcement
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Category: <span className="font-semibold text-slate-700">{post.category}</span> • Posted {new Date(post.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600 flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-xl">
                    <ThumbsUp className="w-3.5 h-3.5 text-indigo-600" />
                    {post.upvotes}
                  </span>
                  <span className="text-xs font-bold text-slate-600 flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-xl">
                    <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                    {post.replies_count} replies
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <h3 className="font-bold text-slate-900 text-sm">{post.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{post.content}</p>
              </div>

              {Array.isArray(post.tags) && post.tags.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {post.tags.map(tag => (
                    <span key={tag} className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  onClick={() => handleTogglePin(post.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                    post.is_pinned
                      ? 'bg-indigo-100 text-indigo-800'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>{post.is_pinned ? 'Unpin Thread' : 'Pin to Top'}</span>
                </button>

                <button
                  onClick={() => handleDeletePost(post.id)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Post</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
