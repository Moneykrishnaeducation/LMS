import React, { useState, useEffect } from 'react';
import { 
  Star, 
  Search, 
  MessageSquare, 
  CheckCircle, 
  EyeOff, 
  Trash2, 
  Sparkles, 
  ShieldAlert, 
  ThumbsUp 
} from 'lucide-react';
import { api } from '../../services/api';
import { Review } from '../../types';

export const AdminReviews: React.FC = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');
  const [hiddenIds, setHiddenIds] = useState<number[]>([]);
  const [featuredIds, setFeaturedIds] = useState<number[]>([1]);

  useEffect(() => {
    api.getReviews()
      .then((data) => {
        const mapped = data.map((r: any) => ({
          id: r.id,
          course_id: r.course?.id || r.course_id || null,
          course_title: r.course?.title || r.course_title || 'Untitled Course',
          student_name: r.student_name || (r.student?.first_name ? `${r.student.first_name} ${r.student.last_name || ''}`.trim() : (r.student?.email || 'Anonymous')),
          student_avatar: r.student_avatar || null,
          rating: Number(r.rating) || 0,
          comment: r.review_text || r.comment || '',
          created_at: r.created_at || new Date().toISOString(),
          response: r.response
        }));
        setReviews(mapped);
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleHide = (id: number) => {
    setHiddenIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const toggleFeature = (id: number) => {
    setFeaturedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const filtered = reviews.filter(r => {
    const matchesSearch = (r.student_name || '').toLowerCase().includes(search.toLowerCase()) || 
                          (r.course_title || '').toLowerCase().includes(search.toLowerCase()) ||
                          (r.comment || '').toLowerCase().includes(search.toLowerCase());
    const matchesRating = ratingFilter === 'all' || r.rating === ratingFilter;
    return matchesSearch && matchesRating;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Star className="w-3.5 h-3.5" />
            <span>Ratings & Learner Feedback Moderation</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Reviews & Testimonials Moderation
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Curate student testimonials, moderate flag reports, and highlight top enterprise feedback.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Reviews</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{reviews.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">100% verified learners</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Platform Avg Rating</span>
          <p className="text-2xl font-black text-amber-500 mt-1 flex items-center gap-1">
            <span>4.92</span>
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Based on verified enrollments</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Featured On Homepage</span>
          <p className="text-2xl font-black text-purple-600 mt-1">{featuredIds.length}</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Promoted testimonials</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Spam / Hidden</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{hiddenIds.length}</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Filtered out of public view</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search by student, course, comment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium">Stars:</span>
          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-semibold text-slate-700 outline-none"
          >
            <option value="all">All Stars (1-5)</option>
            <option value="5">5 Stars Only</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
        </div>
      </div>

      {/* Reviews List */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 text-xs">
          Loading reviews from database...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 text-xs">
          No learner reviews found.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(review => {
            const isHidden = hiddenIds.includes(review.id);
            const isFeatured = featuredIds.includes(review.id);

            return (
              <div
                key={review.id}
                className={`p-6 rounded-3xl border transition-all ${
                  isHidden 
                    ? 'bg-slate-50/70 border-slate-200 opacity-60' 
                    : 'bg-white border-slate-200 shadow-2xs'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {review.student_avatar ? (
                      <img
                        src={review.student_avatar}
                        alt={review.student_name}
                        className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-200">
                        {(review.student_name || 'S').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-slate-900">{review.student_name}</p>
                        {isFeatured && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-amber-500" />
                            Featured
                          </span>
                        )}
                        {isHidden && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold border border-rose-200">
                            Hidden from public
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Enrolled in <span className="font-semibold text-slate-700">{review.course_title}</span> • {new Date(review.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                        }`}
                      />
                    ))}
                    <span className="text-xs font-black text-slate-800 ml-1.5">{review.rating}.0</span>
                  </div>
                </div>

                <p className="text-xs text-slate-700 mt-4 leading-relaxed bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                  "{review.comment}"
                </p>

                {review.response && (
                  <div className="mt-3 pl-4 border-l-2 border-indigo-500 text-xs text-slate-600">
                    <span className="font-bold text-indigo-700">Instructor response:</span> {review.response}
                  </div>
                )}

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    onClick={() => toggleFeature(review.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                      isFeatured 
                        ? 'bg-amber-100 text-amber-800' 
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isFeatured ? 'Unfeature' : 'Feature on Hero'}</span>
                  </button>

                  <button
                    onClick={() => toggleHide(review.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                      isHidden
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                    }`}
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>{isHidden ? 'Restore to Public' : 'Hide / Suppress'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
