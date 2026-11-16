import React, { useEffect, useState } from 'react';
import { 
  MessageSquare, 
  Pin, 
  ThumbsUp, 
  Send, 
  Plus, 
  Search, 
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';
import { api } from '../../services/api';
import { CommunityPost } from '../../types';

export const StaffCommunity: React.FC = () => {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [search, setSearch] = useState('');
  const [replyInput, setReplyInput] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await api.getCommunityPosts();
      setPosts(data);
      setLoading(false);
    };
    load();
  }, []);

  const handleTogglePin = (id: number) => {
    setPosts(prev => prev.map(p => p.id === id ? { ...p, is_pinned: !p.is_pinned } : p));
  };

  const handleReply = (postId: number) => {
    const text = replyInput[postId];
    if (!text?.trim()) return;

    setPosts(prev => prev.map(p => p.id === postId ? { ...p, replies_count: p.replies_count + 1 } : p));
    setReplyInput(prev => ({ ...prev, [postId]: '' }));
    alert('Instructor official answer published!');
  };

  const filtered = posts.filter(p => {
    const q = (search || '').toLowerCase();
    return (p.title || '').toLowerCase().includes(q) || 
           (p.content || '').toLowerCase().includes(q);
  });

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Community Moderation</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Instructor Discussion & Q&A Board
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Answer technical student questions, pin architectural guidance, and foster community discussions.
          </p>
        </div>

        <div className="w-full sm:w-72 relative">
          <input
            type="text"
            placeholder="Search discussions..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-indigo-500 outline-none shadow-2xs"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Posts List */}
      <div className="space-y-6">
        {loading ? (
          <div className="h-48 bg-slate-200 rounded-3xl animate-pulse"></div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-500">
            No discussion topics found matching your search.
          </div>
        ) : (
          filtered.map((post) => (
            <div
              key={post.id}
              className={`bg-white rounded-3xl border p-6 sm:p-7 shadow-2xs space-y-4 ${
                post.is_pinned ? 'border-indigo-200 bg-gradient-to-r from-indigo-50/20 to-white' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  {post.author_avatar ? (
                    <img
                      src={post.author_avatar}
                      alt={post.author_name}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-indigo-100"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center">
                      {post.author_name?.[0] || 'U'}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-xs">{post.author_name}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {post.author_role}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(post.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleTogglePin(post.id)}
                  className={`p-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${
                    post.is_pinned
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                  title={post.is_pinned ? 'Unpin topic' : 'Pin topic'}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>{post.is_pinned ? 'Pinned' : 'Pin'}</span>
                </button>
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900 leading-snug">{post.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{post.content}</p>
              </div>

              {/* Staff quick reply form */}
              <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Post an official instructor answer..."
                  value={replyInput[post.id] || ''}
                  onChange={(e) => setReplyInput({ ...replyInput, [post.id]: e.target.value })}
                  className="flex-1 px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                />
                <button
                  onClick={() => handleReply(post.id)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-3 h-3" />
                  <span>Reply</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
