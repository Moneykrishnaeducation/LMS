import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Play, 
  Clock, 
  Award, 
  FileText, 
  Star, 
  BookOpen, 
  ArrowRight, 
  PlusCircle, 
  Sparkles,
  Layers,
  Share2,
  Check,
  Video,
  Download,
  HelpCircle,
  ClipboardList,
  Radio,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { api } from '../../services/api';
import { Assignment, Course, Enrollment, LiveClass, Quiz } from '../../types';
import { CurriculumAccordion } from '../../components/course/CurriculumAccordion';
import { getCookieJSON } from '../../utils/cookies';
import { formatClockDuration, isDirectVideoUrl, probeVideoDuration } from '../../utils/duration';

export const StudentCourseDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [courseQuizzes, setCourseQuizzes] = useState<Quiz[]>([]);
  const [courseAssignments, setCourseAssignments] = useState<Assignment[]>([]);
  const [courseLiveClasses, setCourseLiveClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [partialError, setPartialError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<number>>(new Set());
  const [probedDurations, setProbedDurations] = useState<Record<number, number>>({});
  const [copiedShare, setCopiedShare] = useState(false);
  const [thumbnailError, setThumbnailError] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      if (!id) return;
      try {
        setLoading(true);
        setLoadError(null);
        setPartialError(null);
        const failedSections: string[] = [];
        // Fetch course, enrollment check, learning progress, and related assessments concurrently
        const [c, enrollmentCheck, progressData, allQuizzes, allAssignments, allLiveClasses] = await Promise.all([
          api.getCourseById(id, { throwOnError: true }),
          api.checkEnrollment(id),
          api.getLessonProgress().catch(() => {
            failedSections.push('lesson progress');
            return [];
          }),
          api.getQuizzes().catch(() => {
            failedSections.push('quizzes');
            return [];
          }),
          api.getAssignments().catch(() => {
            failedSections.push('assignments');
            return [];
          }),
          api.getLiveClasses().catch(() => {
            failedSections.push('live sessions');
            return [];
          })
        ]);

        if (isMounted) {
          setCourse(c);
          if (failedSections.length > 0) {
            setPartialError(`Some course data (${failedSections.join(', ')}) could not be loaded.`);
          }

          if (c) {
            const cId = Number(c.id);
            setCourseQuizzes(
              allQuizzes.filter((q: any) => Number(q.course_id ?? q.course?.id ?? q.course) === cId)
            );
            setCourseAssignments(
              allAssignments.filter((a: any) => Number(a.course_id ?? a.course?.id ?? a.course) === cId)
            );
            setCourseLiveClasses(
              allLiveClasses.filter((lc: any) => Number(lc.course_id ?? lc.course?.id ?? lc.course) === cId)
            );
          }

          // Populate completed lesson IDs
          const completedSet = new Set<number>();
          (progressData || []).forEach((p: any) => {
            if (p.is_completed && p.lesson) {
              completedSet.add(p.lesson);
            }
          });

          // Check cookie fallback cache
          try {
            const cached = getCookieJSON<number[]>(`course_progress_${id}`);
            if (Array.isArray(cached)) {
              cached.forEach(lid => completedSet.add(lid));
            }
          } catch {}

          setCompletedLessonIds(completedSet);

          if (enrollmentCheck.is_enrolled && enrollmentCheck.enrollment) {
            setEnrollment(enrollmentCheck.enrollment);
          } else {
            // Fallback: check full enrollment list in case of slug vs id mismatch
            const allEnr = await api.getEnrollments();
            const matched = allEnr.find(
              (e) => e.course_id === Number(id) || e.course?.slug === id || e.course?.id === Number(id)
            );
            setEnrollment(matched || null);
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setLoadError(
            err?.response?.data?.detail ||
              'Failed to load course details. Please check your connection and try again.'
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };
    load();

    return () => {
      isMounted = false;
    };
  }, [id, reloadKey]);

  const handleEnroll = async () => {
    if (!course) return;
    try {
      setEnrolling(true);
      setEnrollError(null);
      const newEnr = await api.enroll(course.id);
      setEnrollment({
        ...newEnr,
        course: course,
        progress_percentage: Number(newEnr.progress_percentage) || 0
      });
    } catch (err: any) {
      setEnrollError(err?.response?.data?.detail || 'Failed to complete enrollment. Please try again.');
    } finally {
      setEnrolling(false);
    }
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  // Probe real video durations when unset or legacy 600s default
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
      candidates.map(async ({ id: lid, url }) => ({ lid, secs: await probeVideoDuration(url) }))
    ).then((results) => {
      if (cancelled) return;
      const next: Record<number, number> = {};
      results.forEach(({ lid, secs }) => {
        if (secs && secs > 0) next[lid] = secs;
      });
      if (Object.keys(next).length > 0) {
        setProbedDurations((prev) => ({ ...prev, ...next }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [course]);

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

  // Calculations for lessons, runtime, and progress
  const totalLessons = useMemo(() => {
    return resolvedSections.reduce((sum, sec) => sum + (sec.lessons?.length || 0), 0);
  }, [resolvedSections]);

  const totalRuntimeSeconds = useMemo(() => {
    let secSum = 0;
    resolvedSections.forEach(sec => {
      sec.lessons?.forEach(l => {
        secSum += l.duration_seconds || 0;
      });
    });
    return secSum;
  }, [resolvedSections]);

  const formattedTotalDuration = useMemo(() => {
    if (totalRuntimeSeconds > 0) {
      return formatClockDuration(totalRuntimeSeconds);
    }
    const mins = course?.duration_minutes || 0;
    if (mins > 0) {
      return formatClockDuration(mins * 60);
    }
    return '0:00';
  }, [totalRuntimeSeconds, course]);

  const completedCount = useMemo(() => {
    if (!course?.sections) return 0;
    let count = 0;
    course.sections.forEach(sec => {
      sec.lessons?.forEach(l => {
        if (completedLessonIds.has(l.id) || l.is_completed) count++;
      });
    });
    return count;
  }, [course, completedLessonIds]);

  const isEnrolled = Boolean(enrollment);

  const progress = useMemo(() => {
    if (enrollment?.status === 'completed' || (Number(enrollment?.progress_percentage) || 0) >= 100) return 100;
    if (totalLessons === 0) return Math.min(100, Math.round(Number(enrollment?.progress_percentage) || 0));
    if (completedCount > 0) return Math.min(100, Math.round((completedCount / totalLessons) * 100));
    return Math.min(100, Math.round(Number(enrollment?.progress_percentage) || 0));
  }, [totalLessons, completedCount, enrollment]);

  const downloadableLessonsCount = useMemo(() => {
    if (!course?.sections) return 0;
    let count = 0;
    course.sections.forEach(sec => {
      sec.lessons?.forEach(l => {
        if (l.is_downloadable || l.attachment_url) count += 1;
      });
    });
    return count;
  }, [course]);

  // Find first uncompleted lesson to resume, or fallback to first lesson (null if empty)
  const resumeLessonId = useMemo<number | null>(() => {
    if (!course?.sections) return null;
    for (const sec of course.sections) {
      for (const l of sec.lessons || []) {
        if (!completedLessonIds.has(l.id) && !l.is_completed) {
          return l.id;
        }
      }
    }
    return course.sections[0]?.lessons?.[0]?.id ?? null;
  }, [course, completedLessonIds]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse w-full max-w-[1600px] mx-auto pb-16">
        <div className="h-6 bg-slate-200 rounded-lg w-48" />
        <div className="h-72 bg-slate-200 rounded-3xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 bg-slate-100 rounded-2xl" />
          ))}
        </div>
        <div className="h-96 bg-slate-100 rounded-3xl" />
      </div>
    );
  }

  if (loadError && !course) {
    return (
      <div
        role="alert"
        className="max-w-2xl mx-auto p-10 text-center bg-white rounded-3xl border border-rose-200 shadow-2xs space-y-4 my-8"
      >
        <div className="w-16 h-16 rounded-3xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-100">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-slate-900 tracking-tight">Unable to Load Course</h3>
        <p className="text-xs text-rose-700 max-w-sm mx-auto leading-relaxed">{loadError}</p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
          <Link
            to="/student/my-courses"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors"
          >
            <span>Return to My Courses</span>
          </Link>
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-2xl mx-auto p-12 text-center bg-white rounded-3xl border border-slate-200 shadow-2xs space-y-4 my-8">
        <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100">
          <BookOpen className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-black text-slate-900 tracking-tight">Course Not Found</h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
          The curriculum you are attempting to view might have been moved, unpublished, or is currently unavailable.
        </p>
        <div className="pt-2">
          <Link
            to="/student/my-courses"
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors shadow-md shadow-emerald-600/20"
          >
            <span>Return to My Courses</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 sm:space-y-8 pb-14 sm:pb-20 font-sans min-w-0">
      
      {/* 1. Sleek Navigation & Breadcrumb Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pb-1 sm:pb-2">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <Link
            to="/student/my-courses"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200/80 hover:bg-slate-50 hover:text-slate-900 transition-all shadow-2xs whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Back to My Courses</span>
          </Link>
          <span className="hidden md:inline text-slate-300">/</span>
          <span className="hidden md:inline text-slate-500 font-medium truncate max-w-xs">
            {course.category?.name || 'Curriculum'}
          </span>
          <span className="hidden md:inline text-slate-300">/</span>
          <span className="hidden md:inline text-slate-900 font-bold truncate max-w-sm">
            {course.title}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200/80 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
            title="Copy course link to clipboard"
          >
            {copiedShare ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700 font-bold">Link Copied!</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-slate-400" />
                <span>Share</span>
              </>
            )}
          </button>

          {progress >= 100 && (
            <Link
              to="/student/certificates"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 transition-all shadow-2xs whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="hidden sm:inline">Certificate Ready</span>
              <span className="sm:hidden">Certificate</span>
            </Link>
          )}
        </div>
      </div>

      {(loadError || partialError) && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="min-w-0">
              <p className="font-semibold">Some course information could not be refreshed</p>
              <p className="mt-0.5 text-xs text-rose-700">{loadError || partialError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold shrink-0 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 2. Hero Course Command Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 p-4 sm:p-8 lg:p-10 shadow-2xs relative overflow-hidden">
        
        {/* Subtle background decoration */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-emerald-50/60 to-transparent rounded-full blur-2xl pointer-events-none" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center relative z-10">
          
          {/* Left Column: Course Metadata & Controls (7 Cols) */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-5 min-w-0">
            
            {/* Badges Pill Row */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {course.category?.name && (
                <span className="px-2.5 sm:px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] sm:text-xs font-bold border border-emerald-100/80">
                  {course.category.name}
                </span>
              )}
              <span className="px-2.5 sm:px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] sm:text-xs font-semibold capitalize border border-slate-200/60">
                {course.course_level ? course.course_level.replace(/_/g, ' ') : 'All Levels'}
              </span>
              
              {isEnrolled && (
                <span className="px-2.5 sm:px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] sm:text-xs font-bold flex items-center gap-1.5 border border-emerald-200/80">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Enrolled Student</span>
                </span>
              )}

              <span className="px-2.5 sm:px-3 py-1 rounded-full bg-slate-50 text-slate-500 text-[11px] sm:text-xs font-medium border border-slate-200/50 flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>{formattedTotalDuration} on-demand</span>
              </span>
            </div>

            {/* Title & Subtitle */}
            <div className="space-y-1.5 sm:space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 leading-tight">
                {course.title}
              </h1>

              {(course.subtitle || course.description) && (
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal max-w-2xl">
                  {course.subtitle || course.description}
                </p>
              )}
            </div>

            {/* Interactive Progress Box */}
            {isEnrolled ? (
              <div className="p-3.5 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-50 via-slate-50/70 to-emerald-50/30 border border-slate-200/80 space-y-2.5 max-w-xl">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-slate-800">Your Learning Progress</span>
                  <span
                    className={`whitespace-nowrap font-black ${
                      progress >= 100
                        ? 'text-emerald-700'
                        : progress > 0
                        ? 'text-amber-600'
                        : 'text-slate-500'
                    }`}
                  >
                    {progress}% Completed
                  </span>
                </div>

                <div className="w-full h-2.5 sm:h-3 bg-slate-200/80 rounded-full overflow-hidden p-0.5 border border-slate-200 shadow-inner">
                  <div
                    className={`h-full rounded-full transition-all duration-700 shadow-xs ${
                      progress >= 100
                        ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                        : progress > 0
                        ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500'
                        : 'bg-slate-300'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-slate-500 pt-0.5">
                  <span>
                    {totalLessons === 0
                      ? 'No lessons published yet'
                      : `${completedCount} of ${totalLessons} lectures completed`}
                  </span>
                  {enrollment?.enrolled_at && (
                    <span className="text-slate-400">Enrolled {new Date(enrollment.enrolled_at).toLocaleDateString()}</span>
                  )}
                </div>
              </div>
            ) : null}

            {/* Action Buttons */}
            <div className="pt-1 sm:pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
              {isEnrolled ? (
                <>
                  {resumeLessonId ? (
                    <Link
                      to={`/learn/${course.id}/lesson/${resumeLessonId}`}
                      className="w-full sm:w-auto px-5 sm:px-6 py-3 sm:py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2.5 transition-all hover:scale-[1.02] active:scale-98 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white shrink-0" />
                      <span>{progress > 0 && progress < 100 ? 'Resume Classroom Player' : progress >= 100 ? 'Review Classroom Lessons' : 'Start Classroom Player'}</span>
                    </Link>
                  ) : (
                    <span className="w-full sm:w-auto text-center px-5 py-3 rounded-2xl bg-slate-100 text-slate-500 font-bold text-xs border border-slate-200">
                      Curriculum lessons coming soon
                    </span>
                  )}

                  {progress >= 100 && (
                    <Link
                      to="/student/certificates"
                      className="w-full sm:w-auto px-5 py-3 sm:py-3.5 rounded-2xl bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-900 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-2xs hover:scale-[1.02] active:scale-98"
                    >
                      <Award className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>View Certificate</span>
                    </Link>
                  )}
                </>
              ) : (
                <button
                  onClick={handleEnroll}
                  disabled={enrolling}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2.5 transition-all hover:scale-[1.02] active:scale-98 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4 shrink-0" />
                  <span>{enrolling ? 'Enrolling...' : 'Enroll in This Course'}</span>
                </button>
              )}

              {enrollError && (
                <p role="alert" className="w-full rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700 font-semibold">
                  {enrollError}
                </p>
              )}
            </div>
          </div>

          {/* Right Column: Floating Video Thumbnail Preview Card (5 Cols) */}
          <div className="lg:col-span-5">
            <div 
              onClick={() => isEnrolled && resumeLessonId && navigate(`/learn/${course.id}/lesson/${resumeLessonId}`)}
              className={`relative aspect-video rounded-2xl sm:rounded-3xl overflow-hidden border border-slate-200/90 shadow-xl bg-slate-950 group ${
                isEnrolled && resumeLessonId ? 'cursor-pointer' : ''
              }`}
              title={isEnrolled && resumeLessonId ? 'Click to open interactive video classroom player' : course.title}
            >
              {course.thumbnail && !thumbnailError ? (
                <img
                  src={course.thumbnail}
                  alt={course.title}
                  onError={() => setThumbnailError(true)}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-90 group-hover:opacity-100"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 mb-2">
                    <BookOpen className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>
                  <span className="text-xs font-bold text-slate-200 line-clamp-2 max-w-[220px]">{course.title}</span>
                </div>
              )}

              {/* Dark subtle gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

              {/* Center Play Icon with Glassmorphism */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-white/90 text-emerald-600 backdrop-blur-md flex items-center justify-center shadow-2xl group-hover:scale-115 group-hover:bg-white transition-all duration-300">
                  <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-emerald-600 ml-0.5 sm:ml-1" />
                </div>
              </div>

              {/* Bottom Info Pill */}
              <div className="absolute bottom-2.5 sm:bottom-3 inset-x-2.5 sm:inset-x-3 flex items-center justify-between text-white text-[10px] sm:text-[11px] font-semibold px-1 sm:px-2">
                <span className="bg-black/60 backdrop-blur-md px-2 sm:px-2.5 py-1 rounded-lg">
                  {totalLessons} Video Lectures
                </span>
                <span className="bg-black/60 backdrop-blur-md px-2 sm:px-2.5 py-1 rounded-lg">
                  {formattedTotalDuration}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Quick Stats Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center gap-2.5 sm:gap-4 min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Curriculum</span>
            <p className="text-sm sm:text-base font-black text-slate-900 mt-0.5 truncate">
              {course.sections?.length || 0} Modules
            </p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center gap-2.5 sm:gap-4 min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center shrink-0">
            <Video className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Lectures</span>
            <p className="text-sm sm:text-base font-black text-slate-900 mt-0.5 truncate">
              {totalLessons} Lessons
            </p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center gap-2.5 sm:gap-4 min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Watch Runtime</span>
            <p className="text-sm sm:text-base font-black text-slate-900 mt-0.5 truncate">
              {formattedTotalDuration}
            </p>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center gap-2.5 sm:gap-4 min-w-0">
          <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <Award className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-400 block truncate">Certification</span>
            <p className="text-sm sm:text-base font-black text-slate-900 mt-0.5 truncate">
              {progress >= 100 ? 'Unlocked' : 'On Completion'}
            </p>
          </div>
        </div>
      </div>

      {/* 4. Main 2-Column Content Layout (Syllabus on Left + Companion Cards on Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        
        {/* Left Column: Course Syllabus & Lectures Accordion (8 Cols) */}
        <div className="lg:col-span-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-slate-200/80">
            <div>
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-600" />
                <h2 className="text-xl font-black text-slate-900 tracking-tight">
                  Course Syllabus & Lectures
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {course.sections?.length || 0} module{course.sections?.length !== 1 ? 's' : ''} available • {totalLessons} interactive lectures
              </p>
            </div>

            <div className="text-xs font-semibold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-xl self-start sm:self-auto">
              <span>{completedCount} of {totalLessons} completed</span>
            </div>
          </div>

          {/* Curriculum Accordion */}
          {resolvedSections.length > 0 ? (
            <CurriculumAccordion
              sections={resolvedSections}
              isEnrolled={isEnrolled}
              completedLessonIds={completedLessonIds}
              onSelectLesson={(lesson) => {
                if (isEnrolled) {
                  navigate(`/learn/${course.id}/lesson/${lesson.id}`);
                } else if (lesson.is_preview) {
                  navigate(`/student/course/${course.id}`);
                }
              }}
            />
          ) : (
            <div className="bg-white rounded-3xl p-10 border border-slate-200/90 text-center shadow-2xs">
              <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-500 font-medium">No syllabus modules published yet for this course.</p>
            </div>
          )}
        </div>

        {/* Right Column: Instructor Profile & Inclusions Companion (4 Cols) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Instructor Profile Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-2xs space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Lead Instructor
            </h3>
            
            <div className="flex items-center gap-3.5">
              {course.instructor_avatar ? (
                <img
                  src={course.instructor_avatar}
                  alt={course.instructor_name}
                  className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shadow-2xs"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-700 font-black text-lg flex items-center justify-center shrink-0">
                  {course.instructor_name?.charAt(0) || 'I'}
                </div>
              )}
              
              <div className="min-w-0">
                <h4 className="font-bold text-slate-900 text-sm">
                  {course.instructor_name || 'Course Instructor'}
                </h4>
                {course.instructor_title && (
                  <p className="text-xs text-slate-500 truncate">
                    {course.instructor_title}
                  </p>
                )}
                <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-1">
                  {course.rating && course.rating > 0 ? (
                    <span className="flex items-center gap-1 text-amber-500 font-bold">
                      <Star className="w-3 h-3 fill-amber-400" />
                      <span>{Number(course.rating).toFixed(1)}</span>
                    </span>
                  ) : null}
                  <span>{(course.students_count || 0).toLocaleString()} learner{(course.students_count || 0) === 1 ? '' : 's'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic Program Inclusions Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-2xs space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Course Content Summary
            </h3>

            <div className="space-y-3 text-xs text-slate-700">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Modules & Lectures</span>
                </span>
                <span className="font-bold text-slate-900">{course.sections?.length || 0} / {totalLessons}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2.5">
                  <Video className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Total Runtime</span>
                </span>
                <span className="font-bold text-slate-900">{formattedTotalDuration}</span>
              </div>
              {downloadableLessonsCount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5">
                    <Download className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Downloadable Files</span>
                  </span>
                  <span className="font-bold text-slate-900">{downloadableLessonsCount}</span>
                </div>
              )}
              {courseQuizzes.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5">
                    <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Quizzes</span>
                  </span>
                  <span className="font-bold text-slate-900">{courseQuizzes.length}</span>
                </div>
              )}
              {courseAssignments.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5">
                    <ClipboardList className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Assignments</span>
                  </span>
                  <span className="font-bold text-slate-900">{courseAssignments.length}</span>
                </div>
              )}
              {courseLiveClasses.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5">
                    <Radio className="w-4 h-4 text-rose-500 shrink-0" />
                    <span>Live Sessions</span>
                  </span>
                  <span className="font-bold text-slate-900">{courseLiveClasses.length}</span>
                </div>
              )}
              {course.language && (
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Language</span>
                  </span>
                  <span className="font-bold text-slate-900">{course.language}</span>
                </div>
              )}
            </div>
          </div>

          {/* Key Learning Outcomes (Rendered only if data exists in course) */}
          {course.what_you_will_learn && course.what_you_will_learn.length > 0 && (
            <div className="bg-gradient-to-br from-emerald-50/70 to-slate-50 p-6 rounded-3xl border border-emerald-100/80 shadow-2xs space-y-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                  Key Learning Outcomes
                </h3>
              </div>

              <div className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                {course.what_you_will_learn.map((outcome, idx) => (
                  <div key={idx} className="flex items-start gap-2.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                    <span>{outcome}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentCourseDetail;
