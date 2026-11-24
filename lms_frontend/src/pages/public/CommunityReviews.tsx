import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Star, 
  Search, 
  CheckCircle2, 
  MessageSquare, 
  ThumbsUp, 
  Filter, 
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
  Loader2
} from 'lucide-react';
import { api } from '../../services/api';
import { Review, CommunityPost, Course } from '../../types';
import { useAuth } from '../../context/AuthContext';

export const CommunityReviews: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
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
  const [submissionSuccess, setSubmissionSuccess] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    const fetchData = async () => {
      try {
        setLoading(true);
        const [rList, pList, cList] = await Promise.all([
          api.getReviews().catch(() => []),
          api.getCommunityPosts().catch(() => []),
          api.getCourses({ approval_status: 'approved' }).catch(() => []),
        ]);
        setReviews(rList);
        setCommunityPosts(pList);
        setCourses((cList || []).filter((c: any) => c && c.approval_status === 'approved'));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleUpvoteReview = (id: number) => {
    setUpvotedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId) {
      alert('Please select a course to review.');
      return;
    }
    if (!formComment.trim()) {
      alert('Please enter your review text.');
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
        setSubmissionSuccess('Your review has been submitted to Admin for moderation! Once approved, it will be published live on the Landing Page.');
        setFormTitle('');
        setFormComment('');
        setReviews(prev => [res, ...prev]);
        setTimeout(() => setSubmissionSuccess(null), 8000);
      } else {
        alert('Failed to submit review. Please ensure you are logged in.');
      }
    } catch (err) {
      console.error(err);
      alert('Error submitting review.');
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
  const fiveStarPercent = reviews.length > 0 ? Math.round((fiveStarCount / reviews.length) * 100) : 0;
  const fourStarPercent = reviews.length > 0 ? Math.round((fourStarCount / reviews.length) * 100) : 0;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 font-sans">
      
      {/* 1. Header Hero Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-8 sm:p-12 lg:p-16 border border-slate-800 shadow-xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-semibold backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Official Learner Testimonials & Community Feedback</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
            Loved by Developers, Architects, & Tech Teams Worldwide.
          </h1>

          <p className="text-slate-300 text-sm sm:text-base leading-relaxed font-normal">
            Real feedback from verified students and practicing engineers advancing their skills with Money Krishna Education’s enterprise curriculums.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <div className="flex items-center gap-2.5 bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/10">
              <div className="flex text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                ))}
              </div>
              <span className="font-black text-white text-base">{averageRating}</span>
              <span className="text-xs text-slate-300 font-medium">({reviews.length} Verified Reviews)</span>
            </div>

            <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold bg-emerald-500/15 px-3.5 py-2 rounded-2xl border border-emerald-400/20">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>100% Accredited Student Submissions</span>
            </div>

            <button
              onClick={() => setWriteModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer ml-auto"
            >
              <Edit3 className="w-4 h-4" />
              <span>Write a Course Review</span>
            </button>
          </div>
        </div>
      </section>

      {/* Submission Success Banner */}
      {submissionSuccess && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{submissionSuccess}</span>
          </div>
          <button onClick={() => setSubmissionSuccess(null)} className="text-amber-600 hover:text-amber-800 ml-3">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Executive Review Telemetry & Rating Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Rating Breakdown */}
        <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-sm">Rating Distribution</h3>
            <span className="text-xs font-semibold text-slate-500">{reviews.length} Ratings</span>
          </div>

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                <span className="flex items-center gap-1">
                  <span>5 Stars</span>
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                </span>
                <span>{fiveStarPercent}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-500"
                  style={{ width: `${fiveStarPercent}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                <span className="flex items-center gap-1">
                  <span>4 Stars</span>
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                </span>
                <span>{fourStarPercent}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-amber-300 to-amber-400 rounded-full transition-all duration-500"
                  style={{ width: `${fourStarPercent}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400 mb-1">
                <span className="flex items-center gap-1">
                  <span>3 Stars & Below</span>
                  <Star className="w-3.5 h-3.5 fill-slate-300 text-slate-300" />
                </span>
                <span>0%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-slate-300 rounded-full" style={{ width: '0%' }} />
              </div>
            </div>
          </div>
        </div>

        {/* Quality Guarantee Metric */}
        <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              <Award className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-slate-900 text-sm">Real-World Curriculum Quality</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Every course is structured around production-grade code, scalable database architectures, and verifiable certificates verified by employers.
            </p>
          </div>
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Course Completion Rate</span>
            <span className="text-base font-black text-indigo-600">98.4%</span>
          </div>
        </div>

        {/* Active Discussions Metric */}
        <div className="bg-white p-6 sm:p-7 rounded-3xl border border-slate-200/90 shadow-2xs flex flex-col justify-between">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-slate-900 text-sm">Active Engineering Community</h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              Collaborate directly with fellow scholars, ask architectural questions, review code patterns, and participate in peer discussions.
            </p>
          </div>
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Discussions & Q&A</span>
            <span className="text-base font-black text-emerald-600">4,200+ Topics</span>
          </div>
        </div>
      </section>

      {/* 3. Navigation Tabs (Reviews vs Community Topics) */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl w-full sm:w-auto">
          <button
            onClick={() => setActiveTab('reviews')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'reviews'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span>Course Reviews ({reviews.length})</span>
          </button>

          {/* <button
            onClick={() => setActiveTab('discussions')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'discussions'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-indigo-600" />
            <span>Community Discussions ({communityPosts.length})</span>
          </button> */}
        </div>

        {activeTab === 'reviews' && (
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            {/* Search */}
            <div className="relative flex-1 sm:w-64">
              <input
                type="text"
                placeholder="Search reviews..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 shadow-2xs"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            </div>

            {/* Rating Filter */}
            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl text-slate-700 outline-none shadow-2xs cursor-pointer"
            >
              <option value="all">All Ratings (⭐)</option>
              <option value="5">5 Stars Only</option>
              <option value="4">4 Stars Only</option>
            </select>

            {/* Category Filter */}
            {categories.length > 0 && (
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl text-slate-700 outline-none shadow-2xs cursor-pointer"
              >
                <option value="all">All Topics</option>
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}

            <button
              onClick={() => setWriteModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Write Review</span>
            </button>
          </div>
        )}
      </div>

      {/* 4. Tab 1: Course Reviews Grid */}
      {activeTab === 'reviews' && (
        <section className="space-y-6">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-64 bg-slate-100 rounded-3xl animate-pulse" />
              ))}
            </div>
          ) : filteredReviews.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-3xl border border-slate-200 space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h4 className="text-base font-bold text-slate-800">No matching reviews found</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Try adjusting your search query or removing the rating filter to view more testimonials.
              </p>
              <button
                onClick={() => { setSearchQuery(''); setRatingFilter('all'); setCategoryFilter('all'); }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 pt-2 cursor-pointer"
              >
                Clear all filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredReviews.map((rev) => {
                const isLiked = upvotedIds.includes(rev.id);
                const isPending = rev.is_approved === false;
                const reviewDate = rev.created_at
                  ? new Date(rev.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'Recent';

                return (
                  <div
                    key={rev.id}
                    className={`relative rounded-3xl border p-6 sm:p-7 transition-all flex flex-col justify-between group space-y-5 ${
                      isPending 
                        ? 'bg-amber-50/40 border-amber-200/80 shadow-xs' 
                        : 'bg-white border-slate-200/90 shadow-2xs hover:shadow-md'
                    }`}
                  >
                    {/* Top Row: Stars, Course Tag, and Verified/Pending Badge */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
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
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>Pending Admin Approval</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Verified Scholar</span>
                          </span>
                        )}
                      </div>

                      {/* Course badge */}
                      {rev.course_title && (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 text-xs font-semibold max-w-full truncate">
                          <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="truncate">{rev.course_title}</span>
                        </div>
                      )}

                      {/* Review Title & Body */}
                      <div className="space-y-2 pt-1">
                        {rev.review_title && (
                          <h4 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                            "{rev.review_title}"
                          </h4>
                        )}
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                          {rev.comment}
                        </p>
                      </div>
                    </div>

                    {/* Bottom Row: Student Profile & Helpful Button */}
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {rev.student_avatar ? (
                          <img
                            src={rev.student_avatar}
                            alt={rev.student_name}
                            className="w-10 h-10 rounded-2xl object-cover ring-2 ring-slate-100 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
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
                        onClick={() => handleUpvoteReview(rev.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          isLiked
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                        }`}
                        title="Mark review as helpful"
                      >
                        <ThumbsUp className={`w-3.5 h-3.5 ${isLiked ? 'text-indigo-600 fill-indigo-600' : 'text-slate-400'}`} />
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
          <div className="bg-gradient-to-r from-indigo-900 to-slate-900 text-white p-6 sm:p-8 rounded-3xl border border-indigo-800 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold">Student Community Forum</h3>
              <p className="text-xs text-slate-300">
                Engage in live technical conversations, debug architectural challenges, and share production insights.
              </p>
            </div>
            <Link
              to="/student/community"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold transition-all shadow-xs shrink-0 self-start sm:self-auto"
            >
              <span>Go to Community Hub</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {communityPosts.length === 0 ? (
              <div className="col-span-2 text-center py-12 bg-white rounded-3xl border border-slate-200 text-slate-500 text-xs font-medium">
                No public community posts recorded yet. Join a course to start a conversation!
              </div>
            ) : (
              communityPosts.map((post) => (
                <div
                  key={post.id}
                  className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold border border-indigo-100 text-[11px]">
                        <Flame className="w-3 h-3 text-indigo-600" />
                        <span>{post.category}</span>
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        {post.created_at ? new Date(post.created_at).toLocaleDateString() : 'Active'}
                      </span>
                    </div>

                    <h4 className="text-sm sm:text-base font-bold text-slate-900 line-clamp-1 hover:text-indigo-600 transition-colors">
                      {post.title}
                    </h4>

                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {post.content}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-[10px]">
                        {(post.author_name?.[0] || 'M').toUpperCase()}
                      </div>
                      <span className="font-semibold text-slate-800 text-xs">{post.author_name}</span>
                    </div>

                    <div className="flex items-center gap-3 text-slate-400 font-semibold text-[11px]">
                      <span className="flex items-center gap-1 text-indigo-600">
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
      <section className="bg-gradient-to-r from-emerald-950 via-slate-900 to-indigo-950 rounded-3xl p-8 sm:p-12 text-white border border-slate-800 text-center space-y-5">
        <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
          Ready to join over 1,200+ certified engineers?
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto leading-relaxed">
          Enroll in our hands-on curriculums today, build enterprise projects from ground zero, and earn verifiable credentials.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/courses"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/50 transition-all hover:scale-105 active:scale-95"
          >
            <span>Explore All Courses</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <button
            onClick={() => setWriteModalOpen(true)}
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs border border-white/20 backdrop-blur-md transition-all cursor-pointer"
          >
            <Edit3 className="w-4 h-4" />
            <span>Write a Course Review</span>
          </button>
        </div>
      </section>

      {/* 7. Write Review Modal Dialog */}
      {writeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-slate-100 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setWriteModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                <Star className="w-3 h-3 text-indigo-600" />
                <span>Student Feedback Submission</span>
              </div>
              <h3 className="text-xl font-black text-slate-900">Share Your Course Review</h3>
              <p className="text-xs text-slate-500">
                Your feedback will be sent to the Admin team for review before publishing to the Landing Page.
              </p>
            </div>

            {!isAuthenticated ? (
              <div className="text-center py-6 space-y-4">
                <p className="text-xs text-slate-600 font-medium">
                  Please sign in to your student account to submit verified feedback.
                </p>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md"
                >
                  <span>Sign In to Continue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4 text-xs">
                {/* Course select */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Select Course *</label>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => setSelectedCourseId(e.target.value ? Number(e.target.value) : '')}
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="">Select a Curriculum Course...</option>
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>

                {/* Rating */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Your Rating *</label>
                  <div className="flex items-center gap-1.5 pt-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setFormRating(star)}
                        className="p-1 hover:scale-110 transition-transform cursor-pointer"
                      >
                        <Star
                          className={`w-6 h-6 ${star <= formRating ? 'fill-amber-400 text-amber-400' : 'text-slate-200 fill-slate-200'}`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 font-bold text-slate-700 text-xs">
                      {formRating} out of 5 Stars
                    </span>
                  </div>
                </div>

                {/* Review Title */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Review Headline</label>
                  <input
                    type="text"
                    placeholder="e.g. Exceptional architecture and delivery!"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Review Text */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Detailed Feedback *</label>
                  <textarea
                    rows={4}
                    placeholder="Describe your learning experience, hands-on projects, instructor guidance, and how this course helped your career..."
                    value={formComment}
                    onChange={(e) => setFormComment(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 outline-none focus:border-indigo-500 resize-none"
                  />
                </div>

                {/* Info Note */}
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 flex items-start gap-2">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Admin Moderation:</strong> Your submission will be received in the Admin console. Upon approval, it will immediately appear on the public Landing Page.
                  </span>
                </div>

                {/* Submit buttons */}
                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setWriteModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-200 disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                  >
                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Submit for Admin Approval</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
