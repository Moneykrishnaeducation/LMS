import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { AUTH_COOKIE_KEYS, getCookie } from '../../utils/cookies';
import { 
  Star, 
  Clock, 
  Users, 
  Award, 
  CheckCircle2, 
  Play, 
  FileText, 
  ArrowRight, 
  Share2, 
  BookOpen, 
  Calendar, 
  Lock, 
  X,
  Check,
  Sparkles,
  HelpCircle,
  Globe,
  Zap,
  Layers,
  Video,
  Edit3,
  Loader2,
  Heart,
  Download,
  ClipboardList,
  Radio,
  AlertCircle,
  RotateCw
} from 'lucide-react';
import { api } from '../../services/api';
import { Assignment, Course, Enrollment, LiveClass, Quiz, Review } from '../../types';
import { CurriculumAccordion } from '../../components/course/CurriculumAccordion';
import { useAuth } from '../../context/AuthContext';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';
import { formatClockDuration, isDirectVideoUrl, probeVideoDuration } from '../../utils/duration';

const getErrorStatus = (err: unknown): number | undefined =>
  (err as { response?: { status?: number } })?.response?.status;

export const CourseDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [courseQuizzes, setCourseQuizzes] = useState<Quiz[]>([]);
  const [courseAssignments, setCourseAssignments] = useState<Assignment[]>([]);
  const [courseLiveClasses, setCourseLiveClasses] = useState<LiveClass[]>([]);
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<number>>(new Set());
  const [probedDurations, setProbedDurations] = useState<Record<number, number>>({});
  const [showTrailerModal, setShowTrailerModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [enrollmentRequestOpen, setEnrollmentRequestOpen] = useState(false);
  const [enrollmentRequestMessage, setEnrollmentRequestMessage] = useState('');
  const [enrollmentRequestSubmitting, setEnrollmentRequestSubmitting] = useState(false);
  const [enrollmentRequestFeedback, setEnrollmentRequestFeedback] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [formRating, setFormRating] = useState(5);
  const [formTitle, setFormTitle] = useState('');
  const [formComment, setFormComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewFormError, setReviewFormError] = useState<string | null>(null);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState<string | null>(null);

  const closeTrailerModal = useCallback(() => setShowTrailerModal(false), []);
  const closeAuthModal = useCallback(() => setShowAuthModal(false), []);
  const closeReviewModal = useCallback(() => {
    setReviewModalOpen(false);
    setReviewFormError(null);
  }, []);

  const trailerModalRef = useFocusTrap<HTMLDivElement>(showTrailerModal);
  const authModalRef = useFocusTrap<HTMLDivElement>(showAuthModal);
  const reviewModalRef = useFocusTrap<HTMLDivElement>(reviewModalOpen);
  useEscapeKey(showTrailerModal, closeTrailerModal);
  useEscapeKey(showAuthModal, closeAuthModal);
  useEscapeKey(reviewModalOpen, closeReviewModal);

  const isLoggedIn = Boolean(user || getCookie(AUTH_COOKIE_KEYS.ACCESS_TOKEN));

  const handleCourseReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!course?.id) return;
    setReviewFormError(null);
    if (!formComment.trim()) {
      setReviewFormError('Please write your review comment.');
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
        setReviewFormError(null);
        setFormTitle('');
        setFormComment('');
        setReviewSuccessMsg('Your review has been submitted to Admin for moderation! Once approved, it will be published live on the course and Landing Page.');
        setReviews(prev => [res, ...prev]);
        setTimeout(() => setReviewSuccessMsg(null), 8000);
      } else {
        setReviewFormError('Failed to submit review. Please ensure you are logged in.');
      }
    } catch {
      setReviewFormError('Error submitting review. Please try again.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      if (!id) return;
      setLoading(true);
      setLoadError(null);
      try {
        let found: Course | null = null;
        try {
          found = await api.getCourseById(id, { throwOnError: true });
        } catch (err) {
          if (!isMounted) return;
          if (getErrorStatus(err) === 404) {
            setCourse(null);
            setLoading(false);
            return;
          }
          setCourse(null);
          setLoadError('Unable to load course details right now. Please try again.');
          setLoading(false);
          return;
        }
        if (!isMounted) return;
        setCourse(found);

        if (!found) {
          setLoading(false);
          return;
        }

        const courseIdNum = Number(found.id);

        const [
          allRevs,
          allQuizzes,
          allAssignments,
          allLiveClasses,
          enrollments,
          progressList,
        ] = await Promise.all([
          api.getReviews().catch(() => []),
          api.getQuizzes({ throwOnError: true }).catch(() => []),
          api.getAssignments({ course: courseIdNum }).catch(() => []),
          api.getLiveClasses(undefined, { throwOnError: true }).catch(() => []),
          isLoggedIn ? api.getEnrollments().catch(() => []) : Promise.resolve([]),
          isLoggedIn ? api.getLessonProgress().catch(() => []) : Promise.resolve([]),
        ]);

        if (!isMounted) return;

        setReviews(
          allRevs.filter((r: any) => Number(r.course?.id ?? r.course_id ?? r.course) === courseIdNum)
        );

        setCourseQuizzes(
          allQuizzes.filter((q: any) => Number(q.course_id ?? q.course?.id ?? q.course) === courseIdNum)
        );

        setCourseAssignments(
          allAssignments.filter((a: any) => Number(a.course_id ?? a.course?.id ?? a.course) === courseIdNum)
        );

        setCourseLiveClasses(
          allLiveClasses.filter((lc: any) => Number(lc.course_id ?? lc.course?.id ?? lc.course) === courseIdNum)
        );

        if (isLoggedIn) {
          const myEnr = enrollments.find(
            e => e.course_id === courseIdNum || e.course?.id === courseIdNum || e.course?.slug === id
          );
          setEnrollment(myEnr || null);

          const completedSet = new Set<number>();
          progressList.forEach((p: any) => {
            if (p.is_completed && p.lesson) {
              completedSet.add(Number(p.lesson));
            }
          });
          setCompletedLessonIds(completedSet);

        } else {
          setEnrollment(null);
          setCompletedLessonIds(new Set());
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [id, isLoggedIn, retryCount]);

  const handleEnroll = async () => {
    if (!course) return;

    // If user is not logged in, prompt to Login or Register!
    if (!isLoggedIn) {
      setShowAuthModal(true);
      return;
    }

    setActionError(null);
    setEnrollmentRequestFeedback(null);
    setEnrollmentRequestMessage('');
    setEnrollmentRequestOpen(true);
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  // Probe actual video metadata duration for direct videos with missing or legacy-default (600s) durations
  useEffect(() => {
    if (!course?.sections) return;
    const candidates: Array<{ id: number; url: string }> = [];
    course.sections.forEach((sec) => {
      (sec.lessons || []).forEach((l) => {
        if (
          l.lesson_type === 'video' &&
          l.video_url &&
          isDirectVideoUrl(l.video_url) &&
          (!l.duration_seconds || l.duration_seconds === 600)
        ) {
          candidates.push({ id: l.id, url: l.video_url });
        }
      });
    });

    if (candidates.length === 0) return;

    let cancelled = false;
    Promise.all(
      candidates.map(async ({ id: lessonId, url }) => {
        const secs = await probeVideoDuration(url);
        return { lessonId, secs };
      })
    ).then((results) => {
      if (cancelled) return;
      const next: Record<number, number> = {};
      results.forEach(({ lessonId, secs }) => {
        if (secs && secs > 0) {
          next[lessonId] = secs;
        }
      });
      if (Object.keys(next).length > 0) {
        setProbedDurations((prev) => ({ ...prev, ...next }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [course]);

  // Sections enriched with probed durations
  const resolvedSections = useMemo(() => {
    if (!course?.sections) return [];
    return course.sections.map((sec) => ({
      ...sec,
      lessons: (sec.lessons || []).map((l) => ({
        ...l,
        duration_seconds: probedDurations[l.id] ?? l.duration_seconds ?? 0,
      })),
    }));
  }, [course, probedDurations]);

  // Real lesson & media telemetry computed from backend sections
  const lessonTelemetry = useMemo(() => {
    const sections = resolvedSections;
    let totalLessons = 0;
    let videoLessons = 0;
    let documentLessons = 0;
    let downloadableCount = 0;
    let previewCount = 0;
    let totalSecs = 0;
    let completedCount = 0;
    let firstLessonId: number | null = null;
    let resumeLessonId: number | null = null;

    sections.forEach(s => {
      (s.lessons || []).forEach(l => {
        totalLessons += 1;
        if (firstLessonId === null) firstLessonId = l.id;
        const done = completedLessonIds.has(l.id) || Boolean(l.is_completed);
        if (done) {
          completedCount += 1;
        } else if (resumeLessonId === null) {
          resumeLessonId = l.id;
        }
        if (l.lesson_type === 'video') {
          videoLessons += 1;
        } else {
          documentLessons += 1;
        }
        if (l.is_downloadable || l.attachment_url) downloadableCount += 1;
        if (l.is_preview) previewCount += 1;
        totalSecs += l.duration_seconds || 0;
      });
    });

    if (resumeLessonId === null) {
      resumeLessonId = firstLessonId;
    }

    return {
      sectionsCount: sections.length,
      totalLessons,
      videoLessons,
      documentLessons,
      downloadableCount,
      previewCount,
      totalSecs,
      completedCount,
      firstLessonId,
      resumeLessonId,
    };
  }, [resolvedSections, completedLessonIds]);

  const totalDurationInfo = useMemo(() => {
    if (lessonTelemetry.totalSecs > 0) {
      return formatClockDuration(lessonTelemetry.totalSecs);
    }

    if (course?.duration_minutes && course.duration_minutes > 0) {
      return formatClockDuration(course.duration_minutes * 60);
    }

    return lessonTelemetry.totalLessons > 0 ? `${lessonTelemetry.totalLessons} lectures` : 'Self-paced';
  }, [course, lessonTelemetry]);

  const enrollmentProgress = useMemo(() => {
    if (!enrollment) return 0;
    if (enrollment.status === 'completed' || (Number(enrollment.progress_percentage) || 0) >= 100) return 100;
    if (lessonTelemetry.totalLessons > 0 && lessonTelemetry.completedCount > 0) {
      return Math.min(100, Math.round((lessonTelemetry.completedCount / lessonTelemetry.totalLessons) * 100));
    }
    return Math.min(100, Math.round(Number(enrollment.progress_percentage) || 0));
  }, [enrollment, lessonTelemetry]);

  const totalQuizQuestions = useMemo(
    () => courseQuizzes.reduce((sum, q) => sum + (q.questions?.length || 0), 0),
    [courseQuizzes]
  );

  const ratingBreakdown = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach(r => {
      const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
      counts[star] = (counts[star] || 0) + 1;
    });
    return [5, 4, 3, 2, 1].map(stars => ({
      stars,
      count: counts[stars],
      percent: reviews.length > 0 ? Math.round((counts[stars] / reviews.length) * 100) : 0,
    }));
  }, [reviews]);

  const formattedUpdatedDate = useMemo(() => {
    const raw = course?.updated_at || course?.published_at || course?.created_at;
    if (!raw) return null;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
  }, [course]);

  // Real learning points from backend if present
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

  if (loadError) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 font-sans">
        <div
          role="alert"
          className="lms-slide-in rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center space-y-4 shadow-2xs"
        >
          <div className="w-14 h-14 rounded-2xl bg-white text-rose-600 flex items-center justify-center mx-auto border border-rose-200">
            <AlertCircle className="w-7 h-7" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Unable to Load Course</h2>
          <p className="text-xs text-rose-800 max-w-sm mx-auto leading-relaxed">
            {loadError}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setRetryCount(c => c + 1)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-rose-600 text-white rounded-xl text-xs font-bold hover:bg-rose-700 transition-colors cursor-pointer"
            >
              <RotateCw className="w-4 h-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-white text-slate-700 border border-slate-200 rounded-xl text-xs font-bold hover:bg-slate-50 transition-colors"
            >
              <span>Back to Catalog</span>
            </Link>
          </div>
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

  const formattedLevel = (course.course_level || 'all_levels').replace(/_/g, ' ');

  return (
    <div className="pb-24 font-sans bg-slate-50/70">
      {/* 1. Compact Dark Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white pt-8 pb-12 lg:pt-12 lg:pb-20 border-b border-slate-800/80 shadow-xl">
        {/* Ambient lighting glows */}
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 right-1/4 w-96 h-96 bg-violet-500/15 rounded-full blur-3xl pointer-events-none" />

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
          <nav className="flex items-center gap-2 text-xs text-slate-400 mb-6 flex-wrap" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-white transition-colors">Home</Link>
            <span>/</span>
            <Link to="/courses" className="hover:text-white transition-colors">Courses</Link>
            {course.category?.name && course.category.is_active !== false && (
              <>
                <span>/</span>
                <span className="text-indigo-300 font-semibold">{course.category.name}</span>
              </>
            )}
            <span>/</span>
            <span className="text-slate-200 font-medium truncate max-w-[160px] sm:max-w-md">{course.title}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Hero Column (8 Cols - leaves 4 Cols right for floating sticky card) */}
            <div className="lg:col-span-8 space-y-5">
              {/* Badges Pill Row */}
              <div className="flex flex-wrap items-center gap-2">
                {course.category?.name && course.category.is_active !== false && (
                  <span className="px-3.5 py-1 text-xs font-bold rounded-full bg-indigo-500/25 text-indigo-200 border border-indigo-400/30 backdrop-blur-md">
                    {course.category.name}
                  </span>
                )}
                <span className="px-3 py-1 text-xs font-bold rounded-full bg-white/10 text-slate-100 capitalize tracking-wide border border-white/15">
                  {formattedLevel}
                </span>
                {enrollment && (
                  <span className="px-3 py-1 text-xs font-bold rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Enrolled</span>
                  </span>
                )}
                {formattedUpdatedDate && (
                  <span className="px-3 py-1 text-xs font-medium rounded-full bg-slate-800/80 text-slate-300 border border-slate-700/80 flex items-center gap-1.5">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>Updated {formattedUpdatedDate}</span>
                  </span>
                )}
              </div>

              {/* Title & Subtitle */}
              <div className="space-y-3">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-[1.12] text-white">
                  {course.title}
                </h1>

                {course.subtitle && (
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal max-w-2xl">
                    {course.subtitle}
                  </p>
                )}
              </div>

              {/* Course Meta Telemetry Strip */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-slate-300 pt-3 border-t border-white/10">
                <div className="flex items-center gap-1.5 font-bold">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  <span className="text-amber-300">
                    {course.rating && course.rating > 0 ? Number(course.rating).toFixed(1) : 'No ratings yet'}
                  </span>
                  {course.reviews_count > 0 && (
                    <span className="text-slate-400 font-normal">
                      ({course.reviews_count} review{course.reviews_count !== 1 ? 's' : ''})
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-indigo-300" />
                  <span>{(course.students_count || 0).toLocaleString()} student{(course.students_count || 0) === 1 ? '' : 's'} enrolled</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-300" />
                  <span>{lessonTelemetry.sectionsCount} module{lessonTelemetry.sectionsCount === 1 ? '' : 's'} • {lessonTelemetry.totalLessons} lesson{lessonTelemetry.totalLessons === 1 ? '' : 's'}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-indigo-300" />
                  <span>{totalDurationInfo}</span>
                </div>

                {course.language && (
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <Globe className="w-4 h-4 text-indigo-300" />
                    <span>{course.language}</span>
                  </div>
                )}
              </div>

              {/* Enrolled Student Live Progress Bar OR Instructor Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                {course.instructor_name && (
                  <div className="flex items-center gap-3.5">
                    {course.instructor_avatar ? (
                      <img
                        src={course.instructor_avatar}
                        alt={course.instructor_name}
                        className="w-11 h-11 rounded-2xl object-cover ring-2 ring-indigo-400/50 shadow-md"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-2xl bg-indigo-500/30 text-indigo-200 border border-indigo-400/40 flex items-center justify-center font-black text-sm">
                        {course.instructor_name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <p className="text-[11px] text-slate-400 font-medium">
                        Instructor{course.instructor_title ? ` • ${course.instructor_title}` : ''}
                      </p>
                      <p className="text-sm font-bold text-white tracking-wide">{course.instructor_name}</p>
                    </div>
                  </div>
                )}

                {enrollment && lessonTelemetry.totalLessons > 0 && (
                  <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-3 w-full sm:w-auto sm:min-w-[260px] space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-semibold">
                        Progress ({lessonTelemetry.completedCount}/{lessonTelemetry.totalLessons} lessons)
                      </span>
                      <span className="text-emerald-300 font-black">{enrollmentProgress}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-900/70 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-teal-300 rounded-full transition-all duration-500"
                        style={{ width: `${enrollmentProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main 2-Column Workspace (Overlapping Sticky Sidebar Card + Rich Content) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 lg:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Right Column placed first in DOM on mobile or ordered cleanly on desktop: Floating Sticky Course Card */}
          <div className="lg:col-span-4 lg:order-2 lg:-mt-72 relative z-20">
            <div className="bg-white text-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-2xl space-y-5 lg:sticky lg:top-24">
              {/* Media Preview Card */}
              <div
                role="button"
                tabIndex={0}
                aria-label={
                  course.preview_video && !enrollment
                    ? `Watch preview video for ${course.title}`
                    : isLoggedIn
                      ? `Open classroom player for ${course.title}`
                      : `Sign in to preview ${course.title}`
                }
                onClick={() => {
                  if (course.preview_video && !enrollment) {
                    setShowTrailerModal(true);
                    return;
                  }
                  if (!isLoggedIn) {
                    setShowAuthModal(true);
                    return;
                  }
                  if (lessonTelemetry.resumeLessonId) {
                    navigate(`/learn/${course.id}/lesson/${lessonTelemetry.resumeLessonId}`);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.currentTarget.click();
                  }
                }}
                className="relative aspect-video rounded-2xl overflow-hidden bg-slate-950 group cursor-pointer border border-slate-200/80 shadow-md flex items-center justify-center"
                title={
                  course.preview_video && !enrollment
                    ? 'Watch Course Preview'
                    : isLoggedIn
                      ? 'Open Classroom Player'
                      : 'Sign In to Watch Course Video'
                }
              >
                {course.thumbnail ? (
                  <img
                    src={course.thumbnail}
                    alt={course.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-90 group-hover:opacity-100"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 flex flex-col items-center justify-center p-6 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 mb-2">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <span className="text-xs font-bold text-slate-200 line-clamp-2 max-w-[220px]">{course.title}</span>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none" />

                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="w-14 h-14 rounded-full bg-white/95 text-indigo-600 backdrop-blur-md flex items-center justify-center shadow-2xl group-hover:scale-110 group-hover:bg-white transition-all duration-300">
                    {course.preview_video || isLoggedIn ? (
                      <Play className="w-6 h-6 fill-indigo-600 ml-0.5" />
                    ) : (
                      <Lock className="w-5 h-5 text-indigo-600" />
                    )}
                  </div>
                </div>

                <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between text-white text-[10px] font-bold px-1 pointer-events-none">
                  <span className="bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-md flex items-center gap-1">
                    {!isLoggedIn && !course.preview_video && <Lock className="w-3 h-3 text-amber-400" />}
                    <span>
                      {course.preview_video && !enrollment
                        ? 'Watch Trailer'
                        : isLoggedIn
                          ? 'Classroom Player'
                          : 'Preview Course'}
                    </span>
                  </span>
                  <span className="bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-md">
                    {totalDurationInfo}
                  </span>
                </div>
              </div>

              {/* Access & Progress Summary Header */}
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ${
                    enrollment
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  }`}>
                    {enrollment ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Enrolled • {enrollmentProgress}% Complete</span>
                      </>
                    ) : (
                      <span>Open Classroom Access</span>
                    )}
                  </span>
                </div>
                {course.preview_video && (
                  <button
                    type="button"
                    onClick={() => setShowTrailerModal(true)}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    Trailer
                  </button>
                )}
              </div>

              {/* Primary CTA + Secondary Actions */}
              <div className="space-y-2.5">
                {actionError && (
                  <div
                    role="alert"
                    className="lms-slide-in flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-[11px] font-semibold text-rose-800"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{actionError}</span>
                    </div>
                    <button
                      type="button"
                      aria-label="Dismiss error"
                      onClick={() => setActionError(null)}
                      className="text-rose-600 hover:text-rose-800 shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {enrollment ? (
                  lessonTelemetry.resumeLessonId ? (
                    <Link
                      to={`/learn/${course.id}/lesson/${lessonTelemetry.resumeLessonId}`}
                      className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-indigo-600/25 transition-all hover:-translate-y-0.5 active:scale-98 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" />
                      <span>
                        {enrollmentProgress > 0 && enrollmentProgress < 100
                          ? 'Resume Classroom Player'
                          : enrollmentProgress >= 100
                            ? 'Review Course Lessons'
                            : 'Continue to Classroom Player'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <div className="w-full py-3.5 px-5 rounded-2xl bg-slate-100 text-slate-500 font-bold text-xs text-center border border-slate-200">
                      Curriculum lessons are being prepared
                    </div>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={handleEnroll}
                    className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-indigo-600/25 transition-all hover:-translate-y-0.5 active:scale-98 disabled:opacity-50 cursor-pointer"
                  >
                    <Zap className="w-4 h-4 fill-white" />
                    <span>Request Enrollment</span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled
                    title="Saved courses are currently unavailable"
                    className="py-2.5 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-500 opacity-70 flex items-center justify-center gap-1.5 cursor-not-allowed"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    <span>Save unavailable</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleShare}
                    className="py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedShare ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700 font-bold">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>Share</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Dynamic Backend Course Inclusions Breakdown */}
              <div className="space-y-3 pt-4 border-t border-slate-100 text-xs text-slate-700">
                <p className="font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                  Course Content Breakdown
                </p>

                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5 text-slate-600">
                    <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Modules & Lessons</span>
                  </span>
                  <span className="font-bold text-slate-900">
                    {lessonTelemetry.sectionsCount} / {lessonTelemetry.totalLessons}
                  </span>
                </div>

                {lessonTelemetry.videoLessons > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2.5 text-slate-600">
                      <Video className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>Video Lectures ({totalDurationInfo})</span>
                    </span>
                    <span className="font-bold text-slate-900">{lessonTelemetry.videoLessons}</span>
                  </div>
                )}

                {lessonTelemetry.documentLessons > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2.5 text-slate-600">
                      <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>Readings & Interactive Items</span>
                    </span>
                    <span className="font-bold text-slate-900">{lessonTelemetry.documentLessons}</span>
                  </div>
                )}

                {lessonTelemetry.downloadableCount > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2.5 text-slate-600">
                      <Download className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Downloadable Resources</span>
                    </span>
                    <span className="font-bold text-slate-900">{lessonTelemetry.downloadableCount}</span>
                  </div>
                )}

                {courseQuizzes.length > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2.5 text-slate-600">
                      <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Quizzes ({totalQuizQuestions} questions)</span>
                    </span>
                    <span className="font-bold text-slate-900">{courseQuizzes.length}</span>
                  </div>
                )}

                {courseAssignments.length > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2.5 text-slate-600">
                      <ClipboardList className="w-4 h-4 text-violet-600 shrink-0" />
                      <span>Practical Assignments</span>
                    </span>
                    <span className="font-bold text-slate-900">{courseAssignments.length}</span>
                  </div>
                )}

                {courseLiveClasses.length > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2.5 text-slate-600">
                      <Radio className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>Live Sessions</span>
                    </span>
                    <span className="font-bold text-slate-900">{courseLiveClasses.length}</span>
                  </div>
                )}

                {!enrollment && lessonTelemetry.previewCount > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2.5 text-slate-600">
                      <Play className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Free Preview Lessons</span>
                    </span>
                    <span className="font-bold text-emerald-700">{lessonTelemetry.previewCount}</span>
                  </div>
                )}

                {formattedUpdatedDate && (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                    <span>Last Updated</span>
                    <span className="font-semibold text-slate-700">{formattedUpdatedDate}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Left Column (8 Cols): Overview, Metrics, Curriculum, Assessments, Live Classes, Instructor, Reviews */}
          <div className="lg:col-span-8 lg:order-1 space-y-8">
            {/* Quick Real Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Modules</span>
                  <p className="text-base font-black text-slate-900">{lessonTelemetry.sectionsCount}</p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                  <Video className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Lessons</span>
                  <p className="text-base font-black text-slate-900">{lessonTelemetry.totalLessons}</p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Runtime</span>
                  <p className="text-base font-black text-slate-900">{totalDurationInfo}</p>
                </div>
              </div>

              <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Assessments</span>
                  <p className="text-base font-black text-slate-900">
                    {courseQuizzes.length + courseAssignments.length}
                  </p>
                </div>
              </div>
            </div>

            {/* Course Description Card (Rendered from real backend description) */}
            {course.description && course.description.trim() && (
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-2xs space-y-3">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-indigo-600" />
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">About This Course</h2>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                  {course.description}
                </p>
              </div>
            )}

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

            {/* Curriculum Breakdown */}
            <div className="space-y-4" id="curriculum">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    Course Curriculum
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lessonTelemetry.sectionsCount} section{lessonTelemetry.sectionsCount === 1 ? '' : 's'} • {lessonTelemetry.totalLessons} lesson{lessonTelemetry.totalLessons === 1 ? '' : 's'} • {totalDurationInfo}
                  </p>
                </div>

                {enrollment ? (
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl self-start sm:self-auto">
                    {lessonTelemetry.completedCount} of {lessonTelemetry.totalLessons} completed
                  </span>
                ) : lessonTelemetry.previewCount > 0 ? (
                  <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-xl self-start sm:self-auto">
                    {lessonTelemetry.previewCount} preview lesson{lessonTelemetry.previewCount === 1 ? '' : 's'} available
                  </span>
                ) : null}
              </div>

              {resolvedSections.length > 0 ? (
                <CurriculumAccordion
                  sections={resolvedSections}
                  isEnrolled={Boolean(enrollment)}
                  completedLessonIds={completedLessonIds}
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

            {/* Quizzes & Assignments from Backend (Rendered only when real items exist) */}
            {(courseQuizzes.length > 0 || courseAssignments.length > 0) && (
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-2xs space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="text-xl font-black text-slate-900 tracking-tight">Quizzes & Assignments</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Assessments linked directly to this course
                    </p>
                  </div>
                  {enrollment && (
                    <div className="flex items-center gap-2">
                      {courseQuizzes.length > 0 && (
                        <Link
                          to="/student/quiz"
                          className="text-xs font-bold text-indigo-600 hover:text-indigo-700 px-3 py-1.5 rounded-xl bg-indigo-50"
                        >
                          All Quizzes
                        </Link>
                      )}
                      {courseAssignments.length > 0 && (
                        <Link
                          to="/student/assignments"
                          className="text-xs font-bold text-violet-600 hover:text-violet-700 px-3 py-1.5 rounded-xl bg-violet-50"
                        >
                          All Assignments
                        </Link>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {courseQuizzes.map((quiz) => (
                    <div
                      key={`quiz-${quiz.id}`}
                      className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                            <HelpCircle className="w-3 h-3" />
                            <span>Quiz</span>
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {quiz.questions?.length || 0} Qs • {quiz.duration_minutes || 0} mins
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm">{quiz.title}</h4>
                        {quiz.description && (
                          <p className="text-xs text-slate-500 line-clamp-2">{quiz.description}</p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">
                          Pass: <strong>{quiz.pass_percentage}%</strong> ({quiz.total_marks} marks)
                        </span>
                        {enrollment ? (
                          <Link
                            to={`/student/quiz/${quiz.id}`}
                            className="font-bold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                          >
                            <span>Start Quiz</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        ) : (
                          <span className="text-slate-400 font-medium">Enroll to attempt</span>
                        )}
                      </div>
                    </div>
                  ))}

                  {courseAssignments.map((assignment) => (
                    <div
                      key={`asgn-${assignment.id}`}
                      className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-violet-700 bg-violet-50 border border-violet-200 px-2 py-0.5 rounded-full">
                            <ClipboardList className="w-3 h-3" />
                            <span>Assignment</span>
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {assignment.total_points || assignment.total_marks || 100} marks
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm">{assignment.title}</h4>
                        {assignment.description && (
                          <p className="text-xs text-slate-500 line-clamp-2">{assignment.description}</p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">
                          {assignment.due_date
                            ? `Due ${new Date(assignment.due_date).toLocaleDateString()}`
                            : 'Open deadline'}
                        </span>
                        {enrollment ? (
                          <Link
                            to="/student/assignments"
                            className="font-bold text-violet-600 hover:text-violet-700 inline-flex items-center gap-1"
                          >
                            <span>View Task</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        ) : (
                          <span className="text-slate-400 font-medium">Enroll to submit</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Course Live Sessions from Backend (Rendered only when real sessions exist) */}
            {courseLiveClasses.length > 0 && (
              <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Radio className="w-5 h-5 text-rose-500" />
                    <h3 className="text-xl font-black text-slate-900 tracking-tight">Live Classroom Sessions</h3>
                  </div>
                  {enrollment && (
                    <Link
                      to="/student/live-classes"
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-700"
                    >
                      Manage Schedule
                    </Link>
                  )}
                </div>

                <div className="space-y-3">
                  {courseLiveClasses.map((lc) => (
                    <div
                      key={lc.id}
                      className="p-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            lc.status === 'live'
                              ? 'bg-rose-100 text-rose-700'
                              : lc.status === 'completed'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-indigo-100 text-indigo-700'
                          }`}>
                            {lc.status}
                          </span>
                          <span className="text-[11px] text-slate-500 capitalize">
                            {lc.meeting_provider?.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm">{lc.title}</h4>
                        {lc.scheduled_start && (
                          <p className="text-xs text-slate-500">
                            {new Date(lc.scheduled_start).toLocaleString()} • {lc.participants_count || 0} registered
                          </p>
                        )}
                      </div>

                      {enrollment && lc.meeting_url && lc.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={async () => {
                            setActionError(null);
                            try {
                              const res = await api.joinLiveClass(lc.id);
                              const url = res?.join_url || lc.meeting_url;
                              if (url) {
                                window.open(url, '_blank', 'noopener,noreferrer');
                              } else {
                                setActionError('No meeting link is available for this live session yet.');
                              }
                            } catch {
                              if (lc.meeting_url) {
                                window.open(lc.meeting_url, '_blank', 'noopener,noreferrer');
                              } else {
                                setActionError('Unable to join this live session right now.');
                              }
                            }
                          }}
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold self-start sm:self-center shrink-0 cursor-pointer"
                        >
                          Join Session
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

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

            {/* Lead Instructor Spotlight Card */}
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
                      <span>{lessonTelemetry.totalLessons} Course Lesson{lessonTelemetry.totalLessons === 1 ? '' : 's'}</span>
                      {course.updated_by_name && course.updated_by_name !== course.instructor_name && (
                        <>
                          <span>•</span>
                          <span>Maintained by {course.updated_by_name}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Student Reviews & Real Rating Distribution */}
            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-2xs space-y-6">
              {reviewSuccessMsg && (
                <div
                  role="status"
                  className="lms-slide-in p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center justify-between gap-2 shadow-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                    <span>{reviewSuccessMsg}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss confirmation"
                    onClick={() => setReviewSuccessMsg(null)}
                    className="text-amber-600 hover:text-amber-800 ml-2 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Student Feedback & Reviews</h3>
                  <p className="text-xs text-slate-500">
                    {reviews.length > 0
                      ? `${reviews.length} review${reviews.length === 1 ? '' : 's'} submitted for this course`
                      : 'Verified learner feedback'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {course.rating && course.rating > 0 ? (
                    <div className="flex items-center gap-1.5 text-amber-500 font-black text-lg bg-amber-50 px-3 py-1 rounded-xl border border-amber-200">
                      <Star className="w-4 h-4 fill-amber-400" aria-hidden="true" />
                      <span>{Number(course.rating).toFixed(1)}</span>
                    </div>
                  ) : (
                    <span className="text-xs font-semibold text-slate-400 bg-slate-100 px-3 py-1 rounded-xl">
                      No ratings yet
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (isLoggedIn) {
                        setReviewFormError(null);
                        setReviewModalOpen(true);
                      } else {
                        setShowAuthModal(true);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Leave a Review</span>
                  </button>
                </div>
              </div>

              {reviews.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center bg-slate-50/80 p-4 rounded-2xl border border-slate-100">
                  <div className="sm:col-span-4 text-center sm:border-r sm:border-slate-200/80 sm:pr-4">
                    <p className="text-3xl font-black text-slate-900">
                      {course.rating && course.rating > 0
                        ? Number(course.rating).toFixed(1)
                        : (reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length).toFixed(1)}
                    </p>
                    <div className="flex items-center justify-center gap-1 my-1 text-amber-400">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} className="w-3.5 h-3.5 fill-amber-400" />
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium">{reviews.length} Total Reviews</p>
                  </div>

                  <div className="sm:col-span-8 space-y-1.5">
                    {ratingBreakdown.map((row) => (
                      <div key={row.stars} className="flex items-center gap-2.5 text-[11px]">
                        <span className="w-8 font-bold text-slate-600">{row.stars}★</span>
                        <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-400 rounded-full"
                            style={{ width: `${row.percent}%` }}
                          />
                        </div>
                        <span className="w-10 text-right text-slate-500 font-medium">{row.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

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
                                <Clock className="w-2.5 h-2.5" aria-hidden="true" />
                                <span>Pending Review</span>
                              </p>
                            ) : (
                              <p className="text-[10px] text-slate-400 font-medium">
                                {rev.created_at ? new Date(rev.created_at).toLocaleDateString() : 'Verified Learner'}
                              </p>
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
                          {rev.review_title}
                        </h5>
                      )}
                      
                      {rev.comment && (
                        <p className="text-xs text-slate-600 leading-relaxed font-normal">
                          {rev.comment}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs">
                  <Star className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                  <p className="font-medium text-slate-500">No student reviews submitted yet.</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Be the first enrolled learner to share feedback.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Preview Video Trailer Modal */}
      {showTrailerModal && course.preview_video && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 lms-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeTrailerModal();
          }}
        >
          <div
            ref={trailerModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="trailer-modal-title"
            className="bg-slate-950 rounded-3xl max-w-3xl w-full overflow-hidden border border-slate-800 shadow-2xl lms-scale-in"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 text-white">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-indigo-300 font-bold">Course Preview</p>
                <h3 id="trailer-modal-title" className="text-sm font-bold truncate">{course.title}</h3>
              </div>
              <button
                type="button"
                aria-label="Close preview video"
                onClick={closeTrailerModal}
                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <video
                src={course.preview_video}
                controls
                autoPlay
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {enrollmentRequestOpen && course && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget && !enrollmentRequestSubmitting) setEnrollmentRequestOpen(false);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="enrollment-request-title"
            onSubmit={async (event) => {
              event.preventDefault();
              if (enrollmentRequestSubmitting) return;
              setEnrollmentRequestSubmitting(true);
              setEnrollmentRequestFeedback(null);
              try {
                const result = await api.requestCourseEnrollment(Number(course.id), enrollmentRequestMessage.trim());
                setEnrollmentRequestFeedback(result.detail || 'Your enrollment request has been submitted.');
                setEnrollmentRequestMessage('');
              } catch (error: any) {
                setEnrollmentRequestFeedback(error?.response?.data?.detail || 'Unable to submit your request. Please try again.');
              } finally {
                setEnrollmentRequestSubmitting(false);
              }
            }}
            className="w-full max-w-lg space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Course enrollment</p>
                <h2 id="enrollment-request-title" className="mt-1 text-xl font-black text-slate-900">Request access</h2>
                <p className="mt-1 text-sm text-slate-500">Send an enrollment request to the course administration team.</p>
              </div>
              <button type="button" aria-label="Close" disabled={enrollmentRequestSubmitting} onClick={() => setEnrollmentRequestOpen(false)} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">Selected course</p>
              <p className="mt-1 font-bold text-slate-900">{course.title}</p>
            </div>
            <label className="block space-y-2">
              <span className="text-sm font-bold text-slate-700">Message <span className="font-normal text-slate-400">(optional)</span></span>
              <textarea
                value={enrollmentRequestMessage}
                onChange={(event) => setEnrollmentRequestMessage(event.target.value)}
                rows={4}
                maxLength={1000}
                placeholder="Tell us why you would like to join this course..."
                className="w-full resize-y rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
              />
            </label>
            {enrollmentRequestFeedback && (
              <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm font-medium text-emerald-800">
                {enrollmentRequestFeedback}
              </div>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" disabled={enrollmentRequestSubmitting} onClick={() => setEnrollmentRequestOpen(false)} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50">
                Close
              </button>
              <button type="submit" disabled={enrollmentRequestSubmitting || Boolean(enrollmentRequestFeedback)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
                {enrollmentRequestSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {enrollmentRequestSubmitting ? 'Submitting...' : 'Submit request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. Auth Gate Modal when user is not logged in */}
      {showAuthModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 lms-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAuthModal();
          }}
        >
          <div
            ref={authModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 text-center space-y-5 lms-scale-in relative"
          >
            <button
              type="button"
              aria-label="Close sign in dialog"
              onClick={closeAuthModal}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto border border-indigo-100 shadow-sm">
              <Lock className="w-8 h-8" aria-hidden="true" />
            </div>
            
            <div className="space-y-1.5">
              <h3 id="auth-modal-title" className="text-xl font-black text-slate-900">
                Sign In to Access This Course
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                Sign in with your student account to view enrollment information for <strong className="text-slate-800">{course.title}</strong>.
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <Link
                to={`/login?redirect=${encodeURIComponent(`/courses/${course.id}`)}`}
                className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-indigo-200 transition-all cursor-pointer"
              >
                <span>Sign In (Login)</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <p className="text-[11px] text-slate-400 pt-1">
              Not enrolled yet? Submit an enrollment request to get access to this course.
            </p>
          </div>
        </div>
      )}

      {/* 4. Write Course Review Modal */}
      {reviewModalOpen && course && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 lms-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeReviewModal();
          }}
        >
          <div
            ref={reviewModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-review-modal-title"
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-slate-100 relative max-h-[90vh] overflow-y-auto lms-scale-in"
          >
            <button
              type="button"
              aria-label="Close review modal"
              onClick={closeReviewModal}
              className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="space-y-1 pr-8">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                <Star className="w-3 h-3 text-indigo-600" aria-hidden="true" />
                <span>Course Review Submission</span>
              </div>
              <h3 id="course-review-modal-title" className="text-xl font-black text-slate-900">Review: {course.title}</h3>
              <p className="text-xs text-slate-500">
                Your feedback will be sent to the Admin team for review before publishing to the Landing Page.
              </p>
            </div>

            <form onSubmit={handleCourseReviewSubmit} className="space-y-4 text-xs">
              {reviewFormError && (
                <div
                  role="alert"
                  className="lms-slide-in flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{reviewFormError}</span>
                </div>
              )}

              {/* Rating */}
              <div className="space-y-1">
                <span className="font-bold text-slate-700 block">Your Rating *</span>
                <div className="flex flex-wrap items-center gap-1.5 pt-1" role="radiogroup" aria-label="Course rating">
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
                        className={`w-6 h-6 ${star <= formRating ? 'fill-amber-400 text-amber-400' : 'text-slate-200 fill-slate-200'}`}
                        aria-hidden="true"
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
                <label htmlFor="course-review-headline" className="font-bold text-slate-700 block">Review Headline</label>
                <input
                  id="course-review-headline"
                  type="text"
                  placeholder="e.g. In-depth architecture breakdown and practical code"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 outline-none focus:border-indigo-500"
                />
              </div>

              {/* Review Text */}
              <div className="space-y-1">
                <label htmlFor="course-review-comment" className="font-bold text-slate-700 block">Detailed Feedback *</label>
                <textarea
                  id="course-review-comment"
                  rows={4}
                  placeholder="Share your experience with the curriculum, video lessons, and practical exercises..."
                  value={formComment}
                  onChange={(e) => { setFormComment(e.target.value); setReviewFormError(null); }}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800 outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              {/* Info Note */}
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 flex items-start gap-2">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>Admin Moderation:</strong> Submissions are reviewed by the platform admins. Once approved, your review will be published live on the Course page and the Landing Page.
                </span>
              </div>

              {/* Actions */}
              <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeReviewModal}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-200 disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {isSubmittingReview && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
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
