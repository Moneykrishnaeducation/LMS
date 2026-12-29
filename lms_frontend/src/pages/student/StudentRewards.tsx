import React, { useCallback, useEffect, useState } from 'react';
import { Clock3, Gift, Star, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';

type History = Awaited<ReturnType<typeof api.getStudentStarHistory>>;

export const StudentRewards: React.FC = () => {
  const [history, setHistory] = useState<History | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try { setHistory(await api.getStudentStarHistory()); }
    catch { setError(true); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return <div className="mx-auto max-w-6xl space-y-6 pb-10">
    <header className="rounded-3xl bg-gradient-to-br from-teal-950 to-teal-700 p-6 text-white sm:p-9">
      <p className="text-xs font-bold uppercase tracking-wider text-teal-100">Your achievements</p>
      <h1 className="mt-2 text-3xl font-bold">Stars and rewards</h1>
      <p className="mt-3 text-sm text-teal-50">Track your reward balance and recent activity.</p>
    </header>
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
      <span>Reward information could not be loaded.</span>
      <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-rose-300 px-3 py-2 font-semibold"><RefreshCw className="h-4 w-4" />Retry</button>
    </div>}
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
      <div className="flex items-center gap-2 text-sm font-semibold text-amber-900"><Star className="h-5 w-5 fill-current" /> Star balance</div>
      <p className="mt-3 text-4xl font-bold text-slate-950">{loading || !history || error ? '—' : history.balance}</p>
      <p className="mt-2 text-sm text-slate-600">Stars are reward points and have no cash value.</p>
    </section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="border-b border-slate-100 p-5"><h2 className="font-bold text-slate-900">Reward activity</h2></header>
      {loading ? <p role="status" className="p-6 text-sm text-slate-600">Loading activity…</p> : error ? null : !history?.transactions.length ?
        <div className="p-8 text-center"><Gift className="mx-auto h-8 w-8 text-slate-400" /><p className="mt-3 text-sm text-slate-600">No reward activity yet.</p></div> :
        <ul className="divide-y divide-slate-100">{history.transactions.map((item) => <li key={item.id} className="flex items-center justify-between gap-4 p-5">
          <div className="min-w-0"><p className="break-words text-sm font-semibold text-slate-900">{item.description || item.transaction_type}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Clock3 className="h-3 w-3" />{new Date(item.created_at).toLocaleString()}</p></div>
          <span className="shrink-0 text-sm font-bold text-teal-800">{item.points_delta > 0 ? '+' : ''}{item.points_delta}</span>
        </li>)}</ul>}
    </section>
  </div>;
};
