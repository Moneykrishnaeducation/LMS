import React, { useState, useEffect } from 'react';
import { 
  Star, 
  Search, 
  MessageSquare, 
  CheckCircle, 
  XCircle,
  EyeOff, 
  Trash2, 
  Sparkles, 
  ShieldAlert, 
  ThumbsUp,
  Clock,
  Check,
  X,
  Loader2,
  AlertTriangle,
  Info
} from 'lucide-react';
import { api, apiClient } from '../../../services/api';
import { Review } from '../../../types';
import { AdminConfirmDialog, AdminSectionHeader, AdminToast, AdminToastMessage } from '../../../components/admin';

const isHtmlFallbackResponse = (res: { data: unknown; headers?: any }): boolean => {
  const headerVal =
    typeof res.headers?.get === 'function'
      ? res.headers.get('content-type')
      : res.headers?.['content-type'] ?? res.headers?.['Content-Type'];
  const contentType = String(headerVal ?? '').toLowerCase();
  return contentType.includes('text/html') || typeof res.data === 'string';
};

export const AdminReviews: React.FC = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [endpointUnavailable, setEndpointUnavailable] = useState(false);
  const [search, setSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Review | null>(null);
  const [toastMsg, setToastMsg] = useState<AdminToastMessage | null>(null);

  const showToast = (next: AdminToastMessage) => {
    setToastMsg(next);
    window.setTimeout(() => setToastMsg(null), 4000);
  };

  const fetchReviews = async () => {
    setLoading(true);
    setEndpointUnavailable(false);
    try {
      const res = await apiClient.get('/student/reviews/course-reviews/');
      if (isHtmlFallbackResponse(res)) {
        setReviews([]);
        setEndpointUnavailable(true);
        return;
      }
      const rawData = res.data;
      const raw = Array.isArray(rawData)
        ? rawData.filter((item: any) => item != null && typeof item === 'object')
        : rawData && typeof rawData === 'object' && Array.isArray(rawData.results)
          ? rawData.results.filter((item: any) => item != null && typeof item === 'object')
          : [];
      const mapped: Review[] = raw.map((r: any) => ({
        id: r.id,
        course_id: r.course_id || (typeof r.course === 'object' ? r.course?.id : r.course) || 0,
        course_title: r.course_title || (typeof r.course === 'object' ? r.course?.title : '') || 'Curriculum Course',
        course_category: r.course_category || (typeof r.course === 'object' ? r.course?.category?.name : '') || 'Software Engineering',
        student_id: r.student_id || (typeof r.student === 'object' ? r.student?.id : r.student) || 0,
        student_name: r.student_name || (r.student?.first_name ? `${r.student.first_name} ${r.student.last_name || ''}`.trim() : (r.student?.email || 'Verified Scholar')),
        student_avatar: r.student_avatar || r.student?.profile_image || '',
        rating: Number(r.rating) || 5,
        review_title: r.review_title || 'Outstanding learning experience',
        comment: r.comment || r.review_text || '',
        is_approved: r.is_approved !== undefined ? Boolean(r.is_approved) : false,
        created_at: r.created_at || new Date().toISOString(),
        response: r.response,
      }));
      setReviews(mapped);
    } catch (err: any) {
      setReviews([]);
      if (err?.response?.status === 404) {
        setEndpointUnavailable(true);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const handleApprove = async (id: number) => {
    setActionLoadingId(id);
    const success = await api.approveReview(id);
    if (success) {
      setReviews(prev => prev.map(r => r.id === id ? { ...r, is_approved: true } : r));
      showToast({ message: 'Review approved and live on public pages.', type: 'success' });
    } else {
      showToast({ message: 'Failed to approve review.', type: 'error' });
    }
    setActionLoadingId(null);
  };

  const handleReject = async (id: number) => {
    setActionLoadingId(id);
    const success = await api.rejectReview(id);
    if (success) {
      setReviews(prev => prev.map(r => r.id === id ? { ...r, is_approved: false } : r));
      showToast({ message: 'Review unpublished from public pages.', type: 'success' });
    } else {
      showToast({ message: 'Failed to reject review.', type: 'error' });
    }
    setActionLoadingId(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoadingId(deleteTarget.id);
    const success = await api.deleteReview(deleteTarget.id);
    if (success) {
      setReviews(prev => prev.filter(r => r.id !== deleteTarget.id));
      showToast({ message: 'Review removed permanently.', type: 'success' });
      setDeleteTarget(null);
    } else {
      showToast({ message: 'Failed to delete review.', type: 'error' });
    }
    setActionLoadingId(null);
  };

  const approvedCount = reviews.filter(r => r.is_approved).length;
  const pendingCount = reviews.filter(r => !r.is_approved).length;
  const avgRating = reviews.length > 0
    ? (reviews.reduce((acc, curr) => acc + (Number(curr.rating) || 5), 0) / reviews.length).toFixed(1)
    : '5.0';

  const filtered = reviews.filter(r => {
    const q = search.toLowerCase();
    const matchesSearch = 
      (r.student_name || '').toLowerCase().includes(q) || 
      (r.course_title || '').toLowerCase().includes(q) ||
      (r.comment || '').toLowerCase().includes(q) ||
      (r.review_title || '').toLowerCase().includes(q);

    const matchesRating = ratingFilter === 'all' || r.rating === ratingFilter;
    const matchesStatus = 
      statusFilter === 'all' 
        ? true 
        : statusFilter === 'approved' 
          ? Boolean(r.is_approved) 
          : !r.is_approved;

    return matchesSearch && matchesRating && matchesStatus;
  });

  return (
    <div className="space-y-6 font-sans">
      
      {/* Toast Alert */}
      <AdminToast toast={toastMsg} onDismiss={() => setToastMsg(null)} />

      {/* Header */}
      <AdminSectionHeader
        eyebrow="Ratings & feedback"
        title="Reviews & testimonials moderation"
        description="Approve or unpublish learner reviews before they appear on public pages."
      />

      {endpointUnavailable && (
        <div role="note" className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">
            The course reviews endpoint (<span className="font-mono font-semibold">/student/reviews/course-reviews/</span>) is not exposed in the current backend API. Reviews cannot be loaded or moderated until this route is mounted.
          </p>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Submissions</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{endpointUnavailable ? '—' : reviews.length}</p>
          <span className="text-[11px] text-slate-500 font-semibold mt-1 block">{endpointUnavailable ? 'Endpoint unavailable' : 'All student submissions'}</span>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Live On Landing Page</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{endpointUnavailable ? '—' : approvedCount}</p>
          <span className={`text-[11px] font-semibold mt-1 block ${endpointUnavailable ? 'text-slate-400' : 'text-emerald-600'}`}>{endpointUnavailable ? 'Endpoint unavailable' : 'Approved & Publicly Visible'}</span>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pending Moderation</span>
          <p className="text-2xl font-black text-amber-500 mt-1">{endpointUnavailable ? '—' : pendingCount}</p>
          <span className={`text-[11px] font-semibold mt-1 block ${endpointUnavailable ? 'text-slate-400' : 'text-amber-600'}`}>{endpointUnavailable ? 'Endpoint unavailable' : 'Awaiting Admin Decision'}</span>
        </div>

        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Platform Avg Rating</span>
          <p className="text-2xl font-black text-slate-900 mt-1 flex items-center gap-1.5">
            <span>{endpointUnavailable ? '—' : avgRating}</span>
            {!endpointUnavailable && <Star className="w-5 h-5 fill-amber-400 text-amber-400" />}
          </p>
          <span className="text-[11px] text-slate-400 font-medium mt-1 block">{endpointUnavailable ? 'Endpoint unavailable' : 'Verified course feedback'}</span>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        
        {/* Status Tab Switch */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl w-full sm:w-auto">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              statusFilter === 'all' 
                ? 'bg-white text-slate-900 shadow-xs' 
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({reviews.length})
          </button>
          <button
            onClick={() => setStatusFilter('pending')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              statusFilter === 'pending' 
                ? 'bg-amber-500 text-white shadow-xs' 
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-3 h-3" />
            <span>Pending ({pendingCount})</span>
          </button>
          <button
            onClick={() => setStatusFilter('approved')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
              statusFilter === 'approved' 
                ? 'bg-emerald-600 text-white shadow-xs' 
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CheckCircle className="w-3 h-3" />
            <span>Approved & Live ({approvedCount})</span>
          </button>
        </div>

        {/* Search & Rating Filter */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <input aria-label="Search by student, course, comment"
              type="text"
              placeholder="Search by student, course, comment..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          </div>

          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-700 outline-none cursor-pointer"
          >
            <option value="all">All Stars</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
        </div>
      </div>

      {/* Reviews List */}
      {loading ? (
        <div className="p-16 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 text-xs">
          <Loader2 className="w-6 h-6 animate-spin text-teal-700 mx-auto mb-2" />
          <span>Loading reviews from database...</span>
        </div>
      ) : endpointUnavailable ? (
        <div className="p-12 text-center text-slate-500 bg-white rounded-3xl border border-slate-200 text-xs font-medium space-y-2">
          <Info className="w-7 h-7 mx-auto text-amber-500" aria-hidden="true" />
          <p className="text-slate-800 font-bold text-sm">Reviews endpoint not mounted</p>
          <p className="text-slate-500">The current backend API does not expose the legacy course reviews route.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-16 text-center text-slate-500 bg-white rounded-3xl border border-slate-200 text-xs font-medium space-y-2">
          <p className="text-slate-800 font-bold text-sm">No reviews found</p>
          <p className="text-slate-400">There are no reviews matching your active filters.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map(review => {
            const isApproved = Boolean(review.is_approved);
            const isActing = actionLoadingId === review.id;

            return (
              <div
                key={review.id}
                className={`p-6 rounded-3xl border transition-all ${
                  isApproved 
                    ? 'bg-white border-slate-200 shadow-2xs' 
                    : 'bg-amber-50/40 border-amber-200/80 shadow-xs'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  
                  {/* Author & Course Meta */}
                  <div className="flex items-center gap-3.5">
                    {review.student_avatar ? (
                      <img
                        src={review.student_avatar}
                        alt={review.student_name}
                        className="w-11 h-11 rounded-2xl object-cover shrink-0 ring-2 ring-slate-100"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-600 to-teal-800 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {(review.student_name || 'S').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-slate-900 text-sm">{review.student_name}</p>
                        
                        {/* Approval Status Badge */}
                        {isApproved ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200 flex items-center gap-1">
                            <CheckCircle className="w-3 h-3 text-emerald-600" />
                            <span>Approved • Live on Landing Page</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold border border-amber-300 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>Pending Approval • Hidden from Public</span>
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-500">
                        Course: <span className="font-semibold text-slate-800">{review.course_title}</span> • {new Date(review.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                    </div>
                  </div>

                  {/* Rating Stars */}
                  <div className="flex items-center gap-1.5 self-start sm:self-auto bg-amber-50 px-3 py-1.5 rounded-xl border border-amber-200/60">
                    <div className="flex items-center text-amber-400">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-black text-amber-700">{review.rating}.0</span>
                  </div>
                </div>

                {/* Review Title & Body */}
                <div className="mt-4 p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                  {review.review_title && (
                    <h4 className="text-xs font-bold text-slate-900">
                      "{review.review_title}"
                    </h4>
                  )}
                  <p className="text-xs text-slate-700 leading-relaxed font-normal">
                    {review.comment}
                  </p>
                </div>

                {/* Moderation Actions Bar */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-400">
                    ID #{review.id} • Registered Review Record
                  </span>

                  <div className="flex items-center gap-2">
                    {isApproved ? (
                      <button
                        onClick={() => handleReject(review.id)}
                        disabled={isActing}
                        className="px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 active:scale-95 disabled:opacity-50"
                        title="Unpublish this review from the public landing page"
                      >
                        {isActing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-600" />
                        )}
                        <span>Reject / Unpublish</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleApprove(review.id)}
                        disabled={isActing}
                        className="px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs active:scale-95 disabled:opacity-50"
                        title="Approve this review and publish it directly to the Landing Page"
                      >
                        {isActing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                        ) : (
                          <Check className="w-3.5 h-3.5 text-white" />
                        )}
                        <span>Approve & Publish to Landing Page</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(review)}
                      disabled={isActing}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Permanently Delete Review"
                      aria-label={`Delete review by ${review.student_name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}
      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete review?"
        description={`Are you sure you want to permanently delete the review by "${deleteTarget?.student_name || 'this student'}"?`}
        confirmLabel="Delete review"
        loading={Boolean(deleteTarget && actionLoadingId === deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        titleId="delete-review-confirm-title"
      />
    </div>
  );
};
