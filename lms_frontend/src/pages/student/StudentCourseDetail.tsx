import React, { useEffect, useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Play, 
  CheckCircle2, 
  Clock, 
  Award, 
  FileText, 
  Users, 
  Star, 
  BookOpen, 
  ArrowRight, 
  PlusCircle, 
  Sparkles,
  Layers,
  ShieldCheck,
  Share2,
  Calendar,
  Check,
  Video,
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, Enrollment } from '../../types';
import { CurriculumAccordion } from '../../components/course/CurriculumAccordion';

export const StudentCourseDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [completedLessonIds, setCompletedLessonIds] = useState<Set<number>>(new Set());
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      if (!id) return;
      try {
        setLoading(true);
        // Fetch course, enrollment check, and learning progress concurrently
        const [c, enrollmentCheck, progressData] = await Promise.all([
          api.getCourseById(id),
          api.checkEnrollment(id),
          api.getLessonProgress().catch(() => [])
        ]);

        if (isMounted) {
          setCourse(c);

          // Populate completed lesson IDs
          const completedSet = new Set<number>();
          (progressData || []).forEach((p: any) => {
            if (p.is_completed && p.lesson) {
              completedSet.add(p.lesson);
            }
          });

          // Check local storage fallback cache
          try {
            const cached = localStorage.getItem(`course_progress_${id}`);
            if (cached) {
              const ids: number[] = JSON.parse(cached);
              ids.forEach(lid => completedSet.add(lid));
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
        console.error('Failed to load course details:', err);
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
  }, [id]);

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

  // Calculations for lessons, runtime, and progress
  const totalLessons = useMemo(() => {
    if (!course?.sections) return 0;
    return course.sections.reduce((sum, sec) => sum + (sec.lessons?.length || 0), 0);
  }, [course]);

  const totalRuntimeSeconds = useMemo(() => {
    if (!course?.sections) return 0;
    let secSum = 0;
    course.sections.forEach(sec => {
      sec.lessons?.forEach(l => {
        secSum += l.duration_seconds || 0;
      });
    });
    return secSum;
  }, [course]);

  const formattedTotalDuration = useMemo(() => {
    if (totalRuntimeSeconds > 0) {
      const hours = Math.floor(totalRuntimeSeconds / 3600);
      const mins = Math.floor((totalRuntimeSeconds % 3600) / 60);
      if (hours > 0) return `${hours}h ${mins > 0 ? `${mins}m` : ''}`;
      return `${mins}m`;
    }
    const mins = course?.duration_minutes || 0;
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hours > 0) return `${hours}h ${remMins > 0 ? `${remMins}m` : ''}`;
    return `${mins}m`;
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

  // Find first uncompleted lesson to resume, or fallback to first lesson
  const resumeLessonId = useMemo(() => {
    if (!course?.sections) return 1;
    for (const sec of course.sections) {
      for (const l of sec.lessons || []) {
        if (!completedLessonIds.has(l.id) && !l.is_completed) {
          return l.id;
        }
      }
    }
    return course.sections[0]?.lessons?.[0]?.id || 1;
  }, [course, completedLessonIds]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse w-full max-w-[1600px] mx-auto pb-16">
        <div className="h-6 bg-slate-200 rounded-lg w-48" />
        <div className="h-72 bg-slate-200 rounded-3xl" />
        <div className="grid grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 bg-slate-100 rounded-2xl" />
          ))}
        </div>
        <div className="h-96 bg-slate-100 rounded-3xl" />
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
    <div className="w-full max-w-[1600px] mx-auto space-y-8 pb-20 font-sans">
      
      {/* 1. Sleek Navigation & Breadcrumb Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2">
        <div className="flex items-center gap-2 text-xs">
          <Link
            to="/student/my-courses"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200/80 hover:bg-slate-50 hover:text-slate-900 transition-all shadow-2xs"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-slate-400" />
            <span>Back to My Courses</span>
          </Link>
          <span className="text-slate-300">/</span>
          <span className="text-slate-500 font-medium truncate max-w-[200px] sm:max-w-xs">
            {course.category?.name || 'Curriculum'}
          </span>
          <span className="text-slate-300">/</span>
          <span className="text-slate-900 font-bold truncate max-w-[200px] sm:max-w-sm">
            {course.title}
          </span>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 bg-white border border-slate-200/80 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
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
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 transition-all shadow-2xs"
            >
              <Award className="w-3.5 h-3.5 text-amber-600" />
              <span>Certificate Ready</span>
            </Link>
          )}
        </div>
      </div>

      {/* 2. Hero Course Command Card */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 lg:p-10 shadow-2xs relative overflow-hidden">
        
        {/* Subtle background decoration */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-emerald-50/60 to-transparent rounded-full blur-2xl pointer-events-none" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          
          {/* Left Column: Course Metadata & Controls (7 Cols) */}
          <div className="lg:col-span-7 space-y-5">
            
            {/* Badges Pill Row */}
            <div className="flex flex-wrap items-center gap-2">
              {course.category?.name && (
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-100/80">
                  {course.category.name}
                </span>
              )}
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold capitalize border border-slate-200/60">
                {course.course_level ? course.course_level.replace(/_/g, ' ') : 'All Levels'}
              </span>
              
              {isEnrolled && (
                <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-1.5 border border-emerald-200/80">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Enrolled Student</span>
                </span>
              )}

              <span className="px-3 py-1 rounded-full bg-slate-50 text-slate-500 text-xs font-medium border border-slate-200/50 flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>{formattedTotalDuration} on-demand</span>
              </span>
            </div>

            {/* Title & Subtitle */}
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 tracking-tight leading-tight">
                {course.title}
              </h1>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal max-w-2xl">
                {course.subtitle || course.description || 'Master this comprehensive training program and verify your skill achievements.'}
              </p>
            </div>

            {/* Interactive Progress Box */}
            {isEnrolled ? (
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-50 via-slate-50/70 to-emerald-50/30 border border-slate-200/80 space-y-2.5 max-w-xl">
                <div className="flex items-center justify-between text-xs font-bold">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-800">Your Learning Progress</span>
                    <span className="text-[11px] text-slate-400 font-normal">
                      ({completedCount} of {totalLessons} lectures completed)
                    </span>
                  </div>
                  <span className={progress >= 100 ? 'text-emerald-700 font-black' : 'text-emerald-600 font-black'}>
                    {progress}% Completed
                  </span>
                </div>

                <div className="w-full h-3 bg-slate-200/80 rounded-full overflow-hidden p-0.5 border border-slate-200 shadow-inner">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      progress >= 100
                        ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 shadow-xs'
                        : 'bg-gradient-to-r from-emerald-500 via-emerald-600 to-emerald-700 shadow-xs'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-0.5">
                  <span>{progress >= 100 ? '🎉 All lectures finished!' : `${totalLessons - completedCount} lectures remaining`}</span>
                  <span>{progress >= 100 ? 'Certificate unlocked' : 'Certificate unlocks at 100%'}</span>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 max-w-xl">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Join learners worldwide in this curriculum and earn an accredited, verifiable certificate upon completion.
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              {isEnrolled ? (
                <>
                  <Link
                    to={`/learn/${course.id}/lesson/${resumeLessonId}`}
                    className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 flex items-center gap-2.5 transition-all hover:scale-[1.02] active:scale-98 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>{progress > 0 && progress < 100 ? 'Resume Classroom Player' : progress >= 100 ? 'Review Classroom Lessons' : 'Start Classroom Player'}</span>
                  </Link>

                  {progress >= 100 && (
                    <Link
                      to="/student/certificates"
                      className="px-5 py-3.5 rounded-2xl bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-900 font-bold text-xs flex items-center gap-2 transition-all shadow-2xs hover:scale-[1.02] active:scale-98"
                    >
                      <Award className="w-4 h-4 text-amber-600" />
                      <span>View Accredited Certificate</span>
                    </Link>
                  )}
                </>
              ) : (
                <button
                  onClick={handleEnroll}
                  disabled={enrolling}
                  className="px-6 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 flex items-center gap-2.5 transition-all hover:scale-[1.02] active:scale-98 cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>{enrolling ? 'Enrolling...' : 'Enroll in This Course'}</span>
                </button>
              )}

              {enrollError && (
                <p className="w-full text-xs text-rose-600 font-semibold">{enrollError}</p>
              )}
            </div>
          </div>

          {/* Right Column: Floating Video Thumbnail Preview Card (5 Cols) */}
          <div className="lg:col-span-5">
            <div 
              onClick={() => isEnrolled && navigate(`/learn/${course.id}/lesson/${resumeLessonId}`)}
              className={`relative aspect-video rounded-3xl overflow-hidden border border-slate-200/90 shadow-xl bg-slate-950 group ${
                isEnrolled ? 'cursor-pointer' : ''
              }`}
              title={isEnrolled ? 'Click to open interactive video classroom player' : course.title}
            >
              {course.thumbnail ? (
                <img
                  src={course.thumbnail}
                  alt={course.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-90 group-hover:opacity-100"
                  loading="lazy"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 mb-2">
                    <BookOpen className="w-7 h-7" />
                  </div>
                  <span className="text-xs font-bold text-slate-200 line-clamp-2 max-w-[220px]">{course.title}</span>
                </div>
              )}

              {/* Dark subtle gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

              {/* Center Play Icon with Glassmorphism */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-white/90 text-emerald-600 backdrop-blur-md flex items-center justify-center shadow-2xl group-hover:scale-115 group-hover:bg-white transition-all duration-300">
                  <Play className="w-6 h-6 fill-emerald-600 ml-1" />
                </div>
              </div>

              {/* Bottom Info Pill */}
              <div className="absolute bottom-3 inset-x-3 flex items-center justify-between text-white text-[11px] font-semibold px-2">
                <span className="bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg">
                  {totalLessons} Video Lectures
                </span>
                <span className="bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg">
                  {formattedTotalDuration}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Quick Stats Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Curriculum</span>
            <p className="text-base font-black text-slate-900 mt-0.5">
              {course.sections?.length || 0} Modules
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-100 text-teal-600 flex items-center justify-center shrink-0">
            <Video className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Lectures</span>
            <p className="text-base font-black text-slate-900 mt-0.5">
              {totalLessons} Lessons
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Watch Runtime</span>
            <p className="text-base font-black text-slate-900 mt-0.5">
              {formattedTotalDuration}
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-all flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Certification</span>
            <p className="text-base font-black text-slate-900 mt-0.5">
              {progress >= 100 ? 'Unlocked' : 'On Completion'}
            </p>
          </div>
        </div>
      </div>

      {/* 4. Main 2-Column Content Layout (Syllabus on Left + Companion Cards on Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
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
          {course.sections && course.sections.length > 0 ? (
            <CurriculumAccordion
              sections={course.sections}
              isEnrolled={isEnrolled}
              completedLessonIds={completedLessonIds}
              onSelectLesson={(lesson) => {
                if (isEnrolled) {
                  navigate(`/learn/${course.id}/lesson/${lesson.id}`);
                } else if (lesson.is_preview) {
                  navigate(`/courses/${course.id}`);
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

          {/* Program Inclusions Card */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/90 shadow-2xs space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              This Course Includes
            </h3>

            <div className="space-y-3 text-xs text-slate-700">
              <div className="flex items-center gap-3">
                <Video className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{formattedTotalDuration} on-demand video lectures</span>
              </div>
              <div className="flex items-center gap-3">
                <Layers className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Sequential lecture unlocking</span>
              </div>
              <div className="flex items-center gap-3">
                <Award className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Verifiable certificate of completion</span>
              </div>
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Full lifetime classroom access</span>
              </div>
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
