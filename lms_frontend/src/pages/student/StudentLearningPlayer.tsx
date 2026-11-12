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
  Maximize2
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseLesson, Enrollment } from '../../types';

export const StudentLearningPlayer: React.FC = () => {
  const { lesson_id } = useParams<{ lesson_id: string }>();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [currentLesson, setCurrentLesson] = useState<CourseLesson | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'notes' | 'discussion'>('overview');
  const [loading, setLoading] = useState(true);
  const [completedLessons, setCompletedLessons] = useState<Set<number>>(new Set());

  useEffect(() => {
    const load = async () => {
      try {
        const [courses, enrollments] = await Promise.all([
          api.getCourses(),
          api.getEnrollments(),
        ]);

        let matchedCourse: Course | null = null;
        let matchedLesson: CourseLesson | null = null;
        const initialCompleted = new Set<number>();

        // search across courses for the lesson_id
        for (const c of courses) {
          if (c.sections) {
            for (const s of c.sections) {
              for (const l of s.lessons) {
                if (l.is_completed) initialCompleted.add(l.id);
                if (lesson_id && l.id === Number(lesson_id)) {
                  matchedLesson = l;
                  matchedCourse = c;
                }
              }
            }
          }
        }

        if (!matchedCourse && courses.length > 0) {
          matchedCourse = courses[0];
          matchedLesson = matchedCourse.sections?.[0]?.lessons?.[0] || null;
        }

        const enr = enrollments.find(e => e.course_id === matchedCourse?.id) || enrollments[0];

        setCourse(matchedCourse);
        setCurrentLesson(matchedLesson);
        setEnrollment(enr || null);
        setCompletedLessons(initialCompleted);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [lesson_id]);

  const handleLessonSelect = (lesson: CourseLesson) => {
    setCurrentLesson(lesson);
    navigate(`/student/learning/${lesson.id}`);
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
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  const isCurrentCompleted = currentLesson ? completedLessons.has(currentLesson.id) : false;
  const progressPercent = enrollment ? enrollment.progress_percentage : 40;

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
          
          <div className="w-full bg-black flex items-center justify-center aspect-video max-h-[65vh] relative">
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
                <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60">
                  <h4 className="font-bold text-white mb-1">Architecture Implementation Tip</h4>
                  <p className="text-slate-400 text-[11px]">
                    Configure Django simple JWT rotation in <code>settings.py</code> to ensure refresh tokens are renewed upon every exchange.
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'notes' && (
              <div className="space-y-3 max-w-md">
                <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="w-4 h-4 text-indigo-400" />
                    <div>
                      <p className="text-xs font-bold text-white">Lesson-Source-Files.zip</p>
                      <p className="text-[10px] text-slate-400">12.4 MB • Code assets</p>
                    </div>
                  </div>
                  <button className="p-2 text-slate-400 hover:text-white">
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'discussion' && (
              <div className="space-y-4 max-w-2xl">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                    A
                  </div>
                  <div className="flex-1 bg-slate-800/80 p-3.5 rounded-2xl border border-slate-700 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">Alex Morgan</span>
                      <span className="text-[10px] text-slate-400">Just now</span>
                    </div>
                    <p className="text-xs text-slate-300">
                      Does the Django backend support automatic PostgreSQL connection pooling?
                    </p>
                  </div>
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
