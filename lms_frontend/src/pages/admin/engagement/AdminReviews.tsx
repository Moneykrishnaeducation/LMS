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
import { AdminConfirmDialog, AdminToast, AdminToastMessage } from '../../../components/admin';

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
      const res = await apiClient.get('/api/admin/reviews/');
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

      {/* Editorial Header */}
      <header className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0d3b2e] text-amber-300 shadow-sm">
            <Star className="h-5 w-5 fill-amber-300" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-emerald-800">Ratings &amp; Feedback</p>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-2xl">Reviews &amp; testimonials</h2>
            <p className="mt-0.5 text-xs text-slate-500">Approve or unpublish learner reviews before they appear on public pages.</p>
          </div>
        </div>
        <div className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-1.5 text-xs font-extrabold text-amber-800 shadow-2xs sm:self-center">
          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
          <span className="tabular-nums">{endpointUnavailable ? '—' : `${avgRating} avg`}</span>
        </div>
      </header>

      {endpointUnavailable && (
        <div role="note" className="flex items-start gap-3 rounded-xl border-l-4 border-l-amber-500 border border-amber-200/80 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p className="leading-relaxed">
            The course reviews endpoint (<span className="font-mono font-semibold">/student/reviews/course-reviews/</span>) is not exposed in the current backend API. Reviews cannot be loaded or moderated until this route is mounted.
          </p>
        </div>
      )}

      {/* Architectural Bento KPI Strip */}
      <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm lg:grid-cols-4 lg:divide-y-0">
        <div className="space-y-1.5 p-4 sm:p-5">
          <span className="block h-1 w-7 rounded-full bg-slate-800" />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Submissions</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-950 sm:text-3xl">{endpointUnavailable ? '—' : reviews.length}</p>
          <p className="text-[11px] text-slate-500">{endpointUnavailable ? 'Endpoint unavailable' : 'All student reviews'}</p>
        </div>

        <div className="space-y-1.5 p-4 sm:p-5">
          <span className="block h-1 w-7 rounded-full bg-[#0d3b2e]" />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Live Public</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-emerald-700 sm:text-3xl">{endpointUnavailable ? '—' : approvedCount}</p>
          <p className="text-[11px] text-emerald-700 font-medium">{endpointUnavailable ? 'Endpoint unavailable' : 'Approved & visible'}</p>
        </div>

        <div className="space-y-1.5 p-4 sm:p-5">
          <span className="block h-1 w-7 rounded-full bg-amber-500" />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pending</p>
          <p className="text-2xl font-extrabold tabular-nums tracking-tight text-amber-600 sm:text-3xl">{endpointUnavailable ? '—' : pendingCount}</p>
          <p className="text-[11px] text-amber-700 font-medium">{endpointUnavailable ? 'Endpoint unavailable' : 'Awaiting decision'}</p>
        </div>

        <div className="space-y-1.5 p-4 sm:p-5">
          <span className="block h-1 w-7 rounded-full bg-amber-400" />
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Avg Rating</p>
          <p className="flex items-center gap-1.5 text-2xl font-extrabold tabular-nums tracking-tight text-slate-950 sm:text-3xl">
            <span>{endpointUnavailable ? '—' : avgRating}</span>
            {!endpointUnavailable && <Star className="h-5 w-5 fill-amber-400 text-amber-400" />}
          </p>
          <p className="text-[11px] text-slate-500">{endpointUnavailable ? 'Endpoint unavailable' : 'Verified feedback'}</p>
        </div>
      </div>

      {/* Segmented Toolbar */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-2.5 lg:flex-row lg:items-center lg:p-3">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer sm:px-3.5 sm:text-xs ${
              statusFilter === 'all'
                ? 'bg-[#0d3b2e] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({reviews.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer sm:px-3.5 sm:text-xs ${
              statusFilter === 'pending'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="hidden h-3 w-3 sm:block" />
            <span>Pending ({pendingCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('approved')}
            className={`inline-flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer sm:px-3.5 sm:text-xs ${
              statusFilter === 'approved'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CheckCircle className="hidden h-3 w-3 sm:block" />
            <span>Live ({approvedCount})</span>
          </button>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:w-64">
            <input
              aria-label="Search by student, course, comment"
              type="search"
              placeholder="Search student, course, comment..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-4 text-xs font-medium text-slate-800 shadow-2xs outline-none transition focus:border-[#0d3b2e] focus:ring-2 focus:ring-[#0d3b2e]/15"
            />
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          </div>

          <select
            value={ratingFilter}
            onChange={(e) => setRatingFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800 shadow-2xs outline-none cursor-pointer focus:border-[#0d3b2e]"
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
        <div className="rounded-2xl border border-slate-200 bg-white p-14 text-center text-xs font-medium text-slate-500">
          <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#0d3b2e]" />
          <span>Loading reviews from database...</span>
        </div>
      ) : endpointUnavailable ? (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs font-medium text-slate-500">
          <Info className="mx-auto h-7 w-7 text-amber-500" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-800">Reviews endpoint not mounted</p>
          <p className="text-slate-500">The current backend API does not expose the legacy course reviews route.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="space-y-2 rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center text-xs font-medium text-slate-500">
          <p className="text-sm font-bold text-slate-800">No reviews found</p>
          <p className="text-slate-400">There are no reviews matching your active filters.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(review => {
            const isApproved = Boolean(review.is_approved);
            const isActing = actionLoadingId === review.id;

            return (
              <article
                key={review.id}
                className={`rounded-2xl border border-l-4 bg-white p-4 shadow-2xs transition hover:shadow-md sm:p-5 ${
                  isApproved
                    ? 'border-slate-200 border-l-[#0d3b2e]'
                    : 'border-amber-200/90 border-l-amber-500'
                }`}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 items-center gap-3.5">
                    {review.student_avatar ? (
                      <img
                        src={review.student_avatar}
                        alt={review.student_name}
                        className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xs font-extrabold text-emerald-200">
                        {(review.student_name || 'S').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-extrabold text-slate-950">{review.student_name}</p>
                        {isApproved ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">
                            <CheckCircle className="h-3 w-3 text-emerald-600" />
                            Live
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-200">
                            <Clock className="h-3 w-3 text-amber-600" />
                            Pending
                          </span>
                        )}
                      </div>

                      <p className="truncate text-xs text-slate-500">
                        <span className="font-semibold text-slate-800">{review.course_title}</span> &bull; {new Date(review.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-amber-200/80 bg-amber-50 px-3 py-1.5 sm:self-auto">
                    <div className="flex items-center">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-extrabold tabular-nums text-amber-800">{review.rating}.0</span>
                  </div>
                </div>

                <div className="mt-3.5 border-l-2 border-slate-100 pl-3.5 space-y-1">
                  {review.review_title && (
                    <h4 className="text-xs font-extrabold text-slate-900">&ldquo;{review.review_title}&rdquo;</h4>
                  )}
                  <p className="text-xs leading-relaxed text-slate-600">{review.comment}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3">
                  <span className="font-mono text-[11px] font-semibold text-slate-400">
                    REF #{review.id}
                  </span>

                  <div className="flex items-center gap-2">
                    {isApproved ? (
                      <button
                        onClick={() => handleReject(review.id)}
                        disabled={isActing}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                      >
                        {isActing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
                        <span>Unpublish</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleApprove(review.id)}
                        disabled={isActing}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#0d3b2e] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#134e3e] disabled:opacity-50 cursor-pointer"
                      >
                        {isActing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        <span>Approve &amp; Publish</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(review)}
                      disabled={isActing}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      title="Permanently Delete Review"
                      aria-label={`Delete review by ${review.student_name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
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
