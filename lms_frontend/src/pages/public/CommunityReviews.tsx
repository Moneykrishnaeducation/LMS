import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Star, 
  Search, 
  CheckCircle2, 
  ThumbsUp, 
  Sparkles, 
  ArrowRight, 
  Award, 
  ShieldCheck, 
  Users, 
  BookOpen,
  Quote,
  Flame,
  MessageCircle,
  Edit3,
  X,
  Clock,
  Loader2,
  AlertCircle,
  RotateCw
} from 'lucide-react';
import { api } from '../../services/api';
import { Review, CommunityPost, Course } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

const getErrorStatus = (err: unknown): number | undefined =>
  (err as { response?: { status?: number } })?.response?.status;

export const CommunityReviews: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [discussionsError, setDiscussionsError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [ratingFilter, setRatingFilter] = useState<number | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'reviews' | 'discussions'>('reviews');
  const [upvotedIds, setUpvotedIds] = useState<number[]>([]);

  // Write Review Modal State
  const [writeModalOpen, setWriteModalOpen] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState<number | ''>('');
  const [formRating, setFormRating] = useState<number>(5);
  const [formTitle, setFormTitle] = useState('');
  const [formComment, setFormComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submissionSuccess, setSubmissionSuccess] = useState<string | null>(null);

  const closeWriteModal = useCallback(() => {
    setWriteModalOpen(false);
    setFormError(null);
  }, []);

  const writeModalRef = useFocusTrap<HTMLDivElement>(writeModalOpen);
  useEscapeKey(writeModalOpen, closeWriteModal);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      setDiscussionsError(null);
      const [reviewsResult, postsResult, coursesResult] = await Promise.allSettled([
        api.getReviews(),
        api.getCommunityPosts({ throwOnError: true }),
        api.getCoursesPaginated({ page: 1, page_size: 200, approval_status: 'approved' }),
      ]);

      if (reviewsResult.status === 'fulfilled') {
        setReviews(reviewsResult.value);
      }

      if (postsResult.status === 'fulfilled') {
        setCommunityPosts(postsResult.value);
      } else {
        const status = getErrorStatus(postsResult.reason);
        if (status !== 401 && status !== 403) {
          setDiscussionsError('Unable to load community discussions right now.');
        }
      }

      if (coursesResult.status === 'fulfilled') {
        setCourses((coursesResult.value?.results || []).filter((c) => c && c.approval_status === 'approved'));
      } else {
        const status = getErrorStatus(coursesResult.reason);
        if (status !== 401 && status !== 403) {
          setLoadError('Some review data could not be loaded. Please try again.');
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    fetchData();
  }, [fetchData]);

  const handleUpvoteReview = (id: number) => {
    setUpvotedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!selectedCourseId) {
      setFormError('Please select a course to review.');
      return;
    }
    if (!formComment.trim()) {
      setFormError('Please enter your review text.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await api.createReview({
        course: Number(selectedCourseId),
        rating: formRating,
        review_title: formTitle.trim(),
        review_text: formComment.trim(),
      });
      if (res) {
        setWriteModalOpen(false);
        setFormError(null);
        setSubmissionSuccess('Your review has been submitted to Admin for moderation! Once approved, it will be published live on the Landing Page.');
        setFormTitle('');
        setFormComment('');
        setReviews(prev => [res, ...prev]);
        setTimeout(() => setSubmissionSuccess(null), 8000);
      } else {
        setFormError('Failed to submit review. Please ensure you are logged in.');
      }
    } catch (err) {
      console.error(err);
      setFormError('Error submitting review. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categories = Array.from(
    new Set(reviews.map(r => r.course_category || 'Software Engineering').filter(Boolean))
  );

  const filteredReviews = reviews.filter(r => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = 
      (r.student_name || '').toLowerCase().includes(q) ||
      (r.course_title || '').toLowerCase().includes(q) ||
      (r.comment || '').toLowerCase().includes(q) ||
      (r.review_title || '').toLowerCase().includes(q);

    const matchesRating = ratingFilter === 'all' || r.rating === ratingFilter;
    const matchesCategory = categoryFilter === 'all' || r.course_category === categoryFilter;

    return matchesSearch && matchesRating && matchesCategory;
  });

  const averageRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) / reviews.length).toFixed(1)
    : '5.0';

  const fiveStarCount = reviews.filter(r => r.rating === 5).length;
  const fourStarCount = reviews.filter(r => r.rating === 4).length;
  const otherStarCount = Math.max(0, reviews.length - fiveStarCount - fourStarCount);
  const fiveStarPercent = reviews.length > 0 ? Math.round((fiveStarCount / reviews.length) * 100) : 0;
  const fourStarPercent = reviews.length > 0 ? Math.round((fourStarCount / reviews.length) * 100) : 0;
  const otherStarPercent = reviews.length > 0 ? Math.round((otherStarCount / reviews.length) * 100) : 0;

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 sm:space-y-10 font-sans min-w-0">
      
      {/* 1. Header Hero Card */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-emerald-950 via-slate-900 to-teal-950 text-white p-6 sm:p-10 lg:p-14 border border-emerald-900/60 shadow-xl">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-80 h-80 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:24px_24px] opacity-10 pointer-events-none" />
        
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Official Learner Testimonials & Community Feedback</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight text-white">
              Loved by Developers, Architects, & Tech Teams Worldwide.
            </h1>

            <p className="text-slate-300 text-xs sm:text-base leading-relaxed font-normal max-w-2xl">
              Real feedback from verified students and practicing engineers advancing their skills with Money Krishna Education’s enterprise curriculums.
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => { setFormError(null); setWriteModalOpen(true); }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl sm:rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-950/50 transition-all active:scale-95 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                <span>Write a Course Review</span>
              </button>

              <div className="inline-flex items-center justify-center sm:justify-start gap-2 text-emerald-300 text-xs font-bold bg-emerald-500/10 px-4 py-2.5 rounded-xl sm:rounded-2xl border border-emerald-400/20 backdrop-blur-sm">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>100% Accredited Student Submissions</span>
              </div>
            </div>
          </div>

          {/* Executive Rating Snapshot Card */}
          <div className="lg:col-span-4">
            <div className="rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/10 p-5 sm:p-6 space-y-4 shadow-inner">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Learner Rating Score
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/25 text-[10px] font-bold">
                  Verified
                </span>
              </div>

              <div className="flex items-end gap-3">
                <span className="text-4xl sm:text-5xl font-black tracking-tight text-white leading-none">
                  {averageRating}
                </span>
                <div className="space-y-1 pb-0.5">
                  <div className="flex text-amber-400 gap-0.5">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-300 font-medium">
                    Based on <strong className="text-white">{reviews.length}</strong> reviews
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/10 text-xs">
                <div className="rounded-xl bg-black/25 p-2.5 border border-white/5">
                  <span className="block text-[10px] text-slate-400 uppercase font-semibold">5-Star Share</span>
                  <span className="text-sm font-black text-emerald-400">{fiveStarPercent}%</span>
                </div>
                <div className="rounded-xl bg-black/25 p-2.5 border border-white/5">
                  <span className="block text-[10px] text-slate-400 uppercase font-semibold">Completion</span>
                  <span className="text-sm font-black text-white">98.4%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Data Load Error Banner */}
      {loadError && (
        <div
          role="alert"
          className="lms-slide-in flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 sm:p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold shadow-2xs"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span className="leading-relaxed">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={fetchData}
            className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors cursor-pointer shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Submission Success Banner */}
      {submissionSuccess && (
        <div
          role="status"
          className="lms-slide-in p-3.5 sm:p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            <span className="leading-relaxed">{submissionSuccess}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setSubmissionSuccess(null)}
            className="text-emerald-600 hover:text-emerald-800 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 2. Executive Review Telemetry & Rating Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        
        {/* Rating Breakdown */}
        <div className="bg-white p-5 sm:p-7 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-emerald-200/80 transition-all space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-sm">Rating Distribution</h3>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              {reviews.length} Ratings
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
                <span className="flex items-center gap-1">
                  <span>5 Stars</span>
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                </span>
                <span className="font-bold text-emerald-700">{fiveStarPercent}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
                  style={{ width: `${fiveStarPercent}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
                <span className="flex items-center gap-1">
                  <span>4 Stars</span>
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                </span>
                <span className="font-bold text-slate-700">{fourStarPercent}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-500"
                  style={{ width: `${fourStarPercent}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-1.5">
                <span className="flex items-center gap-1">
                  <span>3 Stars & Below</span>
                  <Star className="w-3.5 h-3.5 fill-slate-300 text-slate-300" />
                </span>
                <span>{otherStarPercent}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-slate-300 rounded-full transition-all duration-500" style={{ width: `${otherStarPercent}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Quality Guarantee Metric */}
        <div className="bg-white p-5 sm:p-7 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-emerald-200/80 transition-all flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-100/70 border border-emerald-200/70 text-emerald-700 flex items-center justify-center font-bold shadow-2xs">
              <Award className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-slate-900 text-sm">Real-World Curriculum Quality</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Every course is structured around production-grade code, scalable database architectures, and verifiable certificates verified by employers.
            </p>
          </div>
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Course Completion Rate</span>
            <span className="text-base font-black text-emerald-700">98.4%</span>
          </div>
        </div>

        {/* Active Discussions Metric */}
        <div className="bg-white p-5 sm:p-7 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-emerald-200/80 transition-all flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-100/70 border border-emerald-200/70 text-emerald-700 flex items-center justify-center font-bold shadow-2xs">
              <Users className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-slate-900 text-sm">Active Engineering Community</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Collaborate directly with fellow scholars, ask architectural questions, review code patterns, and participate in peer discussions.
            </p>
          </div>
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Discussions & Q&A</span>
            <span className="text-base font-black text-emerald-700">4,200+ Topics</span>
          </div>
        </div>
      </section>

      {/* 3. Navigation Tabs (Reviews vs Community Topics) */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex items-center gap-2 bg-slate-100/90 p-1 rounded-xl w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 sm:px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'reviews'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" aria-hidden="true" />
            <span>Course Reviews ({reviews.length})</span>
          </button>

          {/* <button
            onClick={() => setActiveTab('discussions')}
            className={`flex-1 lg:flex-none flex items-center justify-center gap-2 px-4 sm:px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'discussions'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
            <span>Community Discussions ({communityPosts.length})</span>
          </button> */}
        </div>

        {activeTab === 'reviews' && (
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            {/* Search */}
            <div className="relative flex-1 sm:w-60">
              <label htmlFor="reviews-search" className="sr-only">
                Search reviews or courses
              </label>
              <input
                id="reviews-search"
                type="search"
                placeholder="Search reviews or courses..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" aria-hidden="true" />
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
              {/* Rating Filter */}
              <label htmlFor="reviews-rating-filter" className="sr-only">
                Filter reviews by rating
              </label>
              <select
                id="reviews-rating-filter"
                value={ratingFilter}
                onChange={(e) => setRatingFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 outline-none focus:bg-white focus:border-emerald-500 cursor-pointer"
              >
                <option value="all">All Ratings (★)</option>
                <option value="5">5 Stars Only</option>
                <option value="4">4 Stars Only</option>
              </select>

              {/* Category Filter */}
              {categories.length > 0 && (
                <>
                  <label htmlFor="reviews-category-filter" className="sr-only">
                    Filter reviews by topic
                  </label>
                  <select
                    id="reviews-category-filter"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-700 outline-none focus:bg-white focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="all">All Topics</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => { setFormError(null); setWriteModalOpen(true); }}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm shadow-emerald-600/20 flex items-center justify-center gap-1.5 cursor-pointer transition-all"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Write Review</span>
            </button>
          </div>
        )}
      </div>

      {/* 4. Tab 1: Course Reviews Grid */}
      {activeTab === 'reviews' && (
        <section className="space-y-6">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-64 bg-slate-100 rounded-2xl sm:rounded-3xl animate-pulse" />
              ))}
            </div>
          ) : filteredReviews.length === 0 ? (
            <div className="text-center py-12 sm:py-16 px-4 bg-white rounded-2xl sm:rounded-3xl border border-slate-200 space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-800">No matching reviews found</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Try adjusting your search query or removing the rating filter to view more testimonials.
              </p>
              <button
                onClick={() => { setSearchQuery(''); setRatingFilter('all'); setCategoryFilter('all'); }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-emerald-700 pt-2 transition-colors cursor-pointer"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {filteredReviews.map((rev) => {
                const isLiked = upvotedIds.includes(rev.id);
                const isPending = rev.is_approved === false;
                const reviewDate = rev.created_at
                  ? new Date(rev.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'Recent';

                return (
                  <div
                    key={rev.id}
                    className={`relative rounded-2xl sm:rounded-3xl border p-5 sm:p-7 transition-all duration-200 flex flex-col justify-between group space-y-5 min-w-0 ${
                      isPending 
                        ? 'bg-amber-50/40 border-amber-200/80 shadow-xs' 
                        : 'bg-white border-slate-200/90 shadow-2xs hover:shadow-lg hover:border-emerald-200/90 hover:-translate-y-0.5'
                    }`}
                  >
                    {/* Subtle Decorative Editorial Quote Watermark */}
                    <Quote className="w-7 h-7 text-emerald-600/10 absolute top-5 right-5 pointer-events-none hidden sm:block" />

                    {/* Top Row: Stars, Course Tag, and Verified/Pending Badge */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 sm:pr-8">
                        <div className="flex items-center gap-1 text-amber-400">
                          {[...Array(5)].map((_, i) => (
                            <Star 
                              key={i} 
                              className={`w-4 h-4 ${i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200 fill-slate-200'}`} 
                            />
                          ))}
                        </div>

                        {isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                            <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                            <span>Pending Review</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span>Verified Learner</span>
                          </span>
                        )}
                      </div>

                      {/* Course badge */}
                      {rev.course_title && (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50/60 border border-emerald-200/70 text-emerald-900 text-xs font-semibold max-w-full">
                          <BookOpen className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          <span className="truncate">{rev.course_title}</span>
                        </div>
                      )}

                      {/* Review Title & Body */}
                      <div className="space-y-2 pt-1">
                        {rev.review_title && (
                          <h4 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                            “{rev.review_title}”
                          </h4>
                        )}
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                          {rev.comment}
                        </p>
                      </div>
                    </div>

                    {/* Bottom Row: Student Profile & Helpful Button */}
                    <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {rev.student_avatar ? (
                          <img
                            src={rev.student_avatar}
                            alt={rev.student_name}
                            className="w-10 h-10 rounded-2xl object-cover ring-2 ring-emerald-100 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-bold text-xs flex items-center justify-center shadow-xs shrink-0">
                            {(rev.student_name?.[0] || 'S').toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {rev.student_name}
                          </p>
                          <p className="text-[11px] text-slate-400 font-medium">
                            Reviewed on {reviewDate}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        aria-pressed={isLiked}
                        onClick={() => handleUpvoteReview(rev.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer shrink-0 ${
                          isLiked
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 shadow-2xs'
                            : 'bg-white text-slate-500 border-slate-200 hover:bg-emerald-50/50 hover:text-emerald-700 hover:border-emerald-200'
                        }`}
                        title="Mark review as helpful"
                      >
                        <ThumbsUp className={`w-3.5 h-3.5 ${isLiked ? 'text-emerald-600 fill-emerald-600' : 'text-slate-400'}`} aria-hidden="true" />
                        <span>{isLiked ? 'Helpful (1)' : 'Helpful'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 5. Tab 2: Community Discussions */}
      {activeTab === 'discussions' && (
        <section className="space-y-6">
          <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 text-white p-6 sm:p-8 rounded-2xl sm:rounded-3xl border border-emerald-800/80 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold">Student Community Forum</h3>
              <p className="text-xs text-slate-300">
                Engage in live technical conversations, debug architectural challenges, and share production insights.
              </p>
            </div>
            <Link
              to="/student/community"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-slate-900 text-xs font-bold transition-all shadow-xs shrink-0"
            >
              <span>Go to Community Hub</span>
              <ArrowRight className="w-3.5 h-3.5 text-emerald-700" />
            </Link>
          </div>

          {discussionsError && (
            <div
              role="alert"
              className="lms-slide-in flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-xs text-rose-800 shadow-2xs"
            >
              <div className="flex items-start sm:items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span className="font-semibold">{discussionsError}</span>
              </div>
              <button
                type="button"
                onClick={fetchData}
                className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors cursor-pointer shrink-0"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {communityPosts.length === 0 ? (
              <div className="md:col-span-2 text-center py-12 bg-white rounded-2xl sm:rounded-3xl border border-slate-200 text-slate-500 text-xs font-medium">
                No public community posts recorded yet. Join a course to start a conversation!
              </div>
            ) : (
              communityPosts.map((post) => (
                <div
                  key={post.id}
                  className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md hover:border-emerald-200 transition-all space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200/80 text-[11px]">
                        <Flame className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span>{post.category}</span>
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        {post.created_at ? new Date(post.created_at).toLocaleDateString() : 'Active'}
                      </span>
                    </div>

                    <h4 className="text-sm sm:text-base font-bold text-slate-900 line-clamp-1 hover:text-emerald-700 transition-colors">
                      {post.title}
                    </h4>

                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {post.content}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-[10px]">
                        {(post.author_name?.[0] || 'M').toUpperCase()}
                      </div>
                      <span className="font-semibold text-slate-800 text-xs">{post.author_name}</span>
                    </div>

                    <div className="flex items-center gap-3 text-slate-400 font-semibold text-[11px]">
                      <span className="flex items-center gap-1 text-emerald-700">
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>{post.upvotes} upvotes</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{post.replies_count} replies</span>
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* 6. Call to Action Banner */}
      <section className="relative overflow-hidden bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 rounded-2xl sm:rounded-3xl p-6 sm:p-12 text-white border border-emerald-900/60 text-center space-y-5 shadow-lg">
        <div className="absolute -top-16 right-1/4 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-4">
          <h2 className="text-xl sm:text-3xl font-black tracking-tight">
            Ready to join over 1,200+ certified engineers?
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto leading-relaxed">
            Enroll in our hands-on curriculums today, build enterprise projects from ground zero, and earn verifiable credentials.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4">
            <Link
              to="/courses"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-xs shadow-lg shadow-emerald-950/40 transition-all active:scale-95"
            >
              <span>Explore All Courses</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => { setFormError(null); setWriteModalOpen(true); }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs border border-white/20 backdrop-blur-md transition-all cursor-pointer"
            >
              <Edit3 className="w-4 h-4 text-emerald-300" aria-hidden="true" />
              <span>Write a Course Review</span>
            </button>
          </div>
        </div>
      </section>

      {/* 7. Write Review Modal Dialog */}
      {writeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 lms-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeWriteModal();
          }}
        >
          <div
            ref={writeModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="write-review-modal-title"
            className="bg-white rounded-2xl sm:rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200/80 ring-1 ring-black/5 overflow-hidden flex flex-col max-h-[92vh] lms-scale-in"
          >
            {/* Executive Modal Header */}
            <div className="relative bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 text-white p-5 sm:p-7 overflow-hidden shrink-0">
              <div className="absolute -top-12 -right-12 w-48 h-48 bg-emerald-500/20 rounded-full blur-2xl pointer-events-none" />
              <div className="absolute -bottom-12 left-8 w-40 h-40 bg-teal-500/15 rounded-full blur-2xl pointer-events-none" />

              <button
                type="button"
                onClick={closeWriteModal}
                aria-label="Close modal"
                className="absolute top-4 right-4 sm:top-5 sm:right-5 z-20 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white border border-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="relative z-10 pr-10 space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold">
                  <Sparkles className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>Student Feedback Submission</span>
                </div>
                <h3 id="write-review-modal-title" className="text-lg sm:text-xl font-black tracking-tight text-white">
                  Share Your Course Review
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Your feedback will be reviewed by our Admin team before publishing to the Landing Page.
                </p>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-7 overflow-y-auto">
              {!isAuthenticated ? (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-slate-200/90 bg-slate-50/80 p-5 sm:p-6 text-center space-y-3.5">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/25 ring-4 ring-emerald-50">
                      <ShieldCheck className="w-6 h-6 sm:w-7 sm:h-7" />
                    </div>

                    <div className="space-y-1.5">
                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                        Verified Student Account Required
                      </h4>
                      <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                        Sign in to your student account to verify your enrollment and publish authentic course feedback.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 shadow-2xs">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        Verified Badge
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 shadow-2xs">
                        <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        Admin Featured
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Link
                      to="/login"
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/25 transition-all active:scale-[0.99]"
                    >
                      <span>Sign In to Continue</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>

                    <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-1">
                      <span>Don't have a student account?</span>
                      <Link to="/register" className="font-bold text-emerald-700 hover:text-emerald-800 hover:underline">
                        Create Free Account
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-4 text-xs">
                  {formError && (
                    <div
                      role="alert"
                      className="lms-slide-in flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold"
                    >
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Course select */}
                  <div className="space-y-1.5">
                    <label htmlFor="review-course-select" className="font-bold text-slate-700 block">Select Course *</label>
                    <select
                      id="review-course-select"
                      value={selectedCourseId}
                      onChange={(e) => { setSelectedCourseId(e.target.value ? Number(e.target.value) : ''); setFormError(null); }}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all cursor-pointer"
                    >
                      <option value="">Select a Curriculum Course...</option>
                      {courses.map(c => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                  </div>

                  {/* Rating */}
                  <div className="space-y-1.5">
                    <span className="font-bold text-slate-700 block">Your Rating *</span>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1" role="radiogroup" aria-label="Course rating">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            role="radio"
                            aria-checked={star === formRating}
                            aria-label={`Rate ${star} out of 5 stars`}
                            onClick={() => setFormRating(star)}
                            className="p-1 hover:scale-110 transition-transform cursor-pointer"
                          >
                            <Star
                              className={`w-6 h-6 transition-colors ${star <= formRating ? 'fill-amber-400 text-amber-400' : 'text-slate-200 fill-slate-200'}`}
                              aria-hidden="true"
                            />
                          </button>
                        ))}
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-bold text-slate-700 text-[11px] shadow-2xs">
                        {formRating} / 5 Stars
                      </span>
                    </div>
                  </div>

                  {/* Review Title */}
                  <div className="space-y-1.5">
                    <label htmlFor="review-headline-input" className="font-bold text-slate-700 block">Review Headline</label>
                    <input
                      id="review-headline-input"
                      type="text"
                      placeholder="e.g. Exceptional architecture and delivery!"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all"
                    />
                  </div>

                  {/* Review Text */}
                  <div className="space-y-1.5">
                    <label htmlFor="review-comment-input" className="font-bold text-slate-700 block">Detailed Feedback *</label>
                    <textarea
                      id="review-comment-input"
                      rows={4}
                      placeholder="Describe your learning experience, hands-on projects, instructor guidance, and how this course helped your career..."
                      value={formComment}
                      onChange={(e) => { setFormComment(e.target.value); setFormError(null); }}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all resize-none"
                    />
                  </div>

                  {/* Info Note */}
                  <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-[11px] text-amber-800 flex items-start gap-2.5 leading-relaxed">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Admin Moderation:</strong> Your submission will be received in the Admin console. Upon approval, it will immediately appear on the public Landing Page.
                    </span>
                  </div>

                  {/* Submit buttons */}
                  <div className="pt-2 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={closeWriteModal}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 text-center cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold shadow-md shadow-emerald-600/20 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Submit for Admin Approval</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
