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
  ExternalLink,
  AlertCircle,
  Compass,
  Star,
  MessageSquare,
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
        if (isMounted) setData(dashboardData);
      } catch (err: any) {
        if (isMounted) setError(err?.message || 'Unable to load your dashboard right now.');
      } finally {
        if (isMounted) setLoading(false);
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
  const certificates = (data?.certificates || []).filter(
    (certificate) => certificate.status === 'approved' || certificate.status === 'issued',
  );
  const recentCourse = data?.recent_course;

  const firstName = user?.first_name || data?.user?.first_name;
  const lastName = user?.last_name || data?.user?.last_name;
  const displayName = firstName
    ? `${firstName} ${lastName || ''}`.trim()
    : user?.username || data?.user?.username || 'Student';

  const recentProgress =
    recentCourse?.status === 'completed' || Number(recentCourse?.progress_percentage) >= 100
      ? 100
      : Math.min(100, Math.max(0, Number(recentCourse?.progress_percentage) || 0));
  const recentLessonId =
    recentCourse?.last_lesson_id || recentCourse?.course?.sections?.[0]?.lessons?.[0]?.id || 1;
  const recentLessonUrl = recentCourse?.course
    ? `/learn/${recentCourse.course.id}/lesson/${recentLessonId}`
    : '/courses';

  const statCards = [
    {
      label: 'In progress',
      value: stats.in_progress,
      helper: 'Courses you are working on',
      icon: BookOpen,
      iconStyle: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Completed',
      value: stats.completed,
      helper: 'Courses finished',
      icon: CheckCircle2,
      iconStyle: 'bg-sky-50 text-sky-700',
    },
    {
      label: 'Certificates',
      value: certificates.length,
      helper: 'Credentials earned',
      icon: Award,
      iconStyle: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Live sessions',
      value: stats.live_classes_count,
      helper: 'Registered sessions',
      icon: Video,
      iconStyle: 'bg-violet-50 text-violet-700',
    },
  ];

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-7 pb-8 sm:space-y-8">
      <section className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#064e3b] via-[#047857] to-[#0f766e] px-5 py-7 text-white shadow-lg shadow-emerald-950/10 sm:px-8 sm:py-9 lg:px-10">
        <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full border-[44px] border-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-32 right-[22%] h-72 w-72 rounded-full bg-teal-300/10 blur-3xl" />
        <div className="relative z-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-emerald-50 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              YOUR LEARNING SPACE
            </div>
            <p className="mb-2 text-sm font-medium text-emerald-100">Your next milestone starts here</p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-[2.15rem]">
              Welcome back, {displayName}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/90">
              {stats.total_enrolled > 0
                ? `You have ${stats.total_enrolled} enrolled ${stats.total_enrolled === 1 ? 'course' : 'courses'}. Keep your momentum going and make progress towards your learning goals.`
                : 'Discover courses, build practical skills, and keep all your learning activity in one place.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {recentCourse?.course && (
                <Link
                  to={recentLessonUrl}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 shadow-sm transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-800"
                >
                  <PlayCircle className="h-4 w-4" />
                  Resume learning
                </Link>
              )}
              <Link
                to="/student/course-requests"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Compass className="h-4 w-4" />
                Explore courses
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="relative hidden min-w-[210px] rounded-2xl border border-white/15 bg-white/[0.09] p-5 backdrop-blur-sm lg:block">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-100">
              <TrendingUp className="h-4 w-4" />
              Overall course progress
            </div>
            <p className="mt-3 text-4xl font-bold tracking-tight">{Math.round(stats.average_progress || 0)}<span className="ml-1 text-xl text-emerald-100">%</span></p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white transition-all"
                style={{ width: `${Math.min(100, Math.max(0, Number(stats.average_progress) || 0))}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-emerald-100">Across your enrolled courses</p>
          </div>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Dashboard data could not be refreshed</p>
            <p className="mt-0.5 text-rose-700">{error}</p>
          </div>
        </div>
      )}

      <section aria-label="Student services" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link to="/student/my-courses" className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><BookOpen className="h-4 w-4" /></span>
          <p className="mt-3 text-sm font-semibold text-slate-900">My learning</p>
          <p className="mt-1 text-xs text-slate-500">{loading ? 'Loading courses…' : `${stats.in_progress} in progress · ${stats.completed} completed`}</p>
        </Link>
        <Link to="/student/course-requests" className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700"><Compass className="h-4 w-4" /></span>
          <p className="mt-3 text-sm font-semibold text-slate-900">Course access</p>
          <p className="mt-1 text-xs text-slate-500">{loading ? 'Loading requests…' : `${data?.pending_course_requests || 0} requests awaiting review`}</p>
        </Link>
        <Link to="/student/rewards" className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Star className="h-4 w-4" /></span>
          <p className="mt-3 text-sm font-semibold text-slate-900">Rewards</p>
          <p className="mt-1 text-xs text-slate-500">{loading ? 'Loading rewards…' : `${data?.star_balance || 0} stars · ${data?.reward_tier?.name || 'Standard tier'}`}</p>
        </Link>
        <Link to="/student/messages" className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><MessageSquare className="h-4 w-4" /></span>
          <p className="mt-3 text-sm font-semibold text-slate-900">Stay connected</p>
          <p className="mt-1 text-xs text-slate-500">{loading ? 'Loading updates…' : `${data?.unread_notifications || 0} unread notifications`}</p>
        </Link>
      </section>

      <section aria-label="Learning summary" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {statCards.map(({ label, value, helper, icon: Icon, iconStyle }) => (
          <article key={label} className="group min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-900/[0.02] transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-xs font-semibold text-slate-500 sm:text-sm">{label}</p>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconStyle}`}>
                <Icon className="h-[18px] w-[18px]" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-[1.8rem]">{loading ? '—' : value}</p>
            <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">{helper}</p>
          </article>
        ))}
      </section>

      {(stats.average_progress > 0 || stats.completed_lessons_count > 0 || stats.study_hours > 0) && (
        <section className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:grid-cols-3 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><TrendingUp className="h-5 w-5" /></span>
            <div><p className="text-[11px] text-slate-500">Average completion</p><p className="mt-0.5 text-sm font-bold text-slate-900">{stats.average_progress}%</p></div>
          </div>
          <div className="flex items-center gap-3 sm:border-l sm:border-slate-100 sm:pl-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700"><GraduationCap className="h-5 w-5" /></span>
            <div><p className="text-[11px] text-slate-500">Lessons completed</p><p className="mt-0.5 text-sm font-bold text-slate-900">{stats.completed_lessons_count}</p></div>
          </div>
          <div className="flex items-center gap-3 sm:border-l sm:border-slate-100 sm:pl-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Clock className="h-5 w-5" /></span>
            <div><p className="text-[11px] text-slate-500">Study time</p><p className="mt-0.5 text-sm font-bold text-slate-900">{stats.study_hours} hrs</p></div>
          </div>
        </section>
      )}

      {recentCourse?.course && (
        <section className="overflow-hidden rounded-2xl border border-emerald-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-emerald-700">
              <PlayCircle className="h-4 w-4" /> Continue where you left off
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">{recentProgress}% complete</span>
          </div>
          <div className="flex flex-col gap-5 p-5 sm:p-6 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">{recentCourse.course.title}</h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500 line-clamp-2">
                {recentCourse.course.subtitle || recentCourse.course.description || 'Continue your lessons and work through your course curriculum.'}
              </p>
              <div className="mt-4 h-2 max-w-xl overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500" style={{ width: `${recentProgress}%` }} />
              </div>
            </div>
            <Link to={recentLessonUrl} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2">
              <PlayCircle className="h-4 w-4" /> Continue course <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700">Your learning</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">My courses</h2>
            <p className="mt-1 text-sm text-slate-500">Your enrolled courses and learning progress.</p>
          </div>
          <Link to="/student/course-requests" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 transition hover:text-emerald-900">
            Browse catalog <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
          </div>
        ) : enrollments.filter((enrollment) => Boolean(enrollment.course)).length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-9 text-center sm:py-11">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><BookOpen className="h-6 w-6" /></span>
            <h3 className="mt-4 text-base font-semibold text-slate-900">Your learning journey starts here</h3>
            <p className="mt-1.5 max-w-md text-sm leading-6 text-slate-500">You do not have any enrolled courses yet. Explore the course catalog to find a subject you want to learn.</p>
            <Link to="/student/course-requests" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800">
              Explore courses <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {enrollments.filter((enrollment) => Boolean(enrollment.course)).map((enrollment) => (
              <CourseCard
                key={enrollment.id}
                course={enrollment.course}
                isEnrolled={true}
                progress={enrollment.status === 'completed' || Number(enrollment.progress_percentage) >= 100 ? 100 : (Number(enrollment.progress_percentage) || 0)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700">Learn together</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">Upcoming live sessions</h2>
            <p className="mt-1 text-sm text-slate-500">Your registered instructor-led sessions.</p>
          </div>
          <Link to="/student/live-classes" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 transition hover:text-emerald-900">
            View schedule <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {liveClasses.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Video className="h-5 w-5" /></span>
            <p className="mt-3 text-sm font-semibold text-slate-900">No upcoming registered sessions</p>
            <p className="mt-1 text-xs text-slate-500">When you register for a live class, it will appear here.</p>
            <Link to="/student/live-classes" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-900">Explore live classes <ArrowRight className="h-4 w-4" /></Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
            {liveClasses.map((liveClass) => (
              <article key={liveClass.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <span className="inline-flex rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-800">{liveClass.meeting_provider}</span>
                  <h3 className="mt-2 truncate text-sm font-bold text-slate-900">{liveClass.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">{liveClass.course_title}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {new Date(liveClass.scheduled_start).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const response = await api.joinLiveClass(liveClass.id);
                      const url = response?.join_url || liveClass.meeting_url;
                      if (url) window.open(url, '_blank', 'noopener,noreferrer');
                    } catch {
                      if (liveClass.meeting_url) window.open(liveClass.meeting_url, '_blank', 'noopener,noreferrer');
                    }
                  }}
                  className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
                >
                  <Video className="h-4 w-4" /> Join session
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {certificates.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-700">Your achievements</p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">Earned certificates</h2>
              <p className="mt-1 text-sm text-slate-500">Your approved and issued credentials.</p>
            </div>
            <Link to="/student/certificates" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:text-emerald-900">
              View all ({certificates.length}) <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {certificates.map((certificate) => (
              <article key={certificate.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Award className="h-5 w-5" /></span>
                <h3 className="mt-4 text-sm font-bold text-slate-900">{certificate.course_title}</h3>
                <p className="mt-2 text-xs text-slate-500">Certificate number</p>
                <p className="mt-0.5 break-all font-mono text-xs text-slate-700">{certificate.certificate_number}</p>
                <p className="mt-2 text-xs text-slate-500">Issued: {certificate.issue_date ? new Date(certificate.issue_date).toLocaleDateString() : 'Issued'}</p>
                <Link to="/student/certificates" className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900">
                  View certificate <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
