import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Star, 
  Clock, 
  Users, 
  Award, 
  CheckCircle2, 
  Play, 
  FileText, 
  ShieldCheck, 
  ArrowRight, 
  Share2, 
  BookOpen, 
  Calendar, 
  Lock, 
  X,
  Check,
  Sparkles,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Globe,
  Smartphone,
  Zap,
  ThumbsUp,
  Layers,
  Video,
  Edit3,
  Loader2
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, Enrollment, Review } from '../../types';
import { CurriculumAccordion } from '../../components/course/CurriculumAccordion';
import { useAuth } from '../../context/AuthContext';

export const CourseDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [formRating, setFormRating] = useState(5);
  const [formTitle, setFormTitle] = useState('');
  const [formComment, setFormComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState<string | null>(null);

  const isLoggedIn = Boolean(user || localStorage.getItem('zenler_access_token'));

  const handleCourseReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course?.id) return;
    if (!formComment.trim()) {
      alert('Please write your review comment.');
      return;
    }
    setIsSubmittingReview(true);
    try {
      const res = await api.createReview({
        course: course.id,
        rating: formRating,
        review_title: formTitle.trim(),
        review_text: formComment.trim(),
      });
      if (res) {
        setReviewModalOpen(false);
        setFormTitle('');
        setFormComment('');
        setReviewSuccessMsg('Your review has been submitted to Admin for moderation! Once approved, it will be published live on the course and Landing Page.');
        setReviews(prev => [res, ...prev]);
        setTimeout(() => setReviewSuccessMsg(null), 8000);
      } else {
        alert('Failed to submit review. Please ensure you are logged in.');
      }
    } catch {
      alert('Error submitting review.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      try {
        const found = await api.getCourseById(id);
        setCourse(found);

        if (isLoggedIn) {
          const enrollments = await api.getEnrollments();
          const myEnr = enrollments.find(e => e.course_id === Number(id) || e.course?.id === Number(id) || e.course?.slug === id);
          if (myEnr) {
            setEnrollment(myEnr);
          }
        }

        if (found) {
          try {
            const allRevs = await api.getReviews();
            const courseIdNum = Number(found.id);
            const courseRevs = allRevs.filter((r: any) => {
              const rCourseId = Number(r.course?.id ?? r.course_id ?? r.course);
              return rCourseId === courseIdNum;
            });
            setReviews(courseRevs);
          } catch {
            setReviews([]);
          }
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, isLoggedIn]);

  const handleEnroll = async () => {
    if (!course) return;

    // If user is not logged in, prompt to Login or Register!
    if (!isLoggedIn) {
      setShowAuthModal(true);
      return;
    }

    setEnrolling(true);
    try {
      const newEnr = await api.enroll(course.id);
      setEnrollment(newEnr);
      const firstLessonId = course.sections?.[0]?.lessons?.[0]?.id || 1;
      navigate(`/learn/${course.id}/lesson/${firstLessonId}`);
    } catch (err) {
      console.error('Enrollment error:', err);
      alert('Enrollment failed. Please try again.');
    } finally {
      setEnrolling(false);
    }
  };

  // If redirected back from Login/Register with autoEnroll query parameter
  useEffect(() => {
    if (searchParams.get('autoEnroll') === 'true' && isLoggedIn && course && !enrollment && !enrolling) {
      handleEnroll();
    }
  }, [isLoggedIn, course, enrollment, searchParams]);

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  // Calculations for lessons, runtime, and price
  const totalLessonsCount = useMemo(() => {
    if (!course?.sections) return 0;
    return course.sections.reduce((sum, s) => sum + (s.lessons?.length || 0), 0);
  }, [course]);

  const totalDurationInfo = useMemo(() => {
    let totalSecs = 0;
    course?.sections?.forEach(s => {
      s.lessons?.forEach(l => {
        totalSecs += l.duration_seconds || 0;
      });
    });

    if (totalSecs > 0) {
      const hours = Math.floor(totalSecs / 3600);
      const mins = Math.floor((totalSecs % 3600) / 60);
      if (hours > 0) return `${hours} hr${hours !== 1 ? 's' : ''} ${mins > 0 ? `${mins} min` : ''}`.trim();
      return `${mins} mins`;
    }

    if (course?.duration_minutes && course.duration_minutes > 0) {
      const hours = Math.floor(course.duration_minutes / 60);
      const mins = course.duration_minutes % 60;
      if (hours > 0) return `${hours} hr${hours !== 1 ? 's' : ''} ${mins > 0 ? `${mins} min` : ''}`.trim();
      return `${mins} mins`;
    }

    return `${totalLessonsCount} lectures`;
  }, [course, totalLessonsCount]);

  const firstLessonId = course?.sections?.[0]?.lessons?.[0]?.id || 1;

  // Real learning points from backend
  const learningPoints = useMemo(() => {
    if (course?.what_you_will_learn && Array.isArray(course.what_you_will_learn) && course.what_you_will_learn.length > 0) {
      return course.what_you_will_learn;
    }
    return [];
  }, [course]);
  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 animate-pulse space-y-8 font-sans">
        <div className="h-8 bg-slate-200 rounded-xl w-1/3" />
        <div className="h-64 bg-slate-200 rounded-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-48 bg-slate-100 rounded-2xl" />
            <div className="h-64 bg-slate-100 rounded-2xl" />
          </div>
          <div className="h-96 bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4 font-sans">
        <div className="w-16 h-16 rounded-3xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto border border-indigo-100">
          <BookOpen className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Course Not Found</h2>
        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
          The curriculum you requested could not be located or may have been unpublished.
        </p>
        <div className="pt-2">
          <Link to="/courses" className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-600/20">
            <span>Explore Course Catalog</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const isStaffOrAdmin = Boolean(user && (user.role === 'admin' || user.role === 'staff' || user.is_staff || user.is_superuser));
  const isInstructorOwner = Boolean(user && course && (user.id === course.instructor_id));
  const isApproved = course.approval_status === 'approved';

  if (!isApproved && !isStaffOrAdmin && !isInstructorOwner) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4 font-sans">
        <div className="w-16 h-16 rounded-3xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
          <Clock className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Course Pending Approval</h2>
        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
          This course is currently awaiting administrator review and approval. It will be publicly accessible once approved by an administrator.
        </p>
        <div className="pt-2">
          <Link to="/courses" className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-600/20">
            <span>Explore Approved Courses</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-24 font-sans bg-slate-50/50">
      
      {/* 1. Modern Dark Hero Canvas with Ambient Radial Glows */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white py-12 lg:py-16 border-b border-slate-800 shadow-xl">
        {/* Ambient lighting glows */}
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 -right-32 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          
          {!isApproved && (
            <div className="bg-amber-500/20 border border-amber-500/40 text-amber-300 px-4 py-3 rounded-2xl text-xs font-semibold flex items-center gap-2 mb-6 backdrop-blur-md">
              <Clock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Administrator Preview:</strong> This course is currently <strong>{course.approval_status.toUpperCase()}</strong>. It is not visible to students or the public until an administrator approves it.
              </span>
            </div>
          )}

          {/* Breadcrumb Trail */}
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-6 flex-wrap">
            <Link to="/" className="hover:text-white transition-colors">Home</Link>
            <span>/</span>
            <Link to="/courses" className="hover:text-white transition-colors">Courses</Link>
            {course.category?.name && course.category.is_active !== false && (
              <>
                <span>/</span>
                <span className="text-indigo-400 font-semibold">{course.category.name}</span>
              </>
            )}
            <span>/</span>
            <span className="text-slate-300 font-medium truncate max-w-xs">{course.title}</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            
            {/* Left Column: Course Primary Information (7 Cols) */}
            <div className="lg:col-span-7 space-y-5">
              
              {/* Badges Pill Row */}
              <div className="flex flex-wrap items-center gap-2.5">
                {course.category?.name && course.category.is_active !== false && (
                  <span className="px-3.5 py-1 text-xs font-bold rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 backdrop-blur-md">
                    {course.category.name}
                  </span>
                )}
                <span className="px-3 py-1 text-xs font-bold rounded-full bg-white/10 text-slate-200 uppercase tracking-wider border border-white/10">
                  {course.course_level || 'All Levels'}
                </span>
                {enrollment && (
                  <span className="px-3 py-1 text-xs font-bold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Enrolled in this Course</span>
                  </span>
                )}
              </div>

              {/* Title */}
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight text-white">
                {course.title}
              </h1>

              {/* Subtitle / Description */}
              {course.subtitle && (
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal max-w-2xl">
                  {course.subtitle}
                </p>
              )}

              {/* Course Meta Ribbon */}
              <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs text-slate-300 pt-3 border-t border-slate-800/80">
                <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                  <Star className="w-4 h-4 fill-amber-400" />
                  <span>{course.rating && course.rating > 0 ? Number(course.rating).toFixed(1) : 'New'}</span>
                  {course.reviews_count ? (
                    <span className="text-slate-400 font-normal">({course.reviews_count} rating{course.reviews_count !== 1 ? 's' : ''})</span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-slate-400" />
                  <span>{(course.students_count || 0).toLocaleString()} student{(course.students_count || 0) === 1 ? '' : 's'} enrolled</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span>{totalDurationInfo} on-demand video</span>
                </div>
                {course.language && (
                  <div className="flex items-center gap-1.5 text-slate-400">
                    <Globe className="w-4 h-4" />
                    <span>{course.language}</span>
                  </div>
                )}
              </div>

              {/* Lead Instructor Profile Strip */}
              {course.instructor_name && (
                <div className="flex items-center gap-3.5 pt-2">
                  {course.instructor_avatar ? (
                    <img
                      src={course.instructor_avatar}
                      alt={course.instructor_name}
                      className="w-11 h-11 rounded-2xl object-cover ring-2 ring-indigo-500/50 shadow-md"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-2xl bg-indigo-600/40 text-indigo-300 border border-indigo-400/30 flex items-center justify-center font-black text-sm">
                      {course.instructor_name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="text-[11px] text-slate-400 font-medium">Instructor</p>
                    <p className="text-xs font-bold text-white tracking-wide">{course.instructor_name}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Floating Sticky Purchase & Video Card (5 Cols) */}
            <div className="lg:col-span-5">
              <div className="bg-white text-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-200/90 shadow-2xl space-y-6 lg:sticky lg:top-24 relative overflow-hidden">
                
                {/* Media Preview Card with Play Overlay */}
                <div 
                  onClick={() => {
                    if (!isLoggedIn) {
                      setShowAuthModal(true);
                      return;
                    }
                    navigate(`/learn/${course.id}/lesson/${firstLessonId}`);
                  }}
                  className="relative aspect-video rounded-2xl overflow-hidden bg-slate-950 group cursor-pointer border border-slate-200/80 shadow-md flex items-center justify-center"
                  title={isLoggedIn ? 'Preview Course Videos' : 'Sign In to Watch Course Video'}
                >
                  {course.thumbnail ? (
                    <img
                      src={course.thumbnail}
                      alt={course.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-90 group-hover:opacity-100"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 flex flex-col items-center justify-center p-6 text-center">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 mb-2">
                        <BookOpen className="w-7 h-7" />
                      </div>
                      <span className="text-xs font-bold text-slate-200 line-clamp-2 max-w-[220px]">{course.title}</span>
                    </div>
                  )}

                  {/* Dark subtle overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent pointer-events-none" />

                  {/* Center Glassmorphic Play Icon */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-14 h-14 rounded-full bg-white/95 text-indigo-600 backdrop-blur-md flex items-center justify-center shadow-2xl group-hover:scale-115 group-hover:bg-white transition-all duration-300">
                      {isLoggedIn ? (
                        <Play className="w-6 h-6 fill-indigo-600 ml-0.5" />
                      ) : (
                        <Lock className="w-5 h-5 text-indigo-600" />
                      )}
                    </div>
                  </div>

                  {/* Floating Video Overlay Badges */}
                  <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between text-white text-[10px] font-bold px-1 pointer-events-none">
                    <span className="bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-md flex items-center gap-1">
                      {!isLoggedIn && <Lock className="w-3 h-3 text-amber-400" />}
                      <span>{isLoggedIn ? 'Interactive Classroom' : 'Preview Course'}</span>
                    </span>
                    <span className="bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-md">
                      {totalDurationInfo}
                    </span>
                  </div>
                </div>

                {/* Price Display */}
                <div className="space-y-1">
                  {course.discount_price && course.price > 0 && course.price > course.discount_price ? (
                    <div className="flex items-baseline gap-3">
                      <span className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                        ${course.discount_price}
                      </span>
                      <span className="text-base text-slate-400 line-through font-semibold">
                        ${course.price}
                      </span>
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                        Save {Math.round(((course.price - course.discount_price) / course.price) * 100)}%
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                        {course.discount_price ? `$${course.discount_price}` : (course.price > 0 ? `$${course.price}` : 'Free')}
                      </span>
                      {course.price === 0 && !course.discount_price && (
                        <span className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                          100% Free Access
                        </span>
                      )}
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400">One-time payment • Lifetime access to all modules</p>
                </div>

                {/* Primary Action Button */}
                <div className="space-y-2">
                  {enrollment ? (
                    <Link
                      to={`/learn/${course.id}/lesson/${firstLessonId}`}
                      className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-xl shadow-indigo-600/30 transition-all hover:-translate-y-0.5 active:scale-98 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" />
                      <span>Continue to Classroom Player</span>
                      <ArrowRight className="w-4 h-4 ml-1" />
                    </Link>
                  ) : (
                    <button
                      onClick={handleEnroll}
                      disabled={enrolling}
                      className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-xl shadow-indigo-600/30 transition-all hover:-translate-y-0.5 active:scale-98 disabled:opacity-50 cursor-pointer"
                    >
                      <Zap className="w-4 h-4 fill-white" />
                      <span>{enrolling ? 'Enrolling in Course...' : 'Enroll Now — Instant Access'}</span>
                    </button>
                  )}

                  {/* Share button */}
                  <button
                    onClick={handleShare}
                    className="w-full py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    {copiedShare ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700 font-bold">Link Copied to Clipboard!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>Share Course with Friends</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Course Inclusions Checklist */}
                <div className="space-y-3 pt-5 border-t border-slate-100 text-xs text-slate-700">
                  <p className="font-bold text-slate-900 text-xs uppercase tracking-wider">This Course Includes:</p>
                  
                  <div className="flex items-center gap-3">
                    <Video className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span><strong>{totalDurationInfo}</strong> on-demand HD video</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Downloadable blueprints and curriculum assets</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <Smartphone className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Accessible on mobile, desktop, and tablet</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <Award className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Accredited certificate of completion</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Full lifetime classroom access</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main Content Layout (What You'll Learn, Curriculum, Instructor, Reviews) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          
          {/* Left Column (8 Cols): Rich Learning Modules & Overview */}
          <div className="lg:col-span-8 space-y-12">
            
            {/* What You Will Learn Card (Rendered only if data exists) */}
            {learningPoints.length > 0 && (
              <div className="bg-gradient-to-br from-indigo-50/50 via-white to-emerald-50/30 p-6 sm:p-8 rounded-3xl border border-indigo-100/90 shadow-2xs space-y-5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-indigo-600" />
                  <h3 className="text-xl font-black text-slate-900 tracking-tight">What You Will Learn</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {learningPoints.map((point, idx) => (
                    <div key={idx} className="flex items-start gap-3 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                      <div className="w-5 h-5 rounded-full bg-emerald-100/80 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </div>
                      <span>{point}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Syllabus</span>
                <p className="text-base sm:text-lg font-black text-slate-900 mt-1">
                  {course.sections?.length || 0} Modules
                </p>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Lectures</span>
                <p className="text-base sm:text-lg font-black text-slate-900 mt-1">
                  {totalLessonsCount} Lectures
                </p>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Video Time</span>
                <p className="text-base sm:text-lg font-black text-slate-900 mt-1">
                  {totalDurationInfo}
                </p>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Skill Level</span>
                <p className="text-base sm:text-lg font-black text-slate-900 mt-1 capitalize">
                  {course.course_level || 'All Levels'}
                </p>
              </div>
            </div>

            {/* Curriculum Breakdown */}
            <div className="space-y-5" id="curriculum">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    Course Curriculum
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {course.sections?.length || 0} sections • {totalLessonsCount} interactive lectures • {totalDurationInfo} total length
                  </p>
                </div>

                <span className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-xl self-start sm:self-auto">
                  Click any lecture to preview
                </span>
              </div>

              {course.sections && course.sections.length > 0 ? (
                <CurriculumAccordion
                  sections={course.sections}
                  isEnrolled={Boolean(enrollment)}
                  onSelectLesson={(lesson) => {
                    if (!isLoggedIn) {
                      setShowAuthModal(true);
                      return;
                    }
                    navigate(`/learn/${course.id}/lesson/${lesson.id}`);
                  }}
                />
              ) : (
                <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center text-slate-400 text-xs">
                  No syllabus sections published yet.
                </div>
              )}
            </div>

            {/* Course Requirements (Rendered only if data exists) */}
            {course.requirements && course.requirements.length > 0 && (
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-2xs space-y-4">
                <h3 className="text-lg font-bold text-slate-900">Requirements & Prerequisites</h3>
                <ul className="space-y-2.5 text-xs text-slate-600">
                  {course.requirements.map((req, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Lead Instructor Spotlight Card (Rendered only if instructor name is present) */}
            {course.instructor_name && (
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-2xs space-y-5">
                <h3 className="text-lg font-bold text-slate-900">About the Instructor</h3>
                
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                  {course.instructor_avatar ? (
                    <img
                      src={course.instructor_avatar}
                      alt={course.instructor_name}
                      className="w-20 h-20 rounded-3xl object-cover ring-4 ring-indigo-50 border border-slate-200 shadow-md shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-3xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center font-black text-2xl shrink-0">
                      {course.instructor_name.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="space-y-1.5 min-w-0">
                    <h4 className="font-black text-slate-900 text-lg">{course.instructor_name}</h4>
                    {course.instructor_title && (
                      <p className="text-xs text-indigo-600 font-bold">{course.instructor_title}</p>
                    )}
                    
                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                      {course.rating && course.rating > 0 ? (
                        <span className="flex items-center gap-1 font-bold text-amber-500">
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          <span>{Number(course.rating).toFixed(1)} Rating</span>
                        </span>
                      ) : null}
                      <span>{(course.students_count || 0).toLocaleString()} Student{(course.students_count || 0) === 1 ? '' : 's'}</span>
                      <span>•</span>
                      <span>Verified Course Author</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Student Reviews & Feedback */}
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-2xs space-y-6">
              
              {/* Submission Success Alert */}
              {reviewSuccessMsg && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center justify-between shadow-xs animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{reviewSuccessMsg}</span>
                  </div>
                  <button onClick={() => setReviewSuccessMsg(null)} className="text-amber-600 hover:text-amber-800 ml-2">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Student Feedback & Reviews</h3>
                  <p className="text-xs text-slate-500">Verified learners enrolled in this course</p>
                </div>

                <div className="flex items-center gap-3">
                  {course.rating && course.rating > 0 ? (
                    <div className="flex items-center gap-1.5 text-amber-500 font-black text-lg bg-amber-50 px-3 py-1 rounded-xl border border-amber-200">
                      <Star className="w-4 h-4 fill-amber-400" />
                      <span>{Number(course.rating).toFixed(1)}</span>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-slate-400 bg-slate-100 px-3 py-1 rounded-xl">
                      No ratings yet
                    </span>
                  )}

                  <button
                    onClick={() => isLoggedIn ? setReviewModalOpen(true) : setShowAuthModal(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Leave a Review</span>
                  </button>
                </div>
              </div>

              {reviews.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {reviews.map((rev) => (
                    <div 
                      key={rev.id} 
                      className={`p-4 rounded-2xl border space-y-2.5 ${
                        rev.is_approved === false 
                          ? 'bg-amber-50/40 border-amber-200/80' 
                          : 'bg-slate-50 border-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          {rev.student_avatar ? (
                            <img
                              src={rev.student_avatar}
                              alt={rev.student_name}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center">
                              {(rev.student_name || 'S').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="text-xs font-bold text-slate-800">{rev.student_name || 'Student'}</p>
                            {rev.is_approved === false ? (
                              <p className="text-[10px] text-amber-700 font-bold flex items-center gap-1">
                                <Clock className="w-2.5 h-2.5" />
                                <span>Pending Admin Approval</span>
                              </p>
                            ) : (
                              <p className="text-[10px] text-emerald-600 font-semibold">Verified Learner</p>
                            )}
                          </div>
                        </div>
                        <div className="flex text-amber-400">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${s <= (rev.rating || 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`}
                            />
                          ))}
                        </div>
                      </div>
                      
                      {rev.review_title && (
                        <h5 className="text-xs font-bold text-slate-900">
                          "{rev.review_title}"
                        </h5>
                      )}
                      
                      <p className="text-xs text-slate-600 leading-relaxed font-normal">
                        "{rev.comment || 'Great course!'}"
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <Star className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                  <p className="font-medium text-slate-500">No student reviews submitted yet.</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Reviews from enrolled students will appear here.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Auth Gate Modal when user is not logged in */}
      {showAuthModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 text-center space-y-5 animate-scaleUp relative">
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto border border-indigo-100 shadow-sm">
              <Lock className="w-8 h-8" />
            </div>
            
            <div className="space-y-1.5">
              <h3 className="text-xl font-black text-slate-900">
                Sign In to Access This Course
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                Please log in or create a student account to enroll in <strong className="text-slate-800">{course.title}</strong> and unlock the course videos.
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <Link
                to={`/login?redirect=${encodeURIComponent(`/courses/${course.id}?autoEnroll=true`)}`}
                className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-200 transition-all cursor-pointer"
              >
                <span>Sign In (Login)</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              
              <Link
                to={`/register?redirect=${encodeURIComponent(`/courses/${course.id}?autoEnroll=true`)}`}
                className="w-full py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span>Create New Account (Register)</span>
              </Link>
            </div>

            <p className="text-[11px] text-slate-400 pt-1">
              After signing in or registering, you'll be automatically enrolled into the course.
            </p>
          </div>
        </div>
      )}

      {/* 4. Write Course Review Modal */}
      {reviewModalOpen && course && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-slate-100 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setReviewModalOpen(false)}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                <Star className="w-3 h-3 text-indigo-600" />
                <span>Course Review Submission</span>
              </div>
              <h3 className="text-xl font-black text-slate-900">Review: {course.title}</h3>
              <p className="text-xs text-slate-500">
                Your feedback will be sent to the Admin team for review before publishing to the Landing Page.
              </p>
            </div>

            <form onSubmit={handleCourseReviewSubmit} className="space-y-4 text-xs">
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
                  placeholder="e.g. In-depth architecture breakdown and practical code"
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
                  placeholder="Share your experience with the curriculum, video lessons, and practical exercises..."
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
                  <strong>Admin Moderation:</strong> Submissions are reviewed by the platform admins. Once approved, your review will be published live on the Course page and the Landing Page.
                </span>
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-200 disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {isSubmittingReview && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Submit for Admin Approval</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CourseDetail;
