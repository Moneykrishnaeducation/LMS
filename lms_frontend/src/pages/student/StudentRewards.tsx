import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Clock3, Gift, RefreshCw, Sparkles, Star, Wallet } from 'lucide-react';
import { api } from '../../services/api';

type History = Awaited<ReturnType<typeof api.getStudentStarHistory>>;
type ActivityFilter = 'all' | 'earned' | 'used';

const formatDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
};

export const StudentRewards: React.FC = () => {
  const [history, setHistory] = useState<History | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<ActivityFilter>('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setHistory(await api.getStudentStarHistory());
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const summary = useMemo(() => {
    const transactions = history?.transactions ?? [];
    return {
      earned: transactions.reduce((total, item) => total + (item.points_delta > 0 ? item.points_delta : 0), 0),
      used: transactions.reduce((total, item) => total + (item.points_delta < 0 ? Math.abs(item.points_delta) : 0), 0),
      count: transactions.length,
    };
  }, [history]);

  const visibleTransactions = useMemo(() => {
    const transactions = history?.transactions ?? [];
    if (filter === 'earned') return transactions.filter((item) => item.points_delta > 0);
    if (filter === 'used') return transactions.filter((item) => item.points_delta < 0);
    return transactions;
  }, [filter, history]);

  const filters: { value: ActivityFilter; label: string }[] = [
    { value: 'all', label: 'All activity' },
    { value: 'earned', label: 'Earned' },
    { value: 'used', label: 'Used' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-950 via-teal-800 to-cyan-700 p-6 text-white shadow-lg shadow-teal-900/10 sm:p-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border-[28px] border-white/5" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-28 h-48 w-48 rounded-full bg-cyan-300/10 blur-2xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-teal-50">
              <Sparkles className="h-3.5 w-3.5" /> YOUR ACHIEVEMENTS
            </div>
            <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Stars and rewards</h1>
            <p className="mt-3 max-w-lg text-sm leading-6 text-teal-50/90 sm:text-base">
              Every star reflects your learning journey. Keep track of your balance and reward activity here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex w-fit items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <div>
            <p className="font-semibold">We couldn't load your reward information.</p>
            <p className="mt-1 text-rose-700">Check your connection and try again.</p>
          </div>
          <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-white px-3 py-2 font-semibold transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500">
            <RefreshCw className="h-4 w-4" /> Retry
          </button>
        </div>
      )}

      <section aria-label="Reward overview" className="grid gap-4 md:grid-cols-[1.2fr_1fr_1fr]">
        <div className="relative overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-6 shadow-sm">
          <div aria-hidden="true" className="absolute -right-5 -top-5 h-28 w-28 rounded-full bg-amber-200/30" />
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-900"><Star className="h-5 w-5 fill-amber-400 text-amber-500" /> Available star balance</div>
            <span className="rounded-xl bg-white/70 p-2 text-amber-700"><Wallet className="h-5 w-5" /></span>
          </div>
          <p className="relative mt-5 text-4xl font-extrabold tracking-tight text-slate-950" aria-live="polite">
            {loading || !history || error ? '—' : history.balance.toLocaleString()}
          </p>
          <p className="relative mt-2 text-xs leading-5 text-amber-900/75">Your current reward points balance</p>
          <div className="relative mt-5 border-t border-amber-200/80 pt-3 text-xs text-amber-900/70">Stars are reward points and have no cash value.</div>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-600"><ArrowDownLeft className="h-4 w-4 text-emerald-600" /> Total earned</div>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700"><Star className="h-5 w-5" /></span>
          </div>
          <p className="mt-5 text-3xl font-bold tracking-tight text-slate-900">{loading || error ? '—' : `+${summary.earned.toLocaleString()}`}</p>
          <p className="mt-2 text-xs text-slate-500">Stars received in recorded activity</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-600"><ArrowUpRight className="h-4 w-4 text-slate-500" /> Total used</div>
            <span className="rounded-xl bg-slate-100 p-2 text-slate-600"><Gift className="h-5 w-5" /></span>
          </div>
          <p className="mt-5 text-3xl font-bold tracking-tight text-slate-900">{loading || error ? '—' : summary.used.toLocaleString()}</p>
          <p className="mt-2 text-xs text-slate-500">Stars spent in recorded activity</p>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Reward activity</h2>
            <p className="mt-1 text-sm text-slate-500">{loading ? 'Loading your transactions…' : `${summary.count} recorded ${summary.count === 1 ? 'transaction' : 'transactions'}`}</p>
          </div>
          <div className="flex w-full gap-1 rounded-xl bg-slate-100 p-1 sm:w-auto" aria-label="Filter reward activity">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setFilter(item.value)}
                aria-pressed={filter === item.value}
                className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition sm:flex-none sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 focus:ring-offset-1 ${filter === item.value ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div role="status" aria-label="Loading reward activity" className="space-y-4 p-6">
            <span className="sr-only">Loading reward activity…</span>
            {[1, 2, 3].map((item) => <div key={item} className="flex animate-pulse items-center gap-4"><div className="h-11 w-11 rounded-xl bg-slate-100" /><div className="flex-1 space-y-2"><div className="h-3 w-2/5 rounded bg-slate-100" /><div className="h-2.5 w-1/4 rounded bg-slate-100" /></div><div className="h-4 w-12 rounded bg-slate-100" /></div>)}
          </div>
        ) : error ? null : visibleTransactions.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500"><Gift className="h-7 w-7" /></span>
            <h3 className="mt-4 font-semibold text-slate-900">{history?.transactions.length ? 'No matching activity' : 'Your reward journey starts here'}</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-slate-500">
              {history?.transactions.length ? 'There are no transactions in this filter. Try another activity filter.' : 'When you receive or use stars, your transactions will appear here.'}
            </p>
            {history?.transactions.length ? <button type="button" onClick={() => setFilter('all')} className="mt-4 text-sm font-semibold text-teal-700 hover:text-teal-900">View all activity</button> : null}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visibleTransactions.map((item) => {
              const earned = item.points_delta > 0;
              return (
                <li key={item.id} className="flex items-center gap-3 px-5 py-4 transition hover:bg-slate-50/80 sm:gap-4 sm:px-6">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${earned ? 'bg-emerald-50 text-emerald-700' : item.points_delta < 0 ? 'bg-slate-100 text-slate-600' : 'bg-slate-100 text-slate-500'}`}>
                    {earned ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold text-slate-900">{item.description || item.transaction_type}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-slate-500"><Clock3 className="h-3.5 w-3.5" />{formatDate(item.created_at)}</p>
                  </div>
                  <span className={`shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-bold tabular-nums ${earned ? 'bg-emerald-50 text-emerald-700' : item.points_delta < 0 ? 'bg-slate-100 text-slate-700' : 'bg-slate-100 text-slate-600'}`}>
                    {item.points_delta > 0 ? '+' : ''}{item.points_delta.toLocaleString()}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {!loading && !error && history?.transactions.length ? (
          <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-500 sm:px-6">
            Activity is shown using the latest reward history available.
          </div>
        ) : null}
      </section>
    </div>
  );
};
