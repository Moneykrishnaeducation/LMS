import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import {
  AUTOPLAY_COOKIE_KEY,
} from '../../utils/cookies';
import { 
  ArrowLeft, 
  CheckCircle2, 
  ChevronRight, 
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Download, 
  FileText, 
  Award, 
  HelpCircle, 
  Play, 
  Menu, 
  X, 
  Presentation,
  ExternalLink,
  Paperclip,
  Lock,
  Sparkles,
  RotateCcw,
  ShieldCheck,
  ArrowRight,
  BookOpen,
  Clock,
  Check,
  Maximize2,
  Volume2,
  Layers,
  MessageSquare,
  Send,
  AlertCircle
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseLesson, Enrollment } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { formatClockDuration } from '../../utils/duration';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

function getEmbedUrl(url?: string): { isEmbed: boolean; src: string } {
  if (!url) return { isEmbed: false, src: '' };
  const ytMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
  if (ytMatch && ytMatch[1]) {
    const originParam = typeof window !== 'undefined' ? `&origin=${encodeURIComponent(window.location.origin)}` : '';
    return { isEmbed: true, src: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0&enablejsapi=1${originParam}` };
  }
  const vimeoMatch = url.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|)(\d+)(?:$|\/|\?)/i);
  if (vimeoMatch && vimeoMatch[3]) {
    return { isEmbed: true, src: `https://player.vimeo.com/video/${vimeoMatch[3]}?autoplay=1` };
  }
  return { isEmbed: false, src: url };
}

export const StudentLearningPlayer: React.FC = () => {
  const { lesson_id, courseId, lessonId } = useParams<{ lesson_id?: string; courseId?: string; lessonId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const isLoggedIn = !!user;

  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [currentLesson, setCurrentLesson] = useState<CourseLesson | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return true;
  });
  const [activeTab, setActiveTab] = useState<'overview' | 'notes' | 'discussion'>('overview');
  const [loading, setLoading] = useState(true);
  const [completedLessons, setCompletedLessons] = useState<Set<number>>(new Set());
  const completedRef = useRef(new Set<number>());
  const [progressReady, setProgressReady] = useState(false);
  const pendingCompletions = useRef(new Set<number>());
  const [openSections, setOpenSections] = useState<Record<number, boolean>>({});
  const [curriculumSearch, setCurriculumSearch] = useState('');
  const [autoPlayNext, setAutoPlayNext] = useState<boolean>(() => {
    try { return localStorage.getItem(AUTOPLAY_COOKIE_KEY) !== 'false'; } catch { return true; }
  });
  const [autoAdvanceCountdown, setAutoAdvanceCountdown] = useState<number | null>(null);
  const [lockedToast, setLockedToast] = useState<string | null>(null);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [detectedDurations, setDetectedDurations] = useState<Record<number, number>>({});
  const [watchedSecondsByLesson, setWatchedSecondsByLesson] = useState<Record<number, number>>({});
  const savedPositionsRef = useRef<Record<number, number>>({});
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const watchBufferRef = useRef<{ lessonId: number | null; seconds: number; lastPos: number; duration: number }>({
    lessonId: null,
    seconds: 0,
    lastPos: 0,
    duration: 0,
  });
  const lastVideoTickAtRef = useRef<number | null>(null);
  const ytPlayingRef = useRef(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoRetryKey, setVideoRetryKey] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [lessonQuestions, setLessonQuestions] = useState<any[]>([]);
  const [qnaLoading, setQnaLoading] = useState(false);
  const [qnaError, setQnaError] = useState('');
  const [questionTitle, setQuestionTitle] = useState('');
  const [questionBody, setQuestionBody] = useState('');
  const [questionSubmitting, setQuestionSubmitting] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [replyingId, setReplyingId] = useState<number | null>(null);

  const completionModalRef = useFocusTrap<HTMLDivElement>(showCompletionModal);
  useEscapeKey(showCompletionModal, () => setShowCompletionModal(false));

  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (activeTab !== 'discussion' || !course?.id || !currentLesson?.id) return;
    let active = true;
    setQnaLoading(true);
    setQnaError('');
    api.getLessonQandA(course.id, currentLesson.id)
      .then(items => { if (active) setLessonQuestions(items); })
      .catch((error: any) => {
        if (active) setQnaError(error?.response?.data?.detail || 'Unable to load lesson questions. Please try again.');
      })
      .finally(() => { if (active) setQnaLoading(false); });
    return () => { active = false; };
  }, [activeTab, course?.id, currentLesson?.id]);

  const submitLessonQuestion = async () => {
    if (!course?.id || !currentLesson?.id || !questionTitle.trim() || !questionBody.trim()) return;
    setQuestionSubmitting(true);
    setQnaError('');
    try {
      await api.createLessonQuestion(course.id, currentLesson.id, questionTitle.trim(), questionBody.trim());
      setQuestionTitle('');
      setQuestionBody('');
      setLessonQuestions(await api.getLessonQandA(course.id, currentLesson.id));
    } catch (error: any) {
      setQnaError(error?.response?.data?.detail || 'Unable to submit your question.');
    } finally {
      setQuestionSubmitting(false);
    }
  };

  const submitLessonReply = async (queryId: number) => {
    const message = (replyDrafts[queryId] || '').trim();
    if (!message) return;
    setReplyingId(queryId);
    setQnaError('');
    try {
      await api.replyToLessonQuestion(queryId, message);
      setReplyDrafts(prev => ({ ...prev, [queryId]: '' }));
      if (course?.id && currentLesson?.id) {
        setLessonQuestions(await api.getLessonQandA(course.id, currentLesson.id));
      }
    } catch (error: any) {
      setQnaError(error?.response?.data?.detail || 'Unable to send your reply.');
    } finally {
      setReplyingId(null);
    }
  };

  useEffect(() => {
    setVideoError(null);
  }, [currentLesson?.id, currentLesson?.video_url]);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const targetLessonId = lesson_id || lessonId;
  const targetCourseId = courseId;

  // Flattened array of all lessons in sequence
  const allLessons = useMemo(() => {
    if (!course?.sections) return [];
    const list: (CourseLesson & { sectionTitle: string; sectionId: number; sectionIndex: number })[] = [];
    course.sections.forEach((s, sIdx) => {
      (s.lessons || []).forEach(l => {
        list.push({
          ...l,
          sectionTitle: s.title,
          sectionId: s.id,
          sectionIndex: sIdx
        });
      });
    });
    return list;
  }, [course]);

  const currentIndex = allLessons.findIndex(l => l.id === currentLesson?.id);
  const prevLesson = currentIndex > 0 ? allLessons[currentIndex - 1] : null;
  const nextLesson = currentIndex >= 0 && currentIndex < allLessons.length - 1 ? allLessons[currentIndex + 1] : null;

  // Sequential Unlocking Rule:
  // - First lesson of course is ALWAYS open/unlocked
  // - Preview lessons are open
  // - Already completed lessons are open
  // - If immediately previous lesson is completed, this lesson is UNLOCKED
  const isLessonUnlocked = (lessonId: number) => {
    const idx = allLessons.findIndex(l => l.id === lessonId);
    if (idx <= 0) return true;
    const lesson = allLessons[idx];
    if (lesson.is_preview) return true;
    if (completedRef.current.has(lessonId)) return true;

    const prev = allLessons[idx - 1];
    if (prev && completedRef.current.has(prev.id)) return true;

    return false;
  };

  useEffect(() => {
    if (!isLoggedIn) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const load = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        setSyncError(null);
        setProgressReady(false);
        completedRef.current = new Set();
        let matchedCourse: Course | null = null;
        let matchedLesson: CourseLesson | null = null;
        const initialCompleted = new Set<number>();

        // 1. Fetch completed lesson IDs from backend progress endpoint
        try {
          const progressData = await api.getLessonProgress({ throwOnError: true });
          progressData.forEach((p: any) => {
            if (p.lesson && p.last_position_seconds > 0) {
              savedPositionsRef.current[p.lesson] = p.last_position_seconds;
            }
            if (p.lesson) {
              setWatchedSecondsByLesson((prev) => ({ ...prev, [p.lesson]: Number(p.watched_seconds || 0) }));
            }
            if (p.is_completed && p.lesson) {
              initialCompleted.add(p.lesson);
            }
          });
          if (isMounted) setProgressReady(true);
        } catch {
          if (isMounted) {
            setSyncError('Could not load saved lesson progress. Reload the classroom before marking lessons complete.');
          }
        }

        // 2. Load Course by targetCourseId or discover from lesson
        if (targetCourseId) {
          matchedCourse = await api.getCourseById(targetCourseId, { throwOnError: true });
          const enrCheck = await api.checkEnrollment(targetCourseId);
          if (enrCheck.is_enrolled && enrCheck.enrollment) {
            setEnrollment(enrCheck.enrollment);
          } else {
            const allEnr = await api.getEnrollments();
            const foundEnr = allEnr.find(e => e.course_id === Number(targetCourseId) || e.course?.id === Number(targetCourseId));
            setEnrollment(foundEnr || null);
          }
        } else {
          const [courses, enrollments] = await Promise.all([
            api.getCourses(),
            api.getEnrollments(),
          ]);

          for (const c of courses) {
            if (c.sections) {
              for (const s of c.sections) {
                for (const l of s.lessons) {
                  if (targetLessonId && l.id === Number(targetLessonId)) {
                    matchedLesson = l;
                    matchedCourse = c;
                  }
                }
              }
            }
          }

          if (matchedCourse) {
            const foundEnr = enrollments.find(e => e.course_id === matchedCourse?.id || e.course?.id === matchedCourse?.id);
            setEnrollment(foundEnr || null);
          }
        }

        // Fetch deep detailed course if sections missing
        if (matchedCourse && (!matchedCourse.sections || matchedCourse.sections.length === 0)) {
          const detailed = await api.getCourseById(matchedCourse.id);
          if (detailed) matchedCourse = detailed;
        }

        // Set section open map and locate target lesson
        if (matchedCourse && matchedCourse.sections) {
          const sectionsOpenMap: Record<number, boolean> = {};
          matchedCourse.sections.forEach(s => {
            sectionsOpenMap[s.id] = true;
            for (const l of s.lessons) {
              if (l.is_completed) initialCompleted.add(l.id);
              if (targetLessonId && l.id === Number(targetLessonId)) {
                matchedLesson = l;
              }
            }
          });
          setOpenSections(sectionsOpenMap);

          if (!targetLessonId && !matchedLesson && matchedCourse.sections.length > 0 && matchedCourse.sections[0].lessons.length > 0) {
            matchedLesson = matchedCourse.sections[0].lessons[0];
          }
        }

        if (isMounted) {
          setCourse(matchedCourse);
          setCurrentLesson(matchedLesson);
          setCompletedLessons(initialCompleted);
          completedRef.current = initialCompleted;
          if (!matchedCourse || !matchedLesson) {
            setLoadError('Course details could not be loaded. It may be unavailable or your connection may have dropped.');
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setLoadError(
            err?.response?.data?.detail ||
              'Failed to load the course classroom. Please check your connection and try again.'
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
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
      }
    };
  }, [targetLessonId, targetCourseId, isLoggedIn, reloadKey]);

  // Clean-up countdown timer on unmount
  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) {
        clearInterval(countdownTimerRef.current);
      }
    };
  }, []);

  const handleLessonSelect = (lesson: CourseLesson) => {
    if (!isLessonUnlocked(lesson.id)) {
      setLockedToast(`"${lesson.title}" is locked. Complete the previous lecture to advance!`);
      setTimeout(() => setLockedToast(null), 3500);
      return;
    }

    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setAutoAdvanceCountdown(null);

    setCurrentLesson(lesson);

    if (lesson.section_id) {
      setOpenSections(prev => ({ ...prev, [lesson.section_id]: true }));
    }

    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }

    if (course) {
      navigate(`/learn/${course.id}/lesson/${lesson.id}`);
    } else {
      navigate(`/student/learning/${lesson.id}`);
    }
  };

  const flushWatchProgress = async (lessonIdOverride?: number | null) => {
    const buf = watchBufferRef.current;
    const targetId = lessonIdOverride ?? buf.lessonId;
    if (!targetId) return;
    const delta = Math.floor(buf.seconds);
    const lastPos = Math.floor(buf.lastPos);
    const duration = Math.round(buf.duration);
    if (delta <= 0 && lastPos <= 0 && duration <= 0) return;
    buf.seconds -= delta;
    await api.trackLessonWatch({
      lesson_id: targetId,
      ...(delta > 0 ? { delta_seconds: delta } : {}),
      ...(lastPos > 0 ? { last_position_seconds: lastPos } : {}),
      ...(duration > 0 ? { duration_seconds: duration } : {}),
    });
  };

  useEffect(() => {
    const prevLessonId = watchBufferRef.current.lessonId;
    if (prevLessonId && prevLessonId !== currentLesson?.id) {
      void flushWatchProgress(prevLessonId);
    }
    watchBufferRef.current = {
      lessonId: currentLesson?.id ?? null,
      seconds: 0,
      lastPos: 0,
      duration: currentLesson?.duration_seconds || 0,
    };
    lastVideoTickAtRef.current = null;
    ytPlayingRef.current = false;
  }, [currentLesson?.id]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (ytPlayingRef.current && watchBufferRef.current.lessonId) {
        watchBufferRef.current.seconds += 1;
        watchBufferRef.current.lastPos += 1;
        const lessonId = watchBufferRef.current.lessonId;
        setWatchedSecondsByLesson((prev) => ({ ...prev, [lessonId]: (prev[lessonId] || 0) + 1 }));
      }
      if (watchBufferRef.current.seconds >= 10) {
        void flushWatchProgress();
      }
    }, 1000);

    const onMessage = (event: MessageEvent) => {
      if (!event.origin.includes('youtube.com') && !event.origin.includes('youtube-nocookie.com')) return;
      let data: any = event.data;
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (!data || !currentLesson?.id) return;

      // The YouTube postMessage API reports playback state as a dedicated
      // onStateChange event (numeric info), not only through infoDelivery.
      // Handle both formats so embedded YouTube lessons actually start tracking.
      const playerState =
        data.event === 'onStateChange'
          ? (typeof data.info === 'number' ? data.info : Number(data.info?.playerState))
          : (data.event === 'infoDelivery' && typeof data.info?.playerState === 'number'
              ? data.info.playerState
              : null);

      if (data.event === 'infoDelivery' && data.info) {
        if (typeof data.info.duration === 'number' && data.info.duration > 0) {
          const rounded = Math.round(data.info.duration);
          watchBufferRef.current.duration = rounded;
          setDetectedDurations((prev) => (prev[currentLesson.id] === rounded ? prev : { ...prev, [currentLesson.id]: rounded }));
          if (!currentLesson.duration_seconds) {
            void api.trackLessonWatch({ lesson_id: currentLesson.id, duration_seconds: rounded });
          }
        }
        if (typeof data.info.currentTime === 'number' && data.info.currentTime >= 0) {
          watchBufferRef.current.lastPos = Math.floor(data.info.currentTime);
        }
      }

      if (playerState === 1) {
        ytPlayingRef.current = true;
      } else if (playerState === 2 || playerState === 3) {
        ytPlayingRef.current = false;
        void flushWatchProgress();
      } else if (playerState === 0) {
        ytPlayingRef.current = false;
        void flushWatchProgress();
        void handleVideoEnded();
      }
    };

    window.addEventListener('message', onMessage);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('message', onMessage);
      void flushWatchProgress();
    };
  }, [currentLesson?.id]);

  // The server toggles completion, so avoid sending a second request for a completed lesson.
  const saveCompletion = async (): Promise<boolean> => {
    if (!currentLesson) return false;
    if (!progressReady) {
      setSyncError('Reload the classroom before marking lessons complete.');
      return false;
    }
    const lessonId = currentLesson.id;
    if (completedRef.current.has(lessonId)) return true;
    if (pendingCompletions.current.has(lessonId)) return false;
    pendingCompletions.current.add(lessonId);
    try {
      setSyncError(null);
      const buf = watchBufferRef.current;
      const delta = buf.lessonId === lessonId ? Math.floor(buf.seconds) : 0;
      const lastPos = buf.lessonId === lessonId ? Math.floor(buf.lastPos) : 0;
      const duration = Math.round(detectedDurations[lessonId] ?? currentLesson.duration_seconds ?? buf.duration ?? 0);
      if (buf.lessonId === lessonId) buf.seconds = 0;
      const result = await api.toggleLessonComplete(enrollment?.id || null, lessonId, {
        ...(delta > 0 ? { delta_seconds: delta } : {}),
        ...(lastPos > 0 ? { last_position_seconds: lastPos } : {}),
        ...(duration > 0 ? { duration_seconds: duration } : {}),
      });
      if (!result.completed) {
        setSyncError('The lesson could not be marked complete. Please try again.');
        return false;
      }
      const nextCompleted = new Set(completedRef.current);
      nextCompleted.add(lessonId);
      completedRef.current = nextCompleted;
      setCompletedLessons(nextCompleted);
      if (enrollment) setEnrollment({ ...enrollment, progress_percentage: result.newProgress });
      if (allLessons.length && allLessons.every((lesson) => nextCompleted.has(lesson.id))) {
        setShowCompletionModal(true);
      }
      return true;
    } catch (error: any) {
      const detail = error?.response?.data?.detail
        || error?.response?.data?.error
        || error?.message;
      setSyncError(detail || 'Could not save lesson completion. Please try again.');
      return false;
    } finally {
      pendingCompletions.current.delete(lessonId);
    }
  };

  const handleMarkComplete = async (shouldAdvance = true) => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setAutoAdvanceCountdown(null);
    if (await saveCompletion()) {
      if (shouldAdvance && nextLesson) handleLessonSelect(nextLesson);
    }
  };

  const handleVideoEnded = async () => {
    if (!(await saveCompletion())) return;
    if (nextLesson && autoPlayNext) {
      let counter = 3;
      setAutoAdvanceCountdown(counter);
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = setInterval(() => {
        counter -= 1;
        if (counter <= 0) {
          if (countdownTimerRef.current) {
            clearInterval(countdownTimerRef.current);
            countdownTimerRef.current = null;
          }
          setAutoAdvanceCountdown(null);
          handleLessonSelect(nextLesson);
        } else {
          setAutoAdvanceCountdown(counter);
        }
      }, 1000);
    }
  };

  const toggleAutoPlay = () => {
    const nextVal = !autoPlayNext;
    setAutoPlayNext(nextVal);
    try { localStorage.setItem(AUTOPLAY_COOKIE_KEY, String(nextVal)); } catch {}
  };

  const isStaffOrAdmin = user?.role === 'admin' || user?.role === 'instructor' || user?.role === 'staff' || !!user?.is_superuser || !!user?.is_staff;

  // Login Gate
  if (!isLoggedIn) {
    const returnUrl = location.pathname + location.search;
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-teal-50 text-teal-700 border border-teal-100 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black tracking-tight text-white">Student Login Required</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Course lessons and video classrooms are restricted to enrolled students. Please sign in with your student account to unlock video playback.
            </p>
          </div>
          <div className="space-y-3 pt-2">
            <Link
              to={`/login?redirect=${encodeURIComponent(returnUrl)}`}
              className="w-full py-3.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-teal-700/30 transition-all cursor-pointer"
            >
              <span>Sign In (Login)</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <p className="text-[11px] text-slate-500">
              Need a student account? Contact your staff or administrator.
            </p>
          </div>
          <div className="pt-2">
            <Link
              to={targetCourseId ? `/student/course/${targetCourseId}` : '/courses'}
              className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
            >
              &larr; Return to Course Overview
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        <div className="text-center space-y-3">
          <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-teal-600 mx-auto"></div>
          <p className="text-xs text-slate-400 font-medium">Preparing your video classroom environment...</p>
        </div>
      </div>
    );
  }

  // Error / Missing Course State
  if (loadError || !course) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4 font-sans">
        <div role="alert" className="max-w-md w-full bg-slate-900 border border-rose-500/40 rounded-3xl p-8 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold tracking-tight text-white">Unable to Load Classroom</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {loadError || 'This course could not be found or is currently unavailable.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <Link
              to="/student/my-courses"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition-colors"
            >
              Back to My Courses
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Enrollment Required Gate
  if (!enrollment && !isStaffOrAdmin && course) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black tracking-tight text-white">Enrollment Required</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              You are signed in, but you need to enroll in <strong className="text-white">{course.title}</strong> before accessing its video lessons.
            </p>
          </div>
          <div className="space-y-3 pt-2">
            <Link
              to={`/student/course/${course.id}`}
              className="w-full py-3.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-teal-700/30 transition-all cursor-pointer"
            >
              <span>Go to Course Enrollment Page</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (currentLesson && !isStaffOrAdmin && !isLessonUnlocked(currentLesson.id)) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-white">
      <section className="w-full max-w-md space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center">
        <Lock className="mx-auto h-8 w-8 text-amber-400" />
        <h2 className="text-xl font-bold">Lesson locked</h2>
        <p className="text-sm text-slate-300">Complete the previous lesson to continue.</p>
        <Link to={`/student/course/${course.id}`} className="inline-flex min-h-10 items-center rounded-xl bg-teal-700 px-4 text-sm font-semibold">View course</Link>
      </section>
    </div>;
  }

  const isCurrentCompleted = currentLesson ? completedLessons.has(currentLesson.id) : false;

  // ACCURATE COURSE PROGRESS CALCULATION (Fixes the 200% bug from screenshot)
  const courseCompletedLessons = allLessons.filter(l => completedLessons.has(l.id));
  const completedCount = courseCompletedLessons.length;
  const totalCount = allLessons.length;
  const progressPercent = totalCount > 0 
    ? Math.min(100, Math.round((completedCount / totalCount) * 100))
    : (enrollment ? Math.min(100, Math.round(Number(enrollment.progress_percentage) || 0)) : 0);

  const videoData = getEmbedUrl(currentLesson?.video_url);

  // Check media formats (Video, PDF, PPT)
  const isPdf = currentLesson?.lesson_type === 'pdf' || 
    Boolean((currentLesson?.attachment_url || '').toLowerCase().endsWith('.pdf')) ||
    Boolean((currentLesson?.video_url || '').toLowerCase().endsWith('.pdf'));

  const isPpt = currentLesson?.lesson_type === 'ppt' ||
    Boolean((currentLesson?.attachment_url || '').toLowerCase().match(/\.(ppt|pptx|pps|odp)$/)) ||
    Boolean((currentLesson?.video_url || '').toLowerCase().match(/\.(ppt|pptx|pps|odp)$/));

  const pdfUrl = (currentLesson?.attachment_url || '').toLowerCase().endsWith('.pdf')
    ? currentLesson?.attachment_url
    : ((currentLesson?.video_url || '').toLowerCase().endsWith('.pdf') ? currentLesson?.video_url : currentLesson?.attachment_url);

  const pptUrl = currentLesson?.attachment_url || currentLesson?.video_url || '';

  return (
    <div className="min-h-screen bg-[#f3f6fb] text-slate-900 flex flex-col font-sans selection:bg-teal-500/20">
      
      {/* ============================================================== */}
      {/* 1. TOP CLASSROOM NAVIGATION BAR                                */}
      {/* ============================================================== */}
      <header className="sticky top-0 min-h-16 bg-white/95 backdrop-blur-2xl border-b border-slate-200 px-4 sm:px-7 lg:px-10 py-3.5 flex items-center justify-between gap-3 z-40 shrink-0 shadow-sm">
        
        {/* Left: Return & Course Title */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
          <Link
            to="/student/my-courses"
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 hover:text-slate-950 transition-all border border-slate-200 shrink-0 cursor-pointer"
            title="Return to My Courses"
          >
            <ArrowLeft className="w-4 h-4 text-slate-400 group-hover:text-white" />
            <span className="hidden sm:inline">My Courses</span>
          </Link>

          <div className="h-4 w-px bg-slate-200 hidden sm:block shrink-0" />

          <div className="flex items-center gap-2 min-w-0 flex-1">
            <h1 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              {course.title}
            </h1>
            {course.category?.name && (
              <span className="hidden md:inline-block px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-[10px] font-bold border border-teal-100 shrink-0">
                {course.category.name}
              </span>
            )}
          </div>
        </div>

        {/* Right: Progress Meter, Certificate & Drawer Toggle */}
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          
          {/* Progress Pill Bar */}
          <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span className="text-[11px] text-slate-500 font-semibold">Progress</span>
            <div className="w-24 sm:w-28 h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-600 to-teal-400 rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-xs font-black text-teal-700">{progressPercent}%</span>
          </div>

          {/* Certificate Claim Button */}
          {progressPercent >= 100 ? (
            <Link
              to="/student/certificates"
              className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-slate-950 rounded-xl text-[11px] sm:text-xs font-black shadow-lg shadow-amber-500/20 hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden sm:inline">View certificates</span>
              <span className="sm:hidden">Certificate</span>
            </Link>
          ) : (
            <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-500 text-xs font-semibold">
              <Award className="w-3.5 h-3.5 text-slate-500" />
              <span>Certificate at 100%</span>
            </div>
          )}

          {/* Syllabus Drawer Toggle Button */}
          <button
            type="button"
            aria-expanded={sidebarOpen}
            aria-controls="course-curriculum-panel"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={`p-2 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold shrink-0 ${
              sidebarOpen
                ? 'bg-teal-50 text-teal-700 border border-teal-200'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
            }`}
            title="Toggle Course Syllabus Drawer"
            aria-label="Toggle Course Syllabus Drawer"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            <span className="hidden xl:inline">{sidebarOpen ? 'Hide Syllabus' : 'Curriculum'}</span>
          </button>
        </div>
      </header>

      {/* Progress / Sync Error Alert Banner */}
      {syncError && (
        <div
          role="alert"
          className="bg-rose-50 border-b border-rose-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 text-xs text-rose-800 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="truncate sm:whitespace-normal">{syncError}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncError(null)}
            aria-label="Dismiss alert"
            className="p-1 rounded-lg hover:bg-rose-900/80 text-rose-300 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. MAIN CLASSROOM WORKSPACE                                    */}
      {/* ============================================================== */}
      <div className="flex-1 flex flex-col lg:flex-row relative min-w-0 max-w-[1920px] w-full mx-auto">
        
        {/* Left Column: Video Theater & Lecture Workspace */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#f3f6fb]">
          
          {/* Cinema Theater Stage */}
          <div className="w-auto mx-3 mt-3 sm:mx-6 sm:mt-5 lg:mx-9 rounded-2xl bg-[#030711] flex items-center justify-center aspect-video max-h-[min(68vh,780px)] min-h-[220px] sm:min-h-[320px] lg:min-h-[420px] relative overflow-hidden border border-slate-300 shadow-[0_18px_48px_rgba(15,23,42,0.16)]">
            
            {/* Ambient Background Glow behind Video */}
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,rgba(13,148,136,0.13),transparent_58%)] pointer-events-none" />

            {currentLesson?.lesson_type === 'quiz' ? (
              <div className="text-center p-8 space-y-4 max-w-lg mx-auto z-10">
                <div className="w-16 h-16 rounded-2xl bg-teal-700/30 text-teal-400 border border-teal-600/30 flex items-center justify-center mx-auto shadow-xl">
                  <HelpCircle className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-teal-600/20 text-teal-300 text-[10px] font-bold uppercase tracking-wider">
                    Knowledge Assessment
                  </span>
                  <h3 className="text-xl font-bold text-white">{currentLesson.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Test your understanding of the concepts covered in this module. Instant evaluation and certificates.
                  </p>
                </div>
                <Link
                  to="/student/quiz"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-lg shadow-teal-700/30 transition-all cursor-pointer"
                >
                  <span>Start Knowledge Assessment</span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
            ) : isPdf && pdfUrl ? (
              <div className="w-full h-full flex flex-col bg-slate-900 z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-slate-800/90 border-b border-slate-700 text-xs shrink-0">
                  <div className="flex items-center gap-2 text-rose-400 font-bold truncate min-w-0">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span className="truncate">PDF Document: {currentLesson?.title}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Fullscreen</span>
                    </a>
                    <a
                      href={pdfUrl}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold flex items-center gap-1.5 transition-colors shadow-sm"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </a>
                  </div>
                </div>
                <iframe
                  src={pdfUrl}
                  className="w-full flex-1 border-0 bg-slate-800"
                  title={currentLesson?.title || 'PDF Document'}
                />
              </div>
            ) : isPpt && pptUrl ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 to-slate-950 p-8 text-center space-y-4 z-10">
                <div className="w-20 h-20 rounded-3xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto shadow-2xl">
                  <Presentation className="w-10 h-10" />
                </div>
                <div className="max-w-md space-y-2">
                  <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold uppercase tracking-wider">
                    PowerPoint Presentation (.pptx)
                  </span>
                  <h3 className="text-xl font-bold text-white">{currentLesson?.title}</h3>
                  <p className="text-xs text-slate-400">
                    Review and download the comprehensive lecture slide deck prepared for this module.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <a
                    href={pptUrl}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-lg flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Slide Deck (.pptx)</span>
                  </a>
                  <a
                    href={`https://docs.google.com/viewer?url=${encodeURIComponent(pptUrl.startsWith('http') ? pptUrl : window.location.origin + pptUrl)}&embedded=true`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-2 transition-all border border-slate-700"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>View Online Slides</span>
                  </a>
                </div>
              </div>
            ) : videoData.isEmbed ? (
              <iframe
                ref={iframeRef}
                key={videoData.src}
                src={videoData.src}
                title={currentLesson?.title || 'Lecture Video'}
                className="w-full h-full border-0 z-10"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                onLoad={() => {
                  const win = iframeRef.current?.contentWindow;
                  if (win && videoData.src.includes('youtube.com')) {
                    win.postMessage(JSON.stringify({ event: 'listening' }), '*');
                    win.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: ['onStateChange'] }), '*');
                  }
                }}
              />
            ) : currentLesson?.video_url ? (
              videoError ? (
                <div className="p-8 text-center space-y-3 z-10 max-w-md mx-auto">
                  <div className="w-14 h-14 rounded-2xl bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
                    <X className="w-7 h-7" />
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white">Unable to Load Lecture Video</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{videoError}</p>
                  <p className="text-[11px] font-mono text-slate-400 break-all bg-slate-900/80 px-3 py-1.5 rounded-lg border border-slate-800">
                    {currentLesson.video_url}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setVideoError(null);
                      setVideoRetryKey((k) => k + 1);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry Video</span>
                  </button>
                </div>
              ) : (
                <video
                  ref={videoRef}
                  key={`${currentLesson.video_url}-${videoRetryKey}`}
                  src={currentLesson.video_url}
                  controls
                  controlsList="nodownload"
                  onContextMenu={(e) => e.preventDefault()}
                  autoPlay
                  playsInline
                  preload="metadata"
                  onLoadedMetadata={(e) => {
                    setVideoError(null);
                    const d = e.currentTarget.duration;
                    if (Number.isFinite(d) && d > 0 && currentLesson?.id) {
                      const rounded = Math.round(d);
                      setDetectedDurations((prev) => ({ ...prev, [currentLesson.id]: rounded }));
                      watchBufferRef.current.duration = rounded;
                      if (!currentLesson.duration_seconds) {
                        void api.trackLessonWatch({ lesson_id: currentLesson.id, duration_seconds: rounded });
                      }
                      const resumePos = savedPositionsRef.current[currentLesson.id] || 0;
                      if (resumePos > 2 && resumePos < d - 3 && !completedRef.current.has(currentLesson.id)) {
                        e.currentTarget.currentTime = resumePos;
                      }
                    }
                  }}
                  onPlay={() => {
                    lastVideoTickAtRef.current = Date.now();
                  }}
                  onTimeUpdate={(e) => {
                    const now = Date.now();
                    if (lastVideoTickAtRef.current !== null && !e.currentTarget.paused && !e.currentTarget.ended) {
                      const elapsed = (now - lastVideoTickAtRef.current) / 1000;
                      if (elapsed > 0 && elapsed <= 5) {
                        watchBufferRef.current.seconds += elapsed;
                        const lessonId = currentLesson?.id;
                        if (lessonId) setWatchedSecondsByLesson((prev) => ({ ...prev, [lessonId]: (prev[lessonId] || 0) + elapsed }));
                      }
                    }
                    lastVideoTickAtRef.current = now;
                    watchBufferRef.current.lastPos = Math.floor(e.currentTarget.currentTime || 0);
                  }}
                  onPause={() => {
                    lastVideoTickAtRef.current = null;
                    void flushWatchProgress();
                  }}
                  onError={() => {
                    setVideoError(
                      'The video file could not be loaded from the server or its format is unsupported by this browser. Re-upload an H.264 MP4/WebM file in Admin Course Edit if the file is missing.'
                    );
                  }}
                  onEnded={() => {
                    lastVideoTickAtRef.current = null;
                    void flushWatchProgress();
                    void handleVideoEnded();
                  }}
                  className="w-full h-full object-contain select-none z-10"
                  poster={course.thumbnail}
                >
                  Your browser does not support HTML5 video.
                </video>
              )
            ) : (
              <div className="p-8 text-center space-y-3 z-10">
                <FileText className="w-12 h-12 text-slate-500 mx-auto" />
                <h3 className="text-lg font-bold text-white">{currentLesson?.title}</h3>
                <p className="text-xs text-slate-400 max-w-lg mx-auto">
                  {currentLesson?.content || currentLesson?.description || 'Text lecture material available below.'}
                </p>
              </div>
            )}

            {/* Countdown Overlay when Video Ends */}
            {autoAdvanceCountdown !== null && nextLesson && (
              <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-20 animate-fadeIn">
                <div className="w-14 h-14 rounded-full border-4 border-teal-600 border-t-transparent animate-spin mb-3"></div>
                <div className="flex items-center gap-2 text-teal-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Lecture Completed!</span>
                </div>
                <h4 className="text-lg sm:text-xl font-black text-white max-w-md">
                  Next: {nextLesson.title}
                </h4>
                <p className="text-xs text-slate-300 mt-1 mb-5">
                  Opening next video automatically in <span className="font-bold text-teal-400 text-sm px-2 py-0.5 rounded-md bg-teal-600/20">{autoAdvanceCountdown}s</span>
                </p>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
                      setAutoAdvanceCountdown(null);
                      handleLessonSelect(nextLesson);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-lg flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Watch Next Now</span>
                  </button>
                  <button
                    onClick={() => {
                      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
                      setAutoAdvanceCountdown(null);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-all border border-slate-700 cursor-pointer"
                  >
                    Cancel Auto-Play
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Action Control Strip */}
          <div className="px-4 sm:px-7 lg:px-10 py-7 sm:py-8 bg-white border-y border-slate-200 shadow-sm flex flex-col 2xl:flex-row 2xl:items-center 2xl:justify-between gap-5">
            
            {/* Title & Status Badges */}
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {currentLesson?.is_preview && (
                  <span className="px-2 py-0.5 rounded-full bg-teal-600/20 text-teal-300 border border-teal-600/30 text-[10px] font-bold">
                    Free Preview
                  </span>
                )}
                <span className="text-[11px] text-teal-700 font-extrabold uppercase tracking-wider">
                  {isPpt ? 'PowerPoint Presentation' : isPdf ? 'PDF Reading Document' : (currentLesson?.lesson_type || 'Video')} Lecture
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold">
                  <ShieldCheck className="w-3 h-3 text-teal-400" />
                  <span>Classroom playback</span>
                </span>
                {isCurrentCompleted && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Completed</span>
                  </span>
                )}
              </div>
              
              <h2 className="text-2xl sm:text-[32px] font-extrabold text-slate-950 tracking-tight leading-tight">
                {currentLesson?.title || 'Lesson Overview'}
              </h2>
              
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>
                  Lecture duration:{' '}
                  {currentLesson
                    ? formatClockDuration(detectedDurations[currentLesson.id] ?? currentLesson.duration_seconds)
                    : '0:00'}
                </span>
              </p>
            </div>

            {/* Navigation and Completion Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Autoplay Switch Toggle */}
              <button
                onClick={toggleAutoPlay}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${
                  autoPlayNext
                    ? 'bg-teal-700/20 text-teal-300 border-teal-600/40 shadow-xs'
                    : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                }`}
                title="Automatically advance to the next video when this one completes"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Autoplay Next: {autoPlayNext ? 'ON' : 'OFF'}</span>
              </button>

              {/* Previous Lecture Button */}
              {prevLesson && (
                <button
                  onClick={() => handleLessonSelect(prevLesson)}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all border border-slate-200 shadow-sm cursor-pointer"
                  title={`Previous Lecture: ${prevLesson.title}`}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Previous</span>
                </button>
              )}

              {/* Complete & Next Button */}
              {(() => {
                const isVideoLesson = Boolean(currentLesson?.video_url && !isPdf && !isPpt);
                const duration = Number(detectedDurations[currentLesson?.id || 0] ?? currentLesson?.duration_seconds ?? 0);
                const watched = Number(watchedSecondsByLesson[currentLesson?.id || 0] || 0);
                const required = duration > 0 ? Math.ceil(duration * 0.9) : 0;
                const canComplete = !isVideoLesson || (required > 0 && watched >= required);
                const remaining = Math.max(0, required - Math.floor(watched));
                return (
                  <div className="flex flex-col items-end gap-1">
                    <button
                      onClick={() => handleMarkComplete(true)}
                      disabled={!isCurrentCompleted && !canComplete}
                      title={!canComplete ? "Watch at least 90% of this video to complete the lesson." : undefined}
                      className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-md ${!isCurrentCompleted && !canComplete ? 'cursor-not-allowed bg-slate-300 text-slate-600 shadow-none' : 'cursor-pointer bg-teal-700 hover:bg-teal-600 text-white'}`}
                    >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isCurrentCompleted 
                    ? (nextLesson ? 'Next Lecture' : 'Completed') 
                    : (nextLesson ? 'Mark as Complete & Next' : 'Complete Course')}
                </span>
                {nextLesson && <ChevronRight className="w-4 h-4" />}
                    </button>
                    {!isCurrentCompleted && isVideoLesson && (
                      <span className="text-[10px] text-slate-500">
                        {required > 0 ? (canComplete ? '90% watch requirement reached' : `Watch ${formatClockDuration(remaining)} more (${Math.min(100, Math.floor((watched / required) * 90))}% of required time)`) : 'Loading video duration…'}
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Interactive Classroom Tabs */}
          <div className="m-4 sm:mx-7 sm:mb-7 lg:mx-10 lg:mb-10 lg:mt-5 p-5 sm:p-7 space-y-6 max-w-6xl w-auto bg-white border border-slate-200 rounded-2xl shadow-sm">
            <div role="tablist" aria-label="Lesson information" className="flex items-center gap-6 sm:gap-8 border-b border-slate-200 text-sm font-semibold overflow-x-auto whitespace-nowrap">
              <button
                role="tab" aria-selected={activeTab === 'overview'} tabIndex={activeTab === 'overview' ? 0 : -1} onClick={() => setActiveTab('overview')}
                className={`pb-3 transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'overview'
                    ? 'text-teal-700 border-b-2 border-teal-600 font-bold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Overview & Summary
              </button>
              <button
                role="tab" aria-selected={activeTab === 'notes'} tabIndex={activeTab === 'notes' ? 0 : -1} onClick={() => setActiveTab('notes')}
                className={`pb-3 transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'notes'
                    ? 'text-teal-700 border-b-2 border-teal-600 font-bold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Resources & Downloads
              </button>
              <button
                role="tab" aria-selected={activeTab === 'discussion'} tabIndex={activeTab === 'discussion' ? 0 : -1} onClick={() => setActiveTab('discussion')}
                className={`pb-3 transition-colors cursor-pointer shrink-0 ${
                  activeTab === 'discussion'
                    ? 'text-teal-700 border-b-2 border-teal-600 font-bold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                Student Q&A
              </button>
            </div>

            {activeTab === 'overview' && (
              <div className="text-sm text-slate-600 space-y-4 leading-7 max-w-4xl">
                <p>{currentLesson?.description || course.description}</p>
                {currentLesson?.content && (
                  <div className="p-5 sm:p-6 rounded-2xl bg-slate-50 border border-slate-200 whitespace-pre-line text-slate-700 leading-7">
                    {currentLesson.content}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'notes' && (
              <div className="space-y-3 max-w-md">
                {currentLesson?.attachment_url && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {isPpt ? (
                        <Presentation className="w-5 h-5 text-amber-400 shrink-0" />
                      ) : isPdf ? (
                        <FileText className="w-5 h-5 text-rose-400 shrink-0" />
                      ) : (
                        <Paperclip className="w-5 h-5 text-teal-400 shrink-0" />
                      )}
                      <div>
                        <p className="text-xs font-bold text-slate-900 truncate max-w-[220px]">
                          {currentLesson.attachment_url.split('/').pop() || 'Lesson Resource'}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {isPpt ? 'PowerPoint Presentation Deck (.pptx)' : isPdf ? 'PDF Reference Document' : 'Supplementary Asset'}
                        </p>
                      </div>
                    </div>
                    <a
                      href={currentLesson.attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      className="p-2 text-slate-500 hover:text-teal-700 rounded-lg hover:bg-slate-200 transition-colors"
                      title="Download Resource"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-teal-50 border border-teal-200 flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-teal-50 text-teal-700 border border-teal-100 shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Lesson playback</p>
                    <p className="text-[10px] text-slate-600">Use the classroom player to view this lesson content.</p>
                  </div>
                </div>

                {!currentLesson?.attachment_url && (
                  <p className="text-xs text-slate-500 italic">No supplementary files attached to this lecture.</p>
                )}
              </div>
            )}

            {activeTab === 'discussion' && (
              <div className="w-full max-w-4xl space-y-5">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><MessageSquare className="h-5 w-5" /></span>
                    <div><h4 className="text-sm font-bold text-slate-900">Have a question about this lecture?</h4><p className="mt-1 text-xs text-slate-500">Ask your instructor or course staff. Your question is visible to the teaching team and you.</p></div>
                  </div>
                  {qnaError && <p role="alert" className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{qnaError}</p>}
                  <div className="grid gap-3">
                    <input value={questionTitle} onChange={e => setQuestionTitle(e.target.value)} maxLength={220} placeholder="Question title" className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10" />
                    <textarea value={questionBody} onChange={e => setQuestionBody(e.target.value)} rows={3} placeholder="Describe what you need help understanding..." className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/10" />
                    <div className="flex justify-end"><button type="button" onClick={() => void submitLessonQuestion()} disabled={questionSubmitting || !questionTitle.trim() || !questionBody.trim()} className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">{questionSubmitting ? 'Submitting...' : 'Post question'} <Send className="h-3.5 w-3.5" /></button></div>
                  </div>
                </section>
                <section className="space-y-3">
                  <div className="flex items-center justify-between"><h4 className="text-sm font-bold text-slate-900">Lesson discussions</h4><span className="text-xs text-slate-400">{lessonQuestions.length} question{lessonQuestions.length === 1 ? '' : 's'}</span></div>
                  {qnaLoading ? <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">Loading discussions...</div> : lessonQuestions.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center"><MessageSquare className="mx-auto h-7 w-7 text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-700">No questions yet</p><p className="mt-1 text-xs text-slate-500">Be the first to ask about this lesson.</p></div> : lessonQuestions.map((item: any) => (
                    <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2"><h5 className="text-sm font-bold text-slate-900">{item.subject}</h5><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize ${item.status === 'resolved' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>{String(item.status || 'open').replace('_', ' ')}</span></div>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{item.description}</p>
                      <p className="mt-2 text-[10px] text-slate-400">Asked {item.created_at ? new Date(item.created_at).toLocaleString() : ''}</p>
                      <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                        {(item.replies || []).filter((reply: any) => !reply.is_internal_note).map((reply: any) => <div key={reply.id} className="rounded-xl bg-slate-50 p-3"><div className="flex items-center justify-between gap-2"><span className="text-xs font-bold text-slate-800">{reply.author_name || 'Discussion participant'}</span><span className="text-[10px] text-slate-400">{reply.author_role || 'Student'}</span></div><p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{reply.message}</p></div>)}
                      </div>
                      {!['resolved', 'closed'].includes(item.status) && <div className="mt-3 flex gap-2"><input value={replyDrafts[item.id] || ''} onChange={e => setReplyDrafts(prev => ({ ...prev, [item.id]: e.target.value }))} placeholder="Write a follow-up..." className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-teal-500" /><button type="button" disabled={replyingId === item.id || !(replyDrafts[item.id] || '').trim()} onClick={() => void submitLessonReply(item.id)} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{replyingId === item.id ? 'Sending...' : 'Reply'} <Send className="h-3 w-3" /></button></div>}
                    </article>
                  ))}
                </section>
              </div>
            )}
          </div>
        </div>

        {/* ============================================================== */}
        {/* 3. RIGHT CURRICULUM DRAWER / SIDEBAR                           */}
        {/* ============================================================== */}
        {sidebarOpen && (
          <>
            <div
              className="fixed inset-0 top-14 sm:top-16 bg-black/65 backdrop-blur-xs z-30 lg:hidden"
              onClick={() => setSidebarOpen(false)}
              aria-hidden="true"
            />
            <aside id="course-curriculum-panel" aria-label="Course curriculum" className="fixed inset-y-0 right-0 top-14 sm:top-16 z-40 w-[90vw] max-w-[410px] lg:static lg:inset-auto lg:top-auto lg:z-20 lg:w-[360px] xl:w-[390px] 2xl:w-[420px] bg-white border-l border-slate-200 flex flex-col shrink-0 overflow-y-auto shadow-2xl lg:shadow-none">
              
              {/* Header with Accurate Course Progress */}
              <div className="p-4 sm:p-6 border-b border-slate-200 space-y-4 bg-white">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
                    Course Curriculum
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-100">
                      {completedCount} / {totalCount} Done
                    </span>
                    <button
                      type="button"
                      onClick={() => setSidebarOpen(false)}
                      aria-label="Close course curriculum"
                      className="lg:hidden p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>{completedCount} of {totalCount} Completed</span>
                  <span className="font-black text-teal-400">{progressPercent}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-teal-600 to-teal-400 rounded-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Sections Accordion List */}
            <div className="p-3 sm:p-5 space-y-3">
              <label className="relative block">
                <span className="sr-only">Search course curriculum</span>
                <input
                  type="search"
                  value={curriculumSearch}
                  onChange={(event) => setCurriculumSearch(event.target.value)}
                  placeholder="Find a lesson or section..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10"
                />
              </label>
              {course.sections?.filter((section) => !curriculumSearch.trim() || section.title.toLowerCase().includes(curriculumSearch.toLowerCase()) || (section.lessons || []).some((lesson) => lesson.title.toLowerCase().includes(curriculumSearch.toLowerCase()))).map((section, sIdx) => {
                const isSectionOpen = openSections[section.id] ?? true;
                const secLessons = section.lessons || [];
                const secCompletedCount = secLessons.filter(l => completedLessons.has(l.id)).length;
                const isSecComplete = secLessons.length > 0 && secCompletedCount === secLessons.length;

                return (
                  <div key={section.id} className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm">
                    
                    {/* Section Accordion Trigger */}
                    <button
                      onClick={() => setOpenSections(prev => ({ ...prev, [section.id]: !isSectionOpen }))}
                      className="w-full flex items-center justify-between p-4 bg-slate-50/80 hover:bg-slate-100 transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600"
                    >
                      <div className="pr-2 min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-[10px] uppercase font-bold text-teal-700 tracking-wider">
                            Section {sIdx + 1}
                          </span>
                          {isSecComplete && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                              Completed
                            </span>
                          )}
                        </div>
                        <h4 className="text-xs font-bold text-slate-800 truncate">
                          {section.title}
                        </h4>
                        <span className="text-[10px] text-slate-400">
                          {secLessons.length} lectures • {secCompletedCount}/{secLessons.length} done
                        </span>
                      </div>
                      <div className="text-slate-400 shrink-0">
                        {isSectionOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </button>

                    {/* Section Lessons List */}
                    {isSectionOpen && (
                      <div className="p-2 space-y-1 bg-white">
                        {secLessons.map((lesson) => {
                          const isActive = currentLesson?.id === lesson.id;
                          const isDone = completedLessons.has(lesson.id);
                          const isUnlocked = isLessonUnlocked(lesson.id);
                          const isLesPdf = lesson.lesson_type === 'pdf' || (lesson.attachment_url || '').toLowerCase().endsWith('.pdf');
                          const isLesPpt = lesson.lesson_type === 'ppt' || Boolean((lesson.attachment_url || '').toLowerCase().match(/\.(ppt|pptx)$/));

                          return (
                            <button
                              key={lesson.id}
                              onClick={() => handleLessonSelect(lesson)}
                              className={`w-full flex items-center justify-between p-3 rounded-xl text-xs text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-600 ${
                                isActive
                                  ? 'bg-teal-700 text-white font-bold shadow-lg shadow-teal-700/30 ring-1 ring-teal-400/50'
                                  : isDone
                                  ? 'text-slate-600 hover:bg-slate-100'
                                  : isUnlocked
                                  ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                                  : 'text-slate-400 bg-slate-50 hover:bg-slate-100 cursor-not-allowed opacity-75'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 truncate pr-2 min-w-0">
                                {isDone ? (
                                  <CheckCircle2 className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-emerald-400'}`} />
                                ) : !isUnlocked ? (
                                  <Lock className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                                ) : isLesPdf ? (
                                  <FileText className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-rose-400'}`} />
                                ) : isLesPpt ? (
                                  <Presentation className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-amber-400'}`} />
                                ) : lesson.lesson_type === 'quiz' ? (
                                  <HelpCircle className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-teal-400'}`} />
                                ) : (
                                  <Play className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white fill-white' : 'opacity-70'}`} />
                                )}

                                <span className="truncate">{lesson.title}</span>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {lesson.is_preview && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-700 font-bold border border-teal-200">
                                    Preview
                                  </span>
                                )}
                                {!isUnlocked && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 font-bold flex items-center gap-0.5">
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>Locked</span>
                                  </span>
                                )}
                                <span className="text-[10px] opacity-70 font-mono">
                                  {formatClockDuration(detectedDurations[lesson.id] ?? lesson.duration_seconds)}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            </aside>
          </>
        )}
      </div>

      {/* Floating Locked Lesson Alert */}
      {lockedToast && (
        <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-50 bg-slate-900 border border-amber-500/50 text-amber-300 px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-xs font-semibold sm:max-w-md lms-slide-in">
          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="flex-1">{lockedToast}</span>
          <button onClick={() => setLockedToast(null)} className="p-1 hover:text-white cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Course Completion Modal */}
      {showCompletionModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-completion-title"
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            ref={completionModalRef}
            className="bg-slate-900 border border-teal-600/40 rounded-3xl p-6 sm:p-8 max-w-md w-full text-center space-y-4 shadow-2xl outline-none"
          >
            <div className="w-16 h-16 rounded-2xl bg-teal-600/20 text-teal-400 border border-teal-600/30 flex items-center justify-center mx-auto shadow-lg">
              <Award className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 id="course-completion-title" className="text-xl font-black text-white">Course Completed! 🎉</h3>
              <p className="text-xs text-slate-400">
                Congratulations! You have completed all modules and lectures for <strong className="text-white">{course.title}</strong>. Your certificate has been submitted for administrator accreditation.
              </p>
            </div>
            <div className="pt-2 flex flex-col gap-2">
              <Link
                to="/student/certificates"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-700 to-teal-600 hover:from-teal-600 hover:to-teal-500 text-white text-xs font-bold shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>View Certificate Status</span>
              </Link>
              <button
                onClick={() => setShowCompletionModal(false)}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-all border border-slate-700 cursor-pointer"
              >
                Back to Classroom
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
