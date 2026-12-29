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
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { StudentDashboardData } from '../../types';
import { CourseCard } from '../../components/course/CourseCard';
import { CertificateShareButton } from '../../components/course/CertificateShareButton';
import { safeHttpsUrl } from '../../utils/externalUrl';
import { studentLearningPath } from '../../utils/studentLearningPath';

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
        const dashboardData = await api.getStudentDashboard({ throwOnError: true });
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
  const recentLessonUrl = recentCourse?.course
    ? studentLearningPath(recentCourse.course, recentCourse.last_lesson_id, recentProgress)
    : '/courses';

  const statCards = [
    {
      label: 'In progress',
      value: stats.in_progress,
      helper: 'Courses you are working on',
      icon: BookOpen,
      iconStyle: 'bg-teal-50 text-teal-800',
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
      <section className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-teal-950 via-teal-900 to-teal-700 px-5 py-7 text-white shadow-lg shadow-teal-950/10 sm:px-8 sm:py-9 lg:px-10">
        <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full border-[44px] border-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-32 right-[22%] h-72 w-72 rounded-full bg-teal-300/10 blur-3xl" />
        <div className="relative z-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-teal-50 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              YOUR LEARNING SPACE
            </div>
            <p className="mb-2 text-sm font-medium text-teal-100">Your next milestone starts here</p>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-[2.15rem]">
              Welcome back, {displayName}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-teal-50/90">
              {stats.total_enrolled > 0
                ? `You have ${stats.total_enrolled} enrolled ${stats.total_enrolled === 1 ? 'course' : 'courses'}. Keep your momentum going and make progress towards your learning goals.`
                : 'Discover courses, build practical skills, and keep all your learning activity in one place.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {recentCourse?.course && (
                <Link
                  to={recentLessonUrl}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-teal-900 shadow-sm transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-teal-900"
                >
                  <PlayCircle className="h-4 w-4" />
                  Resume learning
                </Link>
              )}
              <Link
                to="/courses"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Compass className="h-4 w-4" />
                Explore courses
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="relative hidden min-w-[210px] rounded-2xl border border-white/15 bg-white/[0.09] p-5 backdrop-blur-sm lg:block">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-100">
              <TrendingUp className="h-4 w-4" />
              Overall course progress
            </div>
            <p className="mt-3 text-4xl font-bold tracking-tight">{Math.round(stats.average_progress || 0)}<span className="ml-1 text-xl text-teal-100">%</span></p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-white transition-all"
                style={{ width: `${Math.min(100, Math.max(0, Number(stats.average_progress) || 0))}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-teal-100">Across your enrolled courses</p>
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
        <Link to="/student/my-courses" className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><BookOpen className="h-4 w-4" /></span>
          <p className="mt-3 text-sm font-semibold text-slate-900">My learning</p>
          <p className="mt-1 text-xs text-slate-500">{loading ? 'Loading courses…' : `${stats.in_progress} in progress · ${stats.completed} completed`}</p>
        </Link>
        <Link to="/courses" className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700"><Compass className="h-4 w-4" /></span>
          <p className="mt-3 text-sm font-semibold text-slate-900">Course catalog</p>
          <p className="mt-1 text-xs text-slate-500">Explore published courses</p>
        </Link>
        <Link to="/student/rewards" className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Star className="h-4 w-4" /></span>
          <p className="mt-3 text-sm font-semibold text-slate-900">Rewards</p>
          <p className="mt-1 text-xs text-slate-500">{loading ? 'Loading rewards…' : `${data?.star_balance || 0} stars`}</p>
        </Link>
        <Link to="/student/my-progress" className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><TrendingUp className="h-4 w-4" /></span>
          <p className="mt-3 text-sm font-semibold text-slate-900">My progress</p>
          <p className="mt-1 text-xs text-slate-500">Review your learning activity</p>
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
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><TrendingUp className="h-5 w-5" /></span>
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
        <section className="overflow-hidden rounded-2xl border border-teal-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-teal-800">
              <PlayCircle className="h-4 w-4" /> Continue where you left off
            </div>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900">{recentProgress}% complete</span>
          </div>
          <div className="flex flex-col gap-5 p-5 sm:p-6 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">{recentCourse.course.title}</h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500 line-clamp-2">
                {recentCourse.course.subtitle || recentCourse.course.description || 'Continue your lessons and work through your course curriculum.'}
              </p>
              <div className="mt-4 h-2 max-w-xl overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-gradient-to-r from-teal-600 to-teal-500" style={{ width: `${recentProgress}%` }} />
              </div>
            </div>
            <Link to={recentLessonUrl} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-800 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">
              <PlayCircle className="h-4 w-4" /> Continue course <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-800">Your learning</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">My courses</h2>
            <p className="mt-1 text-sm text-slate-500">Your enrolled courses and learning progress.</p>
          </div>
          <Link to="/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 transition hover:text-teal-900">
            Browse catalog <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2, 3].map((item) => <div key={item} className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
          </div>
        ) : enrollments.filter((enrollment) => Boolean(enrollment.course)).length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-9 text-center sm:py-11">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-800"><BookOpen className="h-6 w-6" /></span>
            <h3 className="mt-4 text-base font-semibold text-slate-900">Your learning journey starts here</h3>
            <p className="mt-1.5 max-w-md text-sm leading-6 text-slate-500">You do not have any enrolled courses yet. Explore the course catalog to find a subject you want to learn.</p>
            <Link to="/courses" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-900">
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

      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-teal-800">Learn together</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">Upcoming live sessions</h2>
            <p className="mt-1 text-sm text-slate-500">A clear view of what’s coming up in your learning schedule.</p>
          </div>
          <Link to="/student/live-classes" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-sm font-semibold text-teal-800 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">
            Full schedule <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {liveClasses.length === 0 ? (
          <div className="relative overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-gradient-to-br from-white to-teal-50/60 px-5 py-9 text-center">
            <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full border-[20px] border-teal-900/[0.03]" />
            <span className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-700"><Video className="h-6 w-6" /></span>
            <h3 className="relative mt-3 text-sm font-bold text-slate-900">Your next live class will appear here</h3>
            <p className="relative mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-500">You don't have any registered upcoming sessions. Check the live class schedule for available sessions.</p>
            <Link to="/student/live-classes" className="relative mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">Browse live classes <ArrowRight className="h-4 w-4" /></Link>
          </div>
        ) : (() => {
          const sortedClasses = liveClasses.slice().sort((a, b) => new Date(a.scheduled_start).getTime() - new Date(b.scheduled_start).getTime());
          const featuredClass = sortedClasses[0];
          const otherClasses = sortedClasses.slice(1);
          const startDate = new Date(featuredClass.scheduled_start);
          const endDate = new Date(featuredClass.scheduled_end);
          const validStart = !Number.isNaN(startDate.getTime());
          const validEnd = !Number.isNaN(endDate.getTime());
          const meetingUrl = safeHttpsUrl(featuredClass.meeting_url);
          const isLive = featuredClass.status === 'live';
          return (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
              <article className="relative isolate flex min-w-0 flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-teal-950 via-teal-900 to-teal-800 p-5 text-white shadow-md shadow-teal-950/10 sm:p-7">
                <div className="pointer-events-none absolute -right-14 -top-16 h-56 w-56 rounded-full border-[32px] border-white/[0.06]" />
                <div className="pointer-events-none absolute -bottom-24 right-1/4 h-48 w-48 rounded-full bg-teal-300/10 blur-3xl" />
                <div className="relative flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-teal-50">
                    {isLive && <span className="h-2 w-2 animate-pulse rounded-full bg-rose-400" />}
                    {isLive ? 'Happening now' : featuredClass.status === 'cancelled' ? 'Cancelled session' : 'Next session'}
                  </span>
                  <span className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-teal-50">{featuredClass.meeting_provider.replace('_', ' ')}</span>
                </div>
                <div className="relative mt-7 flex items-start gap-4">
                  <div className="flex w-[76px] shrink-0 flex-col items-center rounded-2xl border border-white/15 bg-white/10 px-2 py-3 text-center backdrop-blur">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-teal-100">{validStart ? startDate.toLocaleDateString('en-IN', { month: 'short' }) : 'Date'}</span>
                    <span className="mt-1 text-3xl font-bold leading-none tracking-tight">{validStart ? startDate.toLocaleDateString('en-IN', { day: '2-digit' }) : '—'}</span>
                    <span className="mt-1.5 text-[10px] font-medium text-teal-100">{validStart ? startDate.toLocaleDateString('en-IN', { weekday: 'short' }) : 'TBA'}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-bold leading-snug tracking-tight sm:text-xl">{featuredClass.title}</h3>
                    <p className="mt-1.5 text-sm font-medium text-teal-100">{featuredClass.course_title}</p>
                    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-teal-50/90">
                      <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-teal-200" />{validStart ? startDate.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : 'Time TBA'}{validEnd ? ` – ${endDate.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}</span>
                      {featuredClass.duration_minutes ? <span>{featuredClass.duration_minutes} minutes</span> : null}
                    </div>
                    {featuredClass.instructor_name && <p className="mt-3 text-xs text-teal-100/80">With <span className="font-semibold text-white">{featuredClass.instructor_name}</span></p>}
                  </div>
                </div>
                <div className="relative mt-7 border-t border-white/15 pt-5">
                  {meetingUrl && featuredClass.status !== 'cancelled' ? (
                    <a href={meetingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-teal-950 shadow-sm transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-teal-900">
                      <Video className="h-4 w-4" /> {isLive ? 'Join live class' : 'Open meeting'} <ExternalLink className="h-4 w-4" />
                    </a>
                  ) : (
                    <Link to="/student/live-classes" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">View session details <ArrowRight className="h-4 w-4" /></Link>
                  )}
                </div>
              </article>

              <div className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Also coming up</h3>
                    <p className="mt-0.5 text-xs text-slate-500">{otherClasses.length ? `${otherClasses.length} more ${otherClasses.length === 1 ? 'session' : 'sessions'} on your schedule` : 'You’re all caught up'}</p>
                  </div>
                  <Calendar className="h-5 w-5 text-teal-700" />
                </div>
                {otherClasses.length ? (
                  <div className="min-w-0 divide-y divide-slate-200">
                    {otherClasses.slice(0, 4).map((liveClass) => {
                      const date = new Date(liveClass.scheduled_start);
                      const validDate = !Number.isNaN(date.getTime());
                      const url = safeHttpsUrl(liveClass.meeting_url);
                      return (
                        <div key={liveClass.id} className="flex min-w-0 items-center gap-3 py-3 first:pt-1 last:pb-1">
                          <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white text-center">
                            <span className="text-[9px] font-bold uppercase text-teal-700">{validDate ? date.toLocaleDateString('en-IN', { month: 'short' }) : 'TBA'}</span>
                            <span className="text-sm font-bold leading-tight text-slate-900">{validDate ? date.toLocaleDateString('en-IN', { day: '2-digit' }) : '—'}</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-slate-900">{liveClass.title}</p>
                            <p className="mt-1 truncate text-[11px] text-slate-500">{liveClass.course_title}</p>
                            <p className="mt-1 text-[11px] text-slate-500">{validDate ? date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : 'Time TBA'}</p>
                          </div>
                          {url && liveClass.status !== 'cancelled' && <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open meeting for ${liveClass.title}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-teal-800 transition hover:border-teal-300 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"><ArrowRight className="h-4 w-4" /></a>}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white/70 px-4 py-6 text-center">
                    <CheckCircle2 className="h-6 w-6 text-teal-700" />
                    <p className="mt-2 text-xs font-semibold text-slate-700">No other sessions scheduled</p>
                    <p className="mt-1 text-[11px] text-slate-500">Your next class is highlighted here.</p>
                  </div>
                )}
                {otherClasses.length > 4 && <p className="mt-3 text-center text-[11px] font-medium text-slate-500">+{otherClasses.length - 4} more sessions in your full schedule</p>}
                <Link to="/student/live-classes" className="mt-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">
                  Manage all sessions <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          );
        })()}
      </section>

      <section aria-labelledby="earned-certificates-heading" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-teal-800">Your achievements</p>
            <h2 id="earned-certificates-heading" className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Certificates you've earned</h2>
            <p className="mt-1 text-sm text-slate-500">Your completed learning milestones and verified credentials.</p>
          </div>
          <Link to="/student/certificates" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-sm font-semibold text-teal-800 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">
            View all certificates <span className="rounded-full bg-teal-100 px-2 py-0.5 text-xs font-bold text-teal-900">{loading ? '—' : certificates.length}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div aria-label="Loading certificates" aria-busy="true" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[1, 2].map((item) => (
              <div key={item} className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
                <div className="mt-4 h-4 w-2/3 animate-pulse rounded bg-slate-100" />
                <div className="mt-3 h-3 w-1/2 animate-pulse rounded bg-slate-100" />
                <div className="mt-5 h-9 animate-pulse rounded-lg bg-slate-100" />
              </div>
            ))}
          </div>
        ) : certificates.length === 0 ? (
          <div className="relative overflow-hidden rounded-2xl border border-dashed border-teal-200 bg-gradient-to-br from-white via-teal-50/50 to-amber-50/40 px-5 py-9 text-center sm:py-11">
            <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full border-[24px] border-teal-900/[0.03]" />
            <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-100 bg-white text-amber-600 shadow-sm">
              <Award className="h-7 w-7" />
            </span>
            <h3 className="relative mt-4 text-base font-bold text-slate-900">Your next achievement starts here</h3>
            <p className="relative mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">Complete your courses to earn certificates. Your verified credentials will be collected here.</p>
            <Link to="/student/my-courses" className="relative mt-5 inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">
              Continue learning <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {certificates.map((certificate) => (
              <article key={certificate.id} className="group relative isolate overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-lg hover:shadow-teal-950/[0.06] sm:p-5">
                <div className="relative overflow-hidden rounded-xl border border-teal-900/10 bg-gradient-to-br from-teal-950 via-teal-900 to-teal-700 px-4 py-5 text-white sm:px-5">
                  <div className="pointer-events-none absolute -right-7 -top-10 h-32 w-32 rounded-full border-[18px] border-white/[0.07]" />
                  <div className="pointer-events-none absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-amber-300/10 blur-2xl" />
                  <div className="relative flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-teal-100/80">Money Krishna Education</p>
                      <p className="mt-2 text-sm font-semibold tracking-wide text-white">Certificate of achievement</p>
                      <div className="mt-3 h-px w-16 bg-amber-300/80" />
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-200/25 bg-amber-100/10 text-amber-200 shadow-inner">
                      <Award className="h-6 w-6" />
                    </span>
                  </div>
                  <div className="relative mt-5 flex items-end justify-between gap-3">
                    <p className="text-[10px] font-medium text-teal-100/75">VERIFIED LEARNING MILESTONE</p>
                    <span className="text-[10px] font-bold tracking-[0.16em] text-amber-200">★ ACHIEVED</span>
                  </div>
                </div>

                <div className="px-1 pb-1 pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="min-w-0 text-base font-bold leading-snug text-slate-900">{certificate.course_title}</h3>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Issued
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Certificate ID</p>
                      <p className="mt-1 break-all font-mono text-xs font-semibold text-slate-700">{certificate.certificate_number || 'Not available'}</p>
                    </div>
                    <div className="sm:text-right">
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Issue date</p>
                      <p className="mt-1 text-xs font-semibold text-slate-700">{certificate.issue_date ? new Date(certificate.issue_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Date unavailable'}</p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 items-start gap-2">
                    <Link to={`/student/certificates?certificate=${encodeURIComponent(String(certificate.id))}`}
                      className="inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border border-teal-800 bg-white px-2 py-2.5 text-sm font-semibold text-teal-900 transition hover:bg-teal-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">
                      View certificate <ExternalLink className="h-4 w-4 shrink-0" />
                    </Link>
                    <CertificateShareButton certificate={certificate} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
