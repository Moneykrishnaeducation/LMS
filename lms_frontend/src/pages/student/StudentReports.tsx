import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, BookOpen, CheckCircle2, Clock3, Download, FileBarChart2, RefreshCw, TrendingUp } from 'lucide-react';
import { api } from '../../services/api';
import type { StudentProgressData } from '../../types';

export const StudentReports: React.FC = () => {
  const [data, setData] = useState<StudentProgressData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await api.getStudentProgress({ throwOnError: true }));
    } catch {
      setError('Your learning report could not be loaded. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const exportReport = () => {
    if (!data) return;
    const cell = (value: unknown) => {
      const text = String(value ?? '');
      const safe = /^[\\s]*[=+\\-@\\t\\r]/.test(text) ? "'" + text : text;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const rows = [
      ['Course', 'Progress (%)'],
      ...data.course_progress.map(course => [course.course_title, course.progress_percentage])
    ];
    const blob = new Blob([rows.map(row => row.map(cell).join(',')).join('\\r\\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'my-learning-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const courses = useMemo(() => [...(data?.course_progress || [])].sort(
    (a, b) => Number(b.progress_percentage) - Number(a.progress_percentage)
  ), [data]);

  const stats = data?.stats;
  const metrics = [
    { label: 'Enrolled courses', value: stats?.total_enrolled, icon: BookOpen, tone: 'bg-sky-50 text-sky-700', note: 'Courses in your learning plan' },
    { label: 'Completed', value: stats?.completed, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-700', note: 'Courses you have finished' },
    { label: 'In progress', value: stats?.in_progress, icon: Clock3, tone: 'bg-amber-50 text-amber-700', note: 'Courses underway' },
    { label: 'Average progress', value: stats ? stats.average_progress + '%' : undefined, icon: TrendingUp, tone: 'bg-violet-50 text-violet-700', note: 'Across your enrolled courses' }
  ];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 pb-12">
      <header className="relative overflow-hidden rounded-3xl border border-teal-900/10 bg-gradient-to-br from-teal-950 via-teal-800 to-emerald-700 px-6 py-7 text-white shadow-sm sm:px-8 sm:py-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full border-[34px] border-white/10" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-teal-50"><FileBarChart2 size={14}/> Learning analytics</span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">My learning report</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-teal-50/90 sm:text-base">A clear view of your course progress, learning milestones and what to focus on next.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/15 disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''}/> Refresh</button>
            <button type="button" onClick={exportReport} disabled={!data || loading || !!error} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-teal-900 shadow-sm transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"><Download size={16}/> Export CSV</button>
          </div>
        </div>
      </header>

      {error && <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between"><span>{error}</span><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 font-bold underline underline-offset-2"><RefreshCw size={14}/> Try again</button></div>}

      <section aria-label="Learning summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(metric => {
          const Icon = metric.icon;
          return <article key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-600">{metric.label}</p><span className={`grid h-10 w-10 place-items-center rounded-xl ${metric.tone}`}><Icon size={19}/></span></div>
            <p className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900">{loading ? <span className="inline-block h-8 w-14 animate-pulse rounded bg-slate-100"/> : error ? '—' : metric.value ?? '—'}</p>
            <p className="mt-1 text-xs text-slate-500">{metric.note}</p>
          </article>;
        })}
      </section>

      {!loading && !error && data && <>
        <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(260px,.75fr)]">
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700">Your learning activity</p><h2 className="mt-1 text-xl font-bold text-slate-900">Course progress</h2><p className="mt-1 text-sm text-slate-500">Progress across each enrolled course.</p></div>
              <span className="rounded-full bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800">{courses.length} {courses.length === 1 ? 'course' : 'courses'}</span>
            </div>
            {courses.length ? <div className="mt-6 space-y-5">{courses.map(course => {
              const progress = Math.min(100, Math.max(0, Number(course.progress_percentage) || 0));
              return <article key={course.course_id}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="min-w-0 flex-1 break-words text-sm font-semibold text-slate-800">{course.course_title}</h3><span className="text-sm font-bold tabular-nums text-slate-700">{progress}%</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label={course.course_title + ' progress'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><div className="h-full rounded-full bg-gradient-to-r from-teal-700 to-emerald-500 transition-all" style={{ width: progress + '%' }}/></div>
                <p className="mt-1.5 text-xs text-slate-400">{progress >= 100 ? 'Course completed' : progress > 0 ? 'Keep building your momentum' : 'Not started yet'}</p>
              </article>;
            })}</div> : <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center"><BookOpen className="mx-auto text-slate-400" size={24}/><h3 className="mt-3 text-sm font-bold text-slate-800">No course progress yet</h3><p className="mt-1 text-sm text-slate-500">Your course activity will appear here once you begin learning.</p></div>}
          </div>

          <aside className="rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 to-white p-5 shadow-sm sm:p-6">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-teal-700 shadow-sm"><Activity size={19}/></span>
            <h2 className="mt-4 text-lg font-bold text-slate-900">Keep your momentum</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Small, consistent learning sessions help you make progress across your courses.</p>
            <div className="mt-5 border-t border-teal-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Progress snapshot</p>
              <p className="mt-1 text-3xl font-extrabold text-teal-900">{stats?.average_progress ?? 0}%</p>
              <p className="mt-1 text-xs text-slate-500">Average course completion</p>
            </div>
          </aside>
        </section>
      </>}
    </main>
  );
};
