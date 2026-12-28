import React, { useCallback, useEffect, useState } from 'react';
import { Star, MessageSquare, CheckCircle2, Send, ThumbsUp, Filter, AlertCircle, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { Review } from '../../types';

export const StaffReviews: React.FC = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [replyInput, setReplyInput] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionErrors, setActionErrors] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getStaffReviews({ throwOnError: true });
      setReviews(data);
    } catch (err) {
      console.error('Failed to load staff reviews:', err);
      setLoadError('Could not load student reviews. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleRespond = async (id: number) => {
    const text = replyInput[id];
    if (!text?.trim()) return;

    setActionErrors(prev => ({ ...prev, [id]: '' }));
    try {
      const res = await api.respondToReview(id, text);
      if (!res) {
        setActionErrors(prev => ({ ...prev, [id]: 'Could not publish your reply. Please try again.' }));
        return;
      }
      setReviews(prev => prev.map(r => r.id === id ? { ...r, response: text } : r));
      setReplyInput(prev => ({ ...prev, [id]: '' }));
    } catch (err) {
      console.error('Failed to respond to review:', err);
      setActionErrors(prev => ({ ...prev, [id]: 'Could not publish your reply. Please try again.' }));
    }
  };

  const fiveStarPct = reviews.length > 0
    ? Math.round((reviews.filter(r => Number(r.rating) >= 5).length / reviews.length) * 100)
    : null;
  const fiveStarLabel =
    fiveStarPct === null
      ? '—'
      : fiveStarPct >= 80
      ? 'Strong satisfaction'
      : fiveStarPct >= 50
      ? 'Moderate satisfaction'
      : 'Needs attention';
  const fiveStarColor =
    fiveStarPct === null
      ? 'text-slate-400'
      : fiveStarPct >= 80
      ? 'text-emerald-600'
      : fiveStarPct >= 50
      ? 'text-teal-700'
      : 'text-amber-600';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold mb-2">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          <span>Student Feedback</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Course Ratings & Student Reviews
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Read student feedback, inspect average course satisfaction scores, and publish instructor replies.
        </p>
      </div>

      {loadError && (
        <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Ratings Overview Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center font-black text-2xl">
            {reviews.length > 0 
              ? (reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0) / reviews.length).toFixed(1)
              : '0.0'}
          </div>
          <div>
            <div className="flex items-center gap-1 text-amber-400">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <p className="text-xs font-bold text-slate-800 mt-1">Average Course Rating</p>
            <span className="text-[11px] text-slate-400">Based on {reviews.length} verified review{reviews.length !== 1 ? 's' : ''}</span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-medium text-slate-500">5-Star Reviews</span>
          <p className="text-2xl font-black text-slate-900 mt-2">
            {fiveStarPct === null ? '—' : `${fiveStarPct}%`}
          </p>
          <span className={`text-[11px] font-semibold ${fiveStarColor}`}>{fiveStarLabel}</span>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-medium text-slate-500">Response Rate</span>
          <p className="text-2xl font-black text-slate-900 mt-2">
            {reviews.length > 0 
              ? `${Math.round((reviews.filter(r => Boolean(r.response)).length / reviews.length) * 100)}%`
              : '0%'}
          </p>
          <span className="text-[11px] text-slate-400">Replied to by teaching staff</span>
        </div>
      </div>

      {/* Reviews List */}
      <div className="space-y-4">
        {loading ? (
          <div className="h-48 bg-slate-200 rounded-3xl animate-pulse"></div>
        ) : reviews.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-500">
            No student ratings or reviews received yet.
          </div>
        ) : (
          reviews.map((rev) => (
            <div key={rev.id} className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-2xs space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  {rev.student_avatar ? (
                    <img
                      src={rev.student_avatar}
                      alt={rev.student_name}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-teal-100"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-teal-50 text-teal-700 font-bold flex items-center justify-center text-xs">
                      {rev.student_name?.[0] || 'S'}
                    </div>
                  )}
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">{rev.student_name}</h4>
                    <span className="text-[11px] text-slate-400">{new Date(rev.created_at).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${i < Math.floor(rev.rating) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
                  {rev.course_title}
                </span>
                <p className="text-xs text-slate-700 mt-2 leading-relaxed">"{rev.comment}"</p>
              </div>

              {/* Published Instructor Response */}
              {rev.response ? (
                <div className="p-4 rounded-2xl bg-teal-50/60 border border-teal-100 text-xs space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-teal-900">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" />
                    <span>Your Response:</span>
                  </div>
                  <p className="text-teal-800 leading-relaxed">{rev.response}</p>
                </div>
              ) : (
                <div className="space-y-2 pt-2">
                  {actionErrors[rev.id] && (
                    <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{actionErrors[rev.id]}</span>
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Write a public instructor reply to this review..."
                      value={replyInput[rev.id] || ''}
                      onChange={(e) => setReplyInput({ ...replyInput, [rev.id]: e.target.value })}
                      className="flex-1 px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none"
                    />
                    <button
                      onClick={() => handleRespond(rev.id)}
                      className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      <span>Reply</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
