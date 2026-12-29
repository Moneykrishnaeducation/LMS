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
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {liveClasses
              .slice()
              .sort((a, b) => new Date(a.scheduled_start).getTime() - new Date(b.scheduled_start).getTime())
              .map((liveClass) => {
                const startDate = new Date(liveClass.scheduled_start);
                const endDate = new Date(liveClass.scheduled_end);
                const validStart = !Number.isNaN(startDate.getTime());
                const validEnd = !Number.isNaN(endDate.getTime());
                const meetingUrl = safeHttpsUrl(liveClass.meeting_url);
                const isLive = liveClass.status === 'live';

                return (
                  <article
                    key={liveClass.id}
                    className="group flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-lg hover:shadow-teal-950/[0.05] sm:p-6"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex w-[72px] shrink-0 flex-col items-center justify-center rounded-2xl border border-teal-100 bg-gradient-to-b from-teal-50 to-white px-2 py-3 text-center">
                        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-teal-700">
                          {validStart ? startDate.toLocaleDateString('en-IN', { month: 'short' }) : 'Date'}
                        </span>
                        <span className="mt-1 text-3xl font-bold leading-none tracking-tight text-teal-950">
                          {validStart ? startDate.toLocaleDateString('en-IN', { day: '2-digit' }) : '—'}
                        </span>
                        <span className="mt-1.5 text-[11px] font-medium text-slate-500">
                          {validStart ? startDate.toLocaleDateString('en-IN', { weekday: 'short' }) : 'TBA'}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${isLive ? 'bg-rose-50 text-rose-700' : liveClass.status === 'cancelled' ? 'bg-slate-100 text-slate-600' : 'bg-teal-50 text-teal-800'}`}>
                            {isLive && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-500" />}
                            {isLive ? 'Live now' : liveClass.status === 'cancelled' ? 'Cancelled' : 'Upcoming'}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold capitalize tracking-wide text-slate-600">
                            {liveClass.meeting_provider.replace('_', ' ')}
                          </span>
                        </div>
                        <h3 className="mt-3 break-words text-base font-bold leading-snug tracking-tight text-slate-900 sm:text-lg">
                          {liveClass.title}
                        </h3>
                        <p className="mt-1.5 break-words text-sm font-medium leading-5 text-slate-600">
                          {liveClass.course_title}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-3 rounded-xl bg-slate-50 px-3.5 py-3 sm:grid-cols-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Session time</p>
                          <p className="mt-1 text-xs font-semibold leading-5 text-slate-700">
                            {validStart ? startDate.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : 'Time TBA'}
                            {validEnd ? ` – ${endDate.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex min-w-0 items-start gap-2.5">
                        <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Instructor</p>
                          <p className="mt-1 truncate text-xs font-semibold leading-5 text-slate-700">
                            {liveClass.instructor_name || 'Instructor to be announced'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      {liveClass.duration_minutes ? (
                        <span className="text-xs font-medium text-slate-500">{liveClass.duration_minutes} minute session</span>
                      ) : (
                        <span className="text-xs font-medium text-slate-500">Instructor-led session</span>
                      )}
                      {meetingUrl && liveClass.status !== 'cancelled' ? (
                        <a
                          href={meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                        >
                          <Video className="h-4 w-4" />
                          {isLive ? 'Join live class' : 'Open meeting'}
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <Link
                          to="/student/live-classes"
                          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                        >
                          View session details <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
          </div>
        )}}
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
