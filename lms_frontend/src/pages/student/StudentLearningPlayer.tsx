import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  CheckCircle2, 
  ChevronRight, 
  Download, 
  FileText, 
  Award, 
  HelpCircle, 
  Play, 
  Menu, 
  X, 
  Volume2, 
  Maximize2,
  Presentation,
  ExternalLink,
  Paperclip
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseLesson, Enrollment } from '../../types';

function getEmbedUrl(url?: string): { isEmbed: boolean; src: string } {
  if (!url) return { isEmbed: false, src: '' };
  const ytMatch = url.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i);
  if (ytMatch && ytMatch[1]) {
    return { isEmbed: true, src: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1` };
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

  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [currentLesson, setCurrentLesson] = useState<CourseLesson | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'notes' | 'discussion'>('overview');
  const [loading, setLoading] = useState(true);
  const [completedLessons, setCompletedLessons] = useState<Set<number>>(new Set());

  const targetLessonId = lesson_id || lessonId;
  const targetCourseId = courseId;

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      try {
        setLoading(true);
        let matchedCourse: Course | null = null;
        let matchedLesson: CourseLesson | null = null;
        const initialCompleted = new Set<number>();

        // If targetCourseId is given, fetch fresh course directly
        if (targetCourseId) {
          matchedCourse = await api.getCourseById(targetCourseId);
          const enrCheck = await api.checkEnrollment(targetCourseId);
          if (enrCheck.is_enrolled && enrCheck.enrollment) {
            setEnrollment(enrCheck.enrollment);
          } else {
            const allEnr = await api.getEnrollments();
            const foundEnr = allEnr.find(e => e.course_id === Number(targetCourseId) || e.course?.id === Number(targetCourseId));
            setEnrollment(foundEnr || null);
          }
        } else {
          // If no courseId in URL, fetch enrollments and courses
          const [courses, enrollments] = await Promise.all([
            api.getCourses(),
            api.getEnrollments(),
          ]);

          for (const c of courses) {
            if (c.sections) {
              for (const s of c.sections) {
                for (const l of s.lessons) {
                  if (l.is_completed) initialCompleted.add(l.id);
                  if (targetLessonId && l.id === Number(targetLessonId)) {
                    matchedLesson = l;
                    matchedCourse = c;
                  }
                }
              }
            }
          }

          if (!matchedCourse && courses.length > 0) {
            matchedCourse = courses[0];
          }

          if (matchedCourse) {
            const foundEnr = enrollments.find(e => e.course_id === matchedCourse?.id || e.course?.id === matchedCourse?.id);
            setEnrollment(foundEnr || enrollments[0] || null);
          }
        }

        // Find lesson in matchedCourse
        if (matchedCourse && matchedCourse.sections) {
          for (const s of matchedCourse.sections) {
            for (const l of s.lessons) {
              if (l.is_completed) initialCompleted.add(l.id);
              if (targetLessonId && l.id === Number(targetLessonId)) {
                matchedLesson = l;
              }
            }
          }

          // If no lesson specified or not found, select first lesson of first section
          if (!matchedLesson && matchedCourse.sections.length > 0 && matchedCourse.sections[0].lessons.length > 0) {
            matchedLesson = matchedCourse.sections[0].lessons[0];
          }
        }

        if (isMounted) {
          setCourse(matchedCourse);
          setCurrentLesson(matchedLesson);
          setCompletedLessons(initialCompleted);
        }
      } catch (err) {
        console.error('Failed to load learning player:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    load();

    return () => {
      isMounted = false;
    };
  }, [targetLessonId, targetCourseId]);

  const handleLessonSelect = (lesson: CourseLesson) => {
    setCurrentLesson(lesson);
    if (course) {
      navigate(`/learn/${course.id}/lesson/${lesson.id}`);
    } else {
      navigate(`/student/learning/${lesson.id}`);
    }
  };

  const handleMarkComplete = async () => {
    if (!currentLesson || !enrollment) return;
    const nextCompleted = new Set(completedLessons);
    nextCompleted.add(currentLesson.id);
    setCompletedLessons(nextCompleted);

    await api.toggleLessonComplete(enrollment.id, currentLesson.id);

    // Navigate to next lesson if available
    if (course?.sections) {
      let foundCurrent = false;
      let nextLesson: CourseLesson | null = null;
      for (const s of course.sections) {
        for (const l of s.lessons) {
          if (foundCurrent) {
            nextLesson = l;
            break;
          }
          if (l.id === currentLesson.id) {
            foundCurrent = true;
          }
        }
        if (nextLesson) break;
      }
      if (nextLesson) {
        handleLessonSelect(nextLesson);
      }
    }
  };

  if (loading || !course) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
        <div className="text-center space-y-3">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500 mx-auto"></div>
          <p className="text-xs text-slate-400">Loading updated course curriculum & media...</p>
        </div>
      </div>
    );
  }

  const isCurrentCompleted = currentLesson ? completedLessons.has(currentLesson.id) : false;
  const progressPercent = enrollment ? Math.round(Number(enrollment.progress_percentage) || 0) : 0;
  const videoData = getEmbedUrl(currentLesson?.video_url);

  // Check media formats (Video, PDF, PPT)
  const isPdf = currentLesson?.lesson_type === 'pdf' || 
    Boolean(currentLesson?.attachment_url?.toLowerCase().endsWith('.pdf')) ||
    Boolean(currentLesson?.video_url?.toLowerCase().endsWith('.pdf'));

  const isPpt = currentLesson?.lesson_type === 'ppt' ||
    Boolean(currentLesson?.attachment_url?.toLowerCase().match(/\.(ppt|pptx|pps|odp)$/)) ||
    Boolean(currentLesson?.video_url?.toLowerCase().match(/\.(ppt|pptx|pps|odp)$/));

  const pdfUrl = currentLesson?.attachment_url?.toLowerCase().endsWith('.pdf')
    ? currentLesson.attachment_url
    : (currentLesson?.video_url?.toLowerCase().endsWith('.pdf') ? currentLesson.video_url : currentLesson?.attachment_url);

  const pptUrl = currentLesson?.attachment_url || currentLesson?.video_url || '';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Classroom Bar */}
      <header className="h-14 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between z-30 shrink-0">
        <div className="flex items-center gap-4">
          <Link
            to="/student/my-courses"
            className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">My Courses</span>
          </Link>
          <div className="h-4 w-px bg-slate-700 hidden sm:block"></div>
          <h1 className="text-xs sm:text-sm font-bold text-white truncate max-w-xs sm:max-w-md">
            {course.title}
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-3">
            <span className="text-[11px] text-slate-400 font-medium">Progress:</span>
            <div className="w-28 h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-indigo-500 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
            <span className="text-xs font-bold text-white">{progressPercent}%</span>
          </div>

          {progressPercent >= 100 && (
            <Link
              to="/student/certificates"
              className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Claim Certificate</span>
            </Link>
          )}

          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
            title="Toggle Syllabus Drawer"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Lesson Media & Content */}
        <div className="flex-1 flex flex-col overflow-y-auto bg-slate-900">
          
          <div className="w-full bg-black flex items-center justify-center aspect-video max-h-[65vh] relative overflow-hidden">
            {currentLesson?.lesson_type === 'quiz' ? (
              <div className="text-center p-8 space-y-4">
                <div className="w-16 h-16 rounded-full bg-indigo-600/30 text-indigo-400 flex items-center justify-center mx-auto">
                  <HelpCircle className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-white">{currentLesson.title}</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Test your mastery of the concepts covered in this module. Instant scoring and detailed explanations.
                </p>
                <Link
                  to="/student/quiz"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-lg"
                >
                  <span>Start Knowledge Assessment</span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
            ) : isPdf && pdfUrl ? (
              <div className="w-full h-full flex flex-col bg-slate-900">
                <div className="flex items-center justify-between px-4 py-2.5 bg-slate-800/90 border-b border-slate-700 text-xs shrink-0">
                  <div className="flex items-center gap-2 text-rose-400 font-bold truncate">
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
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-slate-900 to-slate-950 p-8 text-center space-y-4">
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
                key={videoData.src}
                src={videoData.src}
                title={currentLesson?.title || 'Lecture Video'}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : currentLesson?.video_url ? (
              <video
                key={currentLesson.video_url}
                controls
                autoPlay
                className="w-full h-full object-contain"
                poster={course.thumbnail}
              >
                <source src={currentLesson.video_url} type="video/mp4" />
                Your browser does not support HTML5 video.
              </video>
            ) : (
              <div className="p-8 text-center space-y-3">
                <FileText className="w-12 h-12 text-slate-500 mx-auto" />
                <h3 className="text-lg font-bold text-white">{currentLesson?.title}</h3>
                <p className="text-xs text-slate-400 max-w-lg mx-auto">
                  {currentLesson?.content || currentLesson?.description || 'Text lecture material available below.'}
                </p>
              </div>
            )}
          </div>

          {/* Action strip */}
          <div className="p-4 sm:p-6 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                {currentLesson?.is_preview && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                    Free Preview
                  </span>
                )}
                <span className="text-[11px] text-indigo-400 font-semibold uppercase tracking-wider">
                  {isPpt ? 'PowerPoint Presentation' : isPdf ? 'PDF Reading Document' : (currentLesson?.lesson_type || 'Video')} Lecture
                </span>
              </div>
              <h2 className="text-lg font-bold text-white">
                {currentLesson?.title || 'Lesson Overview'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Lecture duration: {currentLesson ? Math.round(currentLesson.duration_seconds / 60) : 10} minutes
              </p>
            </div>

            <button
              onClick={handleMarkComplete}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                isCurrentCompleted
                  ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isCurrentCompleted ? 'Completed' : 'Mark as Complete & Next'}</span>
            </button>
          </div>

          {/* Tabs */}
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex items-center gap-6 border-b border-slate-800 text-xs font-semibold">
              <button
                onClick={() => setActiveTab('overview')}
                className={`pb-3 transition-colors ${
                  activeTab === 'overview'
                    ? 'text-indigo-400 border-b-2 border-indigo-500 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Overview & Summary
              </button>
              <button
                onClick={() => setActiveTab('notes')}
                className={`pb-3 transition-colors ${
                  activeTab === 'notes'
                    ? 'text-indigo-400 border-b-2 border-indigo-500 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Resources & Downloads
              </button>
              <button
                onClick={() => setActiveTab('discussion')}
                className={`pb-3 transition-colors ${
                  activeTab === 'discussion'
                    ? 'text-indigo-400 border-b-2 border-indigo-500 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Student Q&A
              </button>
            </div>

            {activeTab === 'overview' && (
              <div className="text-xs text-slate-300 space-y-3 leading-relaxed max-w-3xl">
                <p>{currentLesson?.description || course.description}</p>
                {currentLesson?.content && (
                  <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60 whitespace-pre-line text-slate-300">
                    {currentLesson.content}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'notes' && (
              <div className="space-y-3 max-w-md">
                {currentLesson?.attachment_url && (
                  <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {isPpt ? (
                        <Presentation className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : isPdf ? (
                        <FileText className="w-4 h-4 text-rose-400 shrink-0" />
                      ) : (
                        <Paperclip className="w-4 h-4 text-indigo-400 shrink-0" />
                      )}
                      <div>
                        <p className="text-xs font-bold text-white truncate max-w-[200px]">
                          {currentLesson.attachment_url.split('/').pop() || 'Lesson Resource'}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {isPpt ? 'PowerPoint Presentation Deck (.pptx)' : isPdf ? 'PDF Reference Document' : 'Supplementary Asset'}
                        </p>
                      </div>
                    </div>
                    <a
                      href={currentLesson.attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      className="p-2 text-slate-400 hover:text-white"
                      title="Download Resource"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                )}
                {currentLesson?.video_url && !currentLesson.video_url.includes('youtube') && !currentLesson.video_url.includes('vimeo') && (
                  <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Play className="w-4 h-4 text-indigo-400 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-white truncate max-w-[200px]">
                          {currentLesson.video_url.split('/').pop() || 'Lecture Video'}
                        </p>
                        <p className="text-[10px] text-slate-400">Video File (.mp4)</p>
                      </div>
                    </div>
                    <a
                      href={currentLesson.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      className="p-2 text-slate-400 hover:text-white"
                      title="Download Video"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                )}
                {!currentLesson?.attachment_url && (!currentLesson?.video_url || currentLesson.video_url.includes('youtube') || currentLesson.video_url.includes('vimeo')) && (
                  <p className="text-xs text-slate-500 italic">No supplementary files attached to this lecture.</p>
                )}
              </div>
            )}

            {activeTab === 'discussion' && (
              <div className="space-y-4 max-w-2xl">
                <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700 space-y-2">
                  <h4 className="text-xs font-bold text-white">Have a question about this lecture?</h4>
                  <p className="text-[11px] text-slate-400">
                    Connect with the course instructor and your peers in the community forum.
                  </p>
                  <Link
                    to="/student/community"
                    className="inline-block text-xs font-bold text-indigo-400 hover:underline pt-1"
                  >
                    Open Course Community Discussion &rarr;
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Syllabus Drawer */}
        {sidebarOpen && (
          <aside className="w-80 bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 overflow-y-auto">
            <div className="p-4 border-b border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Course Curriculum
              </h3>
            </div>

            <div className="p-3 divide-y divide-slate-800">
              {course.sections?.map((section, sIdx) => (
                <div key={section.id} className="py-2.5">
                  <h4 className="text-xs font-bold text-slate-300 mb-2 px-2">
                    Section {sIdx + 1}: {section.title}
                  </h4>
                  <div className="space-y-1">
                    {section.lessons.map((lesson) => {
                      const isActive = currentLesson?.id === lesson.id;
                      const isDone = completedLessons.has(lesson.id);
                      const isLesPdf = lesson.lesson_type === 'pdf' || lesson.attachment_url?.toLowerCase().endsWith('.pdf');
                      const isLesPpt = lesson.lesson_type === 'ppt' || lesson.attachment_url?.toLowerCase().match(/\.(ppt|pptx)$/);

                      return (
                        <button
                          key={lesson.id}
                          onClick={() => handleLessonSelect(lesson)}
                          className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs text-left transition-colors ${
                            isActive
                              ? 'bg-indigo-600 text-white font-bold'
                              : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate pr-2">
                            {isDone ? (
                              <CheckCircle2 className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-emerald-500'}`} />
                            ) : isLesPdf ? (
                              <FileText className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-rose-400'}`} />
                            ) : isLesPpt ? (
                              <Presentation className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-amber-400'}`} />
                            ) : lesson.lesson_type === 'quiz' ? (
                              <HelpCircle className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-purple-400'}`} />
                            ) : (
                              <Play className="w-3.5 h-3.5 shrink-0 opacity-70" />
                            )}
                            <span className="truncate">{lesson.title}</span>
                          </div>
                          <span className="text-[10px] opacity-70 shrink-0">
                            {Math.round(lesson.duration_seconds / 60)}m
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
