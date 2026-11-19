import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Video, Calendar, Clock, Plus, Users, ExternalLink, CheckCircle, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import { LiveClass, Course } from '../../types';

export const StaffLiveClasses: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState<number>(0);
  const [provider, setProvider] = useState<'zoom' | 'google_meet' | 'teams'>('zoom');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const load = async () => {
      const [lcList, cList] = await Promise.all([
        api.getLiveClasses(),
        api.getCourses(),
      ]);
      setClasses(lcList);
      setCourses(cList);
      if (cList.length > 0) {
        setCourseId(cList[0].id);
      }
      setLoading(false);
    };
    load();
  }, []);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);

    const matchedCourse = courses.find(c => c.id === Number(courseId)) || courses[0];

    const scheduledStart = dateTime ? new Date(dateTime).toISOString() : new Date().toISOString();
    const scheduledEnd = dateTime 
      ? new Date(new Date(dateTime).getTime() + 90 * 60000).toISOString() 
      : new Date(Date.now() + 90 * 60000).toISOString();

    try {
      const created = await api.createLiveClass({
        course_id: matchedCourse?.id,
        title: title.trim(),
        description: 'Live interactive session with open QA and architecture review.',
        meeting_provider: provider,
        meeting_url: meetingUrl,
        scheduled_start: scheduledStart,
        scheduled_end: scheduledEnd,
        status: 'scheduled',
      });

      if (created) {
        setClasses([created, ...classes]);
        setTitle('');
        setMeetingUrl('');
        setDateTime('');
      }
    } finally {
      setCreating(false);
    }
  };

  const upcomingClasses = classes.filter((liveClass) => new Date(liveClass.scheduled_start).getTime() >= Date.now());
  const learnerCount = classes.reduce((total, liveClass) => total + (liveClass.participants_count || 0), 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      <section className="relative isolate overflow-hidden rounded-[30px] bg-[#102e24] px-5 py-6 text-white shadow-xl shadow-emerald-950/10 sm:px-8 sm:py-8">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_84%_12%,rgba(74,222,128,0.22),transparent_38%),radial-gradient(ellipse_at_8%_100%,rgba(132,204,22,0.12),transparent_34%)]" />
        <div className="absolute -right-10 top-1/2 hidden h-64 w-64 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
        <div className="absolute -right-1 top-1/2 hidden h-44 w-44 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-100/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-100">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime-300 shadow-[0_0_10px_rgba(190,242,100,0.9)]" />
              Live learning studio
            </div>
            <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">
              Bring your classroom<br className="hidden sm:block" /> together.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/70">
              Schedule interactive sessions, connect learners with instructors, and keep every workshop in one place.
            </p>
          </div>
          <Link
            to="/staff/attendance"
            className="inline-flex h-11 items-center gap-2 self-start rounded-xl border border-white/15 bg-white/5 px-4 text-xs font-bold text-white transition hover:bg-white/10 lg:self-auto"
          >
            <Users className="h-4 w-4 text-emerald-200" />
            Attendance records
            <ExternalLink className="ml-1 h-3.5 w-3.5 text-emerald-100/60" />
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {[
          { label: 'Total sessions', value: classes.length, icon: Video, green: false },
          { label: 'Coming up', value: upcomingClasses.length, icon: Calendar, green: true },
          { label: 'Learners registered', value: learnerCount, icon: Users, green: false },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <div key={metric.label} className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${
              metric.green ? 'border-emerald-200 bg-emerald-50/70' : 'border-slate-200 bg-white'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-black uppercase tracking-[0.14em] ${
                  metric.green ? 'text-emerald-800/60' : 'text-slate-400'
                }`}>{metric.label}</span>
                <Icon className={`h-4 w-4 ${metric.green ? 'text-emerald-700' : 'text-emerald-600'}`} />
              </div>
              <p className={`mt-3 text-3xl font-black tracking-tight ${
                metric.green ? 'text-emerald-800' : 'text-slate-900'
              }`}>{metric.value}</p>
            </div>
          );
        })}
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(320px,0.82fr)_minmax(0,1.18fr)]">
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="relative isolate overflow-hidden bg-[#123b2b] px-5 py-5 text-white sm:px-6">
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_100%_0%,rgba(190,242,100,0.16),transparent_40%)]" />
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-lime-200">
                <Plus className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-100/60">Plan a session</p>
                <h2 className="mt-0.5 text-base font-black">Schedule a live class</h2>
              </div>
            </div>
          </div>

          <form onSubmit={handleSchedule} className="space-y-4 p-5 sm:p-6">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Session title</label>
              <input
                type="text"
                placeholder="e.g. Live code review: Django Channels"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Course</label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none transition focus:border-emerald-500 focus:bg-white"
              >
                {courses.map(c => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Meeting platform</label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as 'zoom' | 'google_meet' | 'teams')}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm capitalize outline-none transition focus:border-emerald-500 focus:bg-white"
                >
                  <option value="zoom">Zoom</option>
                  <option value="google_meet">Google Meet</option>
                  <option value="teams">Microsoft Teams</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Date & time</label>
                <input
                  type="datetime-local"
                  value={dateTime}
                  onChange={(e) => setDateTime(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs outline-none transition focus:border-emerald-500 focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Meeting room link</label>
              <input
                type="url"
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="https://..."
                required
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 font-mono text-xs outline-none transition placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
              />
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-[11px] leading-5 text-emerald-900/70">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
              Learners enrolled in the selected course will see the session in their class schedule.
            </div>

            <button
              type="submit"
              disabled={creating || courses.length === 0}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-xs font-black text-white shadow-lg shadow-emerald-950/10 transition hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? <Clock className="h-4 w-4 animate-pulse" /> : <CheckCircle className="h-4 w-4" />}
              {creating ? 'Scheduling session...' : 'Schedule & announce'}
            </button>
          </form>
        </section>

        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3 px-1">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700">Your calendar</p>
              <h2 className="mt-1 text-xl font-black tracking-tight text-slate-900">Scheduled sessions</h2>
            </div>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[10px] font-bold text-slate-500 shadow-sm">
              {classes.length} total
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="h-4 w-28 rounded bg-slate-100" />
                  <div className="mt-5 h-5 w-2/3 rounded bg-slate-100" />
                  <div className="mt-3 h-3 w-1/2 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : classes.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-emerald-200 bg-white px-6 py-14 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <Calendar className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-sm font-black text-slate-900">Your calendar is open</h3>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-slate-500">
                Schedule a live class and it will appear here for you and your learners.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {classes.map((liveClass) => {
                const sessionDate = new Date(liveClass.scheduled_start);
                const isUpcoming = sessionDate.getTime() >= Date.now();
                return (
                  <article
                    key={liveClass.id}
                    className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-emerald-200 hover:shadow-lg hover:shadow-emerald-950/5 sm:p-5"
                  >
                    <span className={`absolute bottom-0 left-0 top-0 w-1 ${
                      isUpcoming ? 'bg-gradient-to-b from-lime-300 to-emerald-700' : 'bg-slate-200'
                    }`} />
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="flex shrink-0 items-center gap-3 sm:w-24 sm:flex-col sm:items-start sm:gap-0 sm:rounded-xl sm:bg-emerald-50 sm:p-3">
                        <Calendar className="h-4 w-4 text-emerald-700 sm:mb-2" />
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800/60">
                            {sessionDate.toLocaleDateString(undefined, { month: 'short' })}
                          </p>
                          <p className="text-lg font-black leading-none text-emerald-900">
                            {sessionDate.toLocaleDateString(undefined, { day: '2-digit' })}
                          </p>
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wide text-emerald-800">
                            {liveClass.meeting_provider.replace('_', ' ')}
                          </span>
                          <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold ${
                            isUpcoming ? 'text-emerald-700' : 'text-slate-400'
                          }`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${
                              isUpcoming ? 'bg-emerald-500' : 'bg-slate-300'
                            }`} />
                            {isUpcoming ? 'Upcoming' : 'Completed'}
                          </span>
                        </div>
                        <h3 className="truncate text-sm font-black text-slate-900 transition-colors group-hover:text-emerald-800">
                          {liveClass.title}
                        </h3>
                        <p className="mt-1 truncate text-xs text-slate-500">{liveClass.course_title || 'General course'}</p>
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-semibold text-slate-400">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5" />
                            {sessionDate.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5" />
                            {liveClass.participants_count || 0} learners
                          </span>
                        </div>
                      </div>

                      <a
                        href={liveClass.meeting_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 text-xs font-bold text-white transition hover:bg-emerald-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open room
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
