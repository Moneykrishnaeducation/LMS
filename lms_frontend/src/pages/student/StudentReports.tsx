import React, { useCallback, useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import type { StudentProgressData } from '../../types';

export const StudentReports: React.FC = () => {
  const [data, setData] = useState<StudentProgressData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { setData(await api.getStudentProgress({ throwOnError: true })); }
    catch { setError('Your learning report could not be loaded. Please retry.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const exportReport = () => {
    if (!data) return;
    const cell = (v: unknown) => {
      const text = String(v ?? '');
      const safe = /^[\s]*[=+\-@\t\r]/.test(text) ? "'" + text : text;
      return '"' + safe.replace(/"/g, '""') + '"';
    };
    const rows = [['Course', 'Progress (%)'], ...data.course_progress.map(c => [c.course_title, c.progress_percentage])];
    const url = URL.createObjectURL(new Blob([rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = 'my-learning-report.csv'; link.click(); URL.revokeObjectURL(url);
  };
  return <div className="mx-auto max-w-5xl space-y-5 pb-10">
    <header className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-5">
      <div><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Learning analytics</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">My learning report</h1>
        <p className="mt-1 text-sm text-slate-600">Review your course progress and export a personal summary.</p></div>
      <button disabled={!data || loading || !!error} onClick={exportReport} className="flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 font-semibold text-white disabled:opacity-50"><Download size={17}/> Export CSV</button>
    </header>
    {loading ? <p role="status">Loading report…</p> : error ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">{error} <button onClick={() => void load()} className="inline-flex items-center gap-1 underline"><RefreshCw size={14}/> Retry</button></p> : data && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[['Enrolled', data.stats.total_enrolled], ['Completed', data.stats.completed], ['In progress', data.stats.in_progress], ['Average progress', data.stats.average_progress + '%']].map(([label, value]) =>
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-sm text-slate-600">{label}</p><p className="mt-2 text-2xl font-bold text-teal-800">{value}</p></div>)}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="mb-4 text-xl font-bold">Course breakdown</h2>
        {!data.course_progress.length && <p className="text-slate-600">No course progress recorded yet.</p>}
        {data.course_progress.map(c => <div key={c.course_id} className="mb-4"><div className="mb-1 flex justify-between gap-3 text-sm font-semibold"><span>{c.course_title}</span><span>{c.progress_percentage}%</span></div>
          <progress aria-label={c.course_title + ' progress'} value={c.progress_percentage} max={100} className="h-2 w-full accent-teal-700"/></div>)}
      </section>
    </>}
  </div>;
};

