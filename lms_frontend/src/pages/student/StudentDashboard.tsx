import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  BookOpen, 
  Award, 
  Video, 
  Clock, 
  ArrowRight, 
  CheckCircle2, 
  Sparkles,
  PlayCircle,
  TrendingUp,
  GraduationCap,
  Calendar,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { StudentDashboardData } from '../../types';
import { CourseCard } from '../../components/course/CourseCard';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchDashboard = async () => {
      try {
        setLoading(true);
        setError(null);
        const dashboardData = await api.getStudentDashboard();
        if (isMounted) {
          setData(dashboardData);
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err?.message || 'Failed to load student dashboard telemetry.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchDashboard();
    return () => {
      isMounted = false;
    };
  }, []);

  const stats = data?.stats || {
    total_enrolled: 0,
    in_progress: 0,
    completed: 0,
    certificates_count: 0,
    live_classes_count: 0,
    average_progress: 0,
    completed_lessons_count: 0,
    study_hours: 0,
  };

  const enrollments = data?.enrollments || [];
  const liveClasses = data?.upcoming_live_classes || [];
  const certificates = (data?.certificates || []).filter(c => c.status === 'approved' || c.status === 'issued');
  const recentCourse = data?.recent_course;

  // Resolve dynamic display name
  const studentFirstName = user?.first_name || data?.user?.first_name;
  const studentLastName = user?.last_name || data?.user?.last_name;
  const displayName = studentFirstName
    ? `${studentFirstName} ${studentLastName || ''}`.trim()
    : user?.username || data?.user?.username || 'Student';

  return (
    <div className="w-full space-y-6 sm:space-y-8 font-sans">
      {/* Dynamic Welcome Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 rounded-2xl sm:rounded-3xl p-5 sm:p-8 text-white shadow-xl shadow-emerald-950/10">
        <div className="max-w-3xl space-y-3 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-semibold backdrop-blur">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Student Learning Center</span>
          </div>

          <h1 className="text-xl sm:text-3xl font-black tracking-tight leading-tight">
            Welcome back, {displayName}!
          </h1>

          <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed font-normal">
            {stats.total_enrolled > 0
              ? `You are enrolled in ${stats.total_enrolled} program${stats.total_enrolled !== 1 ? 's' : ''} with an average completion rate of ${stats.average_progress}%. Keep going to unlock your verifiable credentials!`
              : 'Welcome to your personalized academy dashboard. Explore our catalog of expert-led courses to begin your learning journey!'}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            {recentCourse?.course && (
              <Link
                to={`/learn/${recentCourse.course.id}/lesson/${recentCourse.last_lesson_id || recentCourse.course.sections?.[0]?.lessons?.[0]?.id || 1}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-emerald-800 rounded-xl text-xs font-bold hover:bg-emerald-50 shadow-sm transition-all"
              >
                <PlayCircle className="w-4 h-4 text-emerald-600" />
                <span>Resume: {recentCourse.course.title}</span>
              </Link>
            )}

            <Link
              to="/courses"
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                recentCourse?.course
                  ? 'bg-emerald-900/60 hover:bg-emerald-900 text-white border border-emerald-400/30'
                  : 'bg-white text-emerald-800 hover:bg-emerald-50 shadow-sm'
              }`}
            >
              <span>Explore Catalog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Ambient background decoration */}
        <div className="absolute -right-12 -bottom-12 w-64 h-64 rounded-full bg-white/5 blur-2xl pointer-events-none" />
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs transition-all hover:shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">In Progress</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{stats.in_progress}</p>
          <span className="text-[11px] text-slate-400">Active coursework</span>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs transition-all hover:shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">Completed</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-100/70 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{stats.completed}</p>
          <span className="text-[11px] text-slate-400">100% finished</span>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs transition-all hover:shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">Certificates</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{certificates.length}</p>
          <span className="text-[11px] text-slate-400">Verified credentials</span>
        </div>

        <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs transition-all hover:shadow-xs min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 truncate">Live Sessions</span>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
              <Video className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{stats.live_classes_count}</p>
          <span className="text-[11px] text-slate-400">Registered workshops</span>
        </div>
      </div>

      {/* Secondary Dynamic Telemetry Bar */}
      {(stats.average_progress > 0 || stats.completed_lessons_count > 0 || stats.study_hours > 0) && (
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="text-slate-600">Average Completion Rate:</span>
            <strong className="text-slate-900 font-bold">{stats.average_progress}%</strong>
          </div>
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="text-slate-600">Lectures Finished:</span>
            <strong className="text-slate-900 font-bold">{stats.completed_lessons_count}</strong>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-teal-600 shrink-0" />
            <span className="text-slate-600">Classroom Time:</span>
            <strong className="text-slate-900 font-bold">{stats.study_hours} hrs</strong>
          </div>
          <Link
            to="/student/my-progress"
            className="text-xs font-bold text-emerald-600 hover:text-emerald-800 ml-auto flex items-center gap-1"
          >
            <span>View Detailed Analytics</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Continue Learning Jump-Back-In Card */}
      {recentCourse?.course && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs">
              <PlayCircle className="w-4 h-4" />
              <span>JUMP BACK IN</span>
            </div>
            <span className="text-xs text-slate-400">
              Last progress: {recentCourse.status === 'completed' || Number(recentCourse.progress_percentage) >= 100 ? 100 : Math.round(Number(recentCourse.progress_percentage) || 0)}%
            </span>
          </div>

          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1.5 max-w-xl">
              <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                {recentCourse.course.title}
              </h3>
              <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                {recentCourse.course.subtitle || recentCourse.course.description || 'Continue your lessons and complete your curriculum assessments.'}
              </p>
            </div>

            <Link
              to={`/learn/${recentCourse.course.id}/lesson/${recentCourse.last_lesson_id || recentCourse.course.sections?.[0]?.lessons?.[0]?.id || 1}`}
              className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-100 flex items-center gap-2 shrink-0 transition-all"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Continue Learning</span>
            </Link>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5 pt-2">
            <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
              <span>Course Progress</span>
              <span className="font-bold text-emerald-600">
                {recentCourse.status === 'completed' || Number(recentCourse.progress_percentage) >= 100 ? 100 : Math.round(Number(recentCourse.progress_percentage) || 0)}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-emerald-600 rounded-full transition-all duration-500"
                style={{ width: `${recentCourse.status === 'completed' || Number(recentCourse.progress_percentage) >= 100 ? 100 : Math.min(100, Math.max(0, Number(recentCourse.progress_percentage) || 0))}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Enrolled Courses Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">My Enrolled Courses</h2>
            <p className="text-xs text-slate-500">Pick up right where you left off</p>
          </div>
          <Link to="/courses" className="text-xs font-bold text-emerald-600 hover:text-emerald-800 shrink-0">
            Browse Catalog
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 bg-slate-100 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : enrollments.length === 0 ? (
          <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-3">
            <p className="text-xs text-slate-500">You haven't enrolled in any courses yet.</p>
            <Link
              to="/courses"
              className="inline-block px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors"
            >
              Browse Courses
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {enrollments
              .filter((enr) => Boolean(enr.course))
              .map((enr) => (
                <CourseCard
                  key={enr.id}
                  course={enr.course}
                  isEnrolled={true}
                  progress={enr.status === 'completed' || Number(enr.progress_percentage) >= 100 ? 100 : (Number(enr.progress_percentage) || 0)}
                />
              ))}
          </div>
        )}
      </div>

      {/* Upcoming Live Sessions Registered */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900">Registered Live Workshops</h2>
            <p className="text-xs text-slate-500">Direct access to upcoming instructor sessions</p>
          </div>
          <Link
            to="/student/live-classes"
            className="text-xs font-bold text-emerald-600 hover:text-emerald-800 shrink-0"
          >
            All Live Classes
          </Link>
        </div>

        {liveClasses.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 border border-slate-200 text-center space-y-2">
            <p className="text-xs text-slate-500">You have no upcoming registered live workshops.</p>
            <Link
              to="/student/live-classes"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-800"
            >
              <span>Explore live class schedule</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {liveClasses.map((lc) => (
              <div
                key={lc.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 uppercase border border-emerald-200">
                    {lc.meeting_provider}
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm mt-1">{lc.title}</h4>
                  <p className="text-xs text-slate-500">{lc.course_title}</p>
                  <p className="text-[11px] text-slate-400 mt-2 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>Scheduled: {new Date(lc.scheduled_start).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await api.joinLiveClass(lc.id);
                      const url = res?.join_url || lc.meeting_url;
                      if (url) window.open(url, '_blank', 'noopener,noreferrer');
                    } catch {
                      if (lc.meeting_url) window.open(lc.meeting_url, '_blank', 'noopener,noreferrer');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-sm shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>Join Call</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Earned Certificates Preview (if available) */}
      {certificates.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Earned Credentials</h2>
              <p className="text-xs text-slate-500">Your verifiable graduation certifications</p>
            </div>
            <Link
              to="/student/certificates"
              className="text-xs font-bold text-emerald-600 hover:text-emerald-800"
            >
              View All Certificates ({certificates.length})
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {certificates.map((cert) => (
              <div
                key={cert.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Award className="w-4 h-4" />
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">{cert.course_title}</h4>
                  <p className="text-[11px] text-slate-400">
                    Serial: <span className="font-mono text-slate-600">{cert.certificate_number}</span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Issued: {cert.issue_date ? new Date(cert.issue_date).toLocaleDateString() : 'Issued'}
                  </p>
                </div>

                <Link
                  to="/student/certificates"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-800"
                >
                  <span>View & Download</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
