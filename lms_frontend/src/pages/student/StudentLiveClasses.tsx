import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, ExternalLink, RefreshCw, Video } from 'lucide-react';
import { api } from '../../services/api';
import { LiveClass } from '../../types';
import { safeHttpsUrl } from '../../utils/externalUrl';

export const StudentLiveClasses: React.FC = () => {
  const [classes, setClasses] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<'upcoming' | 'all'>('upcoming');
  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try { setClasses(await api.getLiveClasses(undefined, { throwOnError: true })); }
    catch { setError(true); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const visible = classes.filter((item) => filter === 'all' || item.status === 'live' ||
    (item.status === 'scheduled' && new Date(item.scheduled_end).getTime() >= Date.now()))
    .sort((a, b) => new Date(a.scheduled_start).getTime() - new Date(b.scheduled_start).getTime());

  return <div className="mx-auto max-w-6xl space-y-6 pb-10">
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
      <div><p className="text-xs font-bold uppercase tracking-wider text-teal-800">Instructor-led learning</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Live classes</h1>
        <p className="mt-2 text-sm text-slate-600">Sessions available for your enrolled courses.</p></div>
      <button onClick={() => void load()} disabled={loading} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 disabled:opacity-50"><RefreshCw className="h-4 w-4" />Refresh</button>
    </header>
    <div className="flex w-fit gap-1 rounded-xl bg-slate-100 p-1" aria-label="Filter sessions">
      {(['upcoming', 'all'] as const).map((value) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}
        className={'min-h-10 rounded-lg px-4 text-sm font-semibold ' + (filter === value ? 'bg-white text-teal-900 shadow-sm' : 'text-slate-600')}>
        {value === 'upcoming' ? 'Upcoming' : 'All sessions'}</button>)}
    </div>
    {error ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">Sessions could not be loaded. Use Refresh to try again.</p>
      : loading ? <p role="status" className="p-5 text-sm text-slate-600">Loading sessions…</p>
      : !visible.length ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <Video className="mx-auto h-8 w-8 text-slate-400" /><h2 className="mt-3 font-semibold text-slate-900">No sessions to show</h2>
        <p className="mt-1 text-sm text-slate-600">Sessions for your enrolled courses will appear here.</p></div>
      : <div className="grid gap-4 md:grid-cols-2">{visible.map((item) => {
        const url = safeHttpsUrl(item.meeting_url);
        const recording = safeHttpsUrl(item.recording_url);
        return <article key={item.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div><span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900">{item.status}</span>
            <h2 className="mt-3 text-lg font-bold text-slate-900">{item.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{item.course_title}</p>
            <p className="mt-3 flex items-center gap-2 text-sm text-slate-600"><Calendar className="h-4 w-4" />{new Date(item.scheduled_start).toLocaleString()}</p></div>
          <div className="mt-auto flex flex-wrap gap-2">
            {url && item.status !== 'completed' && item.status !== 'cancelled' && <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white">Open meeting <ExternalLink className="h-4 w-4" /></a>}
            {recording && item.status === 'completed' && <a href={recording} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-teal-800">View recording <ExternalLink className="h-4 w-4" /></a>}
            {!url && item.status !== 'completed' && <span className="text-sm text-slate-500">Meeting link unavailable</span>}
          </div>
        </article>;
      })}</div>}
  </div>;
};
