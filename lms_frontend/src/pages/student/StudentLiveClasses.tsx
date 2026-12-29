import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, ExternalLink, GraduationCap, Radio, RefreshCw, Video, VideoOff } from 'lucide-react';
import { api } from '../../services/api';
import { LiveClass } from '../../types';
import { safeHttpsUrl } from '../../utils/externalUrl';

type Filter = 'upcoming' | 'all';

const formatDate = (value: string) => new Date(value).toLocaleDateString(undefined, {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
});
const formatTime = (value: string) => new Date(value).toLocaleTimeString(undefined, {
  hour: 'numeric', minute: '2-digit',
});
const isUpcoming = (item: LiveClass, now: number) =>
  item.status === 'live' || (item.status === 'scheduled' && new Date(item.scheduled_end).getTime() >= now);

const statusStyles: Record<LiveClass['status'], string> = {
  live: 'bg-rose-50 text-rose-700 ring-rose-200',
  scheduled: 'bg-blue-50 text-blue-700 ring-blue-200',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  cancelled: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export const StudentLiveClasses: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<Filter>('upcoming');

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setClasses(await api.getLiveClasses(undefined, { throwOnError: true }));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const now = Date.now();
  const stats = useMemo(() => ({
    live: classes.filter((item) => item.status === 'live').length,
    upcoming: classes.filter((item) => item.status === 'scheduled' && new Date(item.scheduled_end).getTime() >= now).length,
    completed: classes.filter((item) => item.status === 'completed').length,
  }), [classes, now]);

  const visible = useMemo(() => classes
    .filter((item) => filter === 'all' || isUpcoming(item, now))
    .sort((a, b) => {
      const rank = (item: LiveClass) => item.status === 'live' ? 0 : isUpcoming(item, now) ? 1 : 2;
      const rankDifference = rank(a) - rank(b);
      if (rankDifference !== 0) return rankDifference;
      const timeDifference = new Date(a.scheduled_start).getTime() - new Date(b.scheduled_start).getTime();
      return rank(a) === 2 ? -timeDifference : timeDifference;
    }), [classes, filter, now]);

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-12">
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-8 text-white shadow-lg sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-1/3 h-56 w-56 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-7 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-teal-100">
              <Radio className="h-3.5 w-3.5" /> INSTRUCTOR-LED LEARNING
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Live classes</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
              Join upcoming sessions, keep track of your class schedule, and revisit completed lessons.
            </p>
          </div>
          <button onClick={() => void load()} disabled={loading}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-teal-300 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh sessions
          </button>
        </div>
      </section>

      <section aria-label="Live class summary" className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-rose-100 bg-white p-4 shadow-sm">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600"><Radio className="h-5 w-5" /></div>
          <div><p className="text-2xl font-bold tabular-nums text-slate-950">{stats.live}</p><p className="text-xs font-medium text-slate-500">Live now</p></div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700"><CalendarDays className="h-5 w-5" /></div>
          <div><p className="text-2xl font-bold tabular-nums text-slate-950">{stats.upcoming}</p><p className="text-xs font-medium text-slate-500">Upcoming sessions</p></div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-5 w-5" /></div>
          <div><p className="text-2xl font-bold tabular-nums text-slate-950">{stats.completed}</p><p className="text-xs font-medium text-slate-500">Completed sessions</p></div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950">Your class schedule</h2>
            <p className="mt-1 text-sm text-slate-500">Sessions assigned to your enrolled courses.</p>
          </div>
          <div role="tablist" aria-label="Class session views" className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1.5 sm:w-auto sm:min-w-[330px]">
            <button type="button" role="tab" aria-selected={filter === 'upcoming'} onClick={() => setFilter('upcoming')}
              className={`flex min-h-[62px] items-center justify-between gap-3 rounded-xl px-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 ${filter === 'upcoming' ? 'bg-white text-slate-950 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'}`}>
              <span className="min-w-0"><span className="block text-sm font-bold">Upcoming</span><span className="mt-0.5 block text-[11px] font-medium text-slate-500">Live & scheduled</span></span>
              <span className={`grid h-7 min-w-7 place-items-center rounded-lg px-2 text-xs font-bold tabular-nums ${filter === 'upcoming' ? 'bg-teal-50 text-teal-800' : 'bg-slate-200/70 text-slate-600'}`}>{stats.live + stats.upcoming}</span>
            </button>
            <button type="button" role="tab" aria-selected={filter === 'all'} onClick={() => setFilter('all')}
              className={`flex min-h-[62px] items-center justify-between gap-3 rounded-xl px-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 ${filter === 'all' ? 'bg-white text-slate-950 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'}`}>
              <span className="min-w-0"><span className="block text-sm font-bold">All sessions</span><span className="mt-0.5 block text-[11px] font-medium text-slate-500">Past & upcoming</span></span>
              <span className={`grid h-7 min-w-7 place-items-center rounded-lg px-2 text-xs font-bold tabular-nums ${filter === 'all' ? 'bg-teal-50 text-teal-800' : 'bg-slate-200/70 text-slate-600'}`}>{classes.length}</span>
            </button>
          </div>
        </div>

        {error ? (
          <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="font-semibold text-rose-900">We couldn’t load your classes</p><p className="mt-1 text-sm text-rose-700">Check your connection and try again.</p></div>
            <button onClick={() => void load()} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-800 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500"><RefreshCw className="h-4 w-4" /> Try again</button>
          </div>
        ) : loading ? (
          <div role="status" className="grid gap-4 md:grid-cols-2">
            {[0, 1, 2, 3].map((key) => <div key={key} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5"><div className="h-5 w-24 rounded bg-slate-100" /><div className="mt-4 h-5 w-3/4 rounded bg-slate-100" /><div className="mt-3 h-4 w-1/2 rounded bg-slate-100" /><div className="mt-7 h-10 w-32 rounded-xl bg-slate-100" /></div>)}
          </div>
        ) : !visible.length ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-500"><VideoOff className="h-6 w-6" /></div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">{filter === 'upcoming' ? 'You’re all caught up' : 'No classes available yet'}</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{filter === 'upcoming' ? 'There are no upcoming live sessions right now. Check all sessions for previous classes and recordings.' : 'Live sessions for your enrolled courses will appear here when they are scheduled.'}</p>
            {filter === 'upcoming' && classes.length > 0 && <button onClick={() => setFilter('all')} className="mt-5 inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">View all sessions</button>}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-sm font-semibold text-slate-700">{filter === 'upcoming' ? 'Your next sessions' : 'Session history'}</p>
              <p className="text-xs font-medium text-slate-500">{visible.length} {visible.length === 1 ? 'session' : 'sessions'} {filter === 'upcoming' ? 'to attend' : 'found'}</p>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
            {visible.map((item) => {
              const url = safeHttpsUrl(item.meeting_url);
              const recording = safeHttpsUrl(item.recording_url);
              const joinable = Boolean(url) && item.status !== 'completed' && item.status !== 'cancelled';
              const duration = item.duration_minutes || Math.max(0, Math.round((new Date(item.scheduled_end).getTime() - new Date(item.scheduled_start).getTime()) / 60000));
              return (
                <article key={item.id} className={`group flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${item.status === 'live' ? 'border-rose-200 ring-1 ring-rose-100' : 'border-slate-200 hover:border-slate-300'}`}>
                  <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold capitalize ring-1 ring-inset ${statusStyles[item.status]}`}>
                      {item.status === 'live' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-600" />}
                      {item.status}
                    </span>
                    {item.meeting_provider && <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{item.meeting_provider.replace('_', ' ')}</span>}
                  </div>
                  <div className="px-5 pb-5 pt-4 sm:px-6">
                    <h3 className="text-lg font-bold leading-snug text-slate-950">{item.title}</h3>
                    <div className="mt-1 flex items-center gap-2 text-sm text-slate-600"><GraduationCap className="h-4 w-4 shrink-0 text-slate-400" /><span className="truncate">{item.course_title}</span></div>
                    {item.description && <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-500">{item.description}</p>}
                    <div className="mt-5 grid gap-3 rounded-xl bg-slate-50 p-3.5 sm:grid-cols-2">
                      <div className="flex items-start gap-2.5"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" /><div className="min-w-0"><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Date</p><p className="mt-0.5 text-sm font-semibold text-slate-800">{formatDate(item.scheduled_start)}</p></div></div>
                      <div className="flex items-start gap-2.5"><Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" /><div><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Time & duration</p><p className="mt-0.5 text-sm font-semibold text-slate-800">{formatTime(item.scheduled_start)} – {formatTime(item.scheduled_end)}</p>{duration > 0 && <p className="text-xs text-slate-500">{duration} minutes</p>}</div></div>
                    </div>
                    {item.instructor_name && <p className="mt-4 text-xs text-slate-500">Instructor <span className="font-semibold text-slate-700">{item.instructor_name}</span></p>}
                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                      {joinable && <a href={url!} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition focus:outline-none focus:ring-2 focus:ring-offset-2 ${item.status === 'live' ? 'bg-rose-600 text-white hover:bg-rose-700 focus:ring-rose-500' : 'bg-teal-800 text-white hover:bg-teal-900 focus:ring-teal-600'}`}><Video className="h-4 w-4" />{item.status === 'live' ? 'Join live class' : 'Open meeting'}<ExternalLink className="h-3.5 w-3.5" /></a>}
                      {recording && item.status === 'completed' && <a href={recording} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-600"><Video className="h-4 w-4" />Watch recording<ExternalLink className="h-3.5 w-3.5" /></a>}
                      {!url && item.status !== 'completed' && item.status !== 'cancelled' && <span className="text-xs font-medium text-amber-700">Meeting link not available yet</span>}
                      {item.status === 'cancelled' && <span className="text-xs font-medium text-slate-500">This session was cancelled.</span>}
                      {item.status === 'completed' && !recording && <span className="text-xs text-slate-500">No recording available</span>}
                    </div>
                  </div>
                </article>
              );
            })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
