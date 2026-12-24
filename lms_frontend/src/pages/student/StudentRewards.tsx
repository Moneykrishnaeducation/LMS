import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, BookOpen, CheckCircle2, Clock3, Gift, Star, TrendingUp } from 'lucide-react';
import { api } from '../../services/api';

type Tier = { id?: number; code: string; name: string; minimum_stars: number; benefits?: unknown } | null;
type RewardStatus = { star_balance: number; is_premium: boolean; current_tier: Tier; next_tier: Tier; stars_to_next_tier: number };
type Transaction = { id: number; points_delta: number; transaction_type: string; source: string; description: string; created_at: string };

export const StudentRewards: React.FC = () => {
  const [status, setStatus] = useState<RewardStatus | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([api.getStudentRewards(), api.getStudentStarHistory()]).then(([rewardData, history]) => {
      if (active) { setStatus(rewardData); setTransactions(history.transactions || []); }
    }).catch(() => { if (active) setError('Reward information is temporarily unavailable. Please try again later.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const tierProgress = status?.next_tier && status.current_tier
    ? Math.min(100, Math.max(0, ((status.star_balance - status.current_tier.minimum_stars) / Math.max(1, status.next_tier.minimum_stars - status.current_tier.minimum_stars)) * 100))
    : status?.next_tier ? Math.min(100, Math.max(0, (status.star_balance / Math.max(1, status.next_tier.minimum_stars)) * 100)) : 100;
  const benefits = Array.isArray(status?.current_tier?.benefits) ? status.current_tier.benefits.filter((item): item is string => typeof item === 'string') : [];

  return <div className="mx-auto w-full max-w-6xl space-y-6 pb-10">
    <header className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#064e3b] via-[#047857] to-[#0f766e] px-6 py-7 text-white shadow-lg shadow-emerald-950/10 sm:px-9 sm:py-9">
      <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border-[36px] border-white/[0.06]" />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-100">Your achievements</p><h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Stars and rewards</h1><p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/90">See how your learning activity adds up and what your current reward tier includes.</p></div>
        <Link to="/student/quiz" className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 shadow-sm transition hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-800"><BookOpen className="h-4 w-4" />Explore quizzes<ArrowRight className="h-4 w-4" /></Link>
      </div>
    </header>

    {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    <section className="grid gap-4 md:grid-cols-[0.8fr_1.2fr]">
      <article className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-900"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-amber-600 shadow-sm"><Star className="h-5 w-5 fill-current" /></span>Available stars</div>
        <p className="mt-5 text-4xl font-bold tracking-tight text-slate-950">{loading ? '—' : status?.star_balance ?? 0}</p><p className="mt-1 text-sm text-slate-600">Reward points earned through eligible activities</p>
        <p className="mt-4 rounded-xl border border-amber-100 bg-white/80 px-3 py-2 text-xs leading-5 text-slate-500">Stars are reward points. They are not money and cannot be used as a cash balance.</p>
      </article>
      <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Current tier</p><h2 className="mt-1 text-xl font-bold text-slate-900">{loading ? 'Loading…' : status?.current_tier?.name || 'Standard'}</h2></div>{status?.is_premium && <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"><Award className="h-4 w-4" />Premium</span>}</div>
        {loading ? <div className="mt-5 h-3 animate-pulse rounded-full bg-slate-100" /> : status?.next_tier ? <><div className="mt-5 flex items-center justify-between gap-3 text-xs"><span className="font-medium text-slate-700">Progress to {status.next_tier.name}</span><span className="shrink-0 text-slate-500">{status.stars_to_next_tier} stars to go</span></div><div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Progress to next reward tier" aria-valuenow={Math.round(tierProgress)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all" style={{ width: `${tierProgress}%` }} /></div><p className="mt-2 text-xs text-slate-500">Next tier starts at {status.next_tier.minimum_stars} stars.</p></> : !loading && <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">You are at the highest currently configured tier.</p>}
        {benefits.length > 0 && <div className="mt-5 border-t border-slate-100 pt-4"><p className="text-xs font-semibold text-slate-700">Current tier benefits</p><ul className="mt-2 grid gap-2 sm:grid-cols-2">{benefits.map((benefit, index) => <li key={`${benefit}-${index}`} className="flex items-start gap-2 text-sm text-slate-600"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />{benefit}</li>)}</ul></div>}
      </article>
    </section>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6"><div><h2 className="font-bold text-slate-900">Recent activity</h2><p className="mt-1 text-xs text-slate-500">Your latest star transactions</p></div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><TrendingUp className="h-4 w-4" /></span></div>
      {loading ? <div className="space-y-3 p-5">{[1, 2, 3].map((n) => <div key={n} className="h-12 animate-pulse rounded-xl bg-slate-100" />)}</div> : transactions.length === 0 ? <div className="px-5 py-10 text-center"><Gift className="mx-auto h-8 w-8 text-slate-400" /><h3 className="mt-3 text-sm font-semibold text-slate-900">No star activity yet</h3><p className="mt-1 text-sm text-slate-500">Qualifying quiz results, referrals and staff awards will appear here.</p></div> : <ul className="divide-y divide-slate-100">{transactions.map((item) => <li key={item.id} className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"><div className="flex min-w-0 items-start gap-3"><span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.points_delta >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}><Star className="h-4 w-4" /></span><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{item.description || item.source || 'Star activity'}</p><p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Clock3 className="h-3 w-3" />{new Date(item.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p></div></div><span className={`shrink-0 text-sm font-bold ${item.points_delta >= 0 ? 'text-emerald-700' : 'text-slate-700'}`}>{item.points_delta > 0 ? '+' : ''}{item.points_delta}</span></li>)}</ul>}
    </section>
    <p className="text-xs leading-5 text-slate-500">Reward tiers and qualification rules are configured by the LMS team and may change. <Link to="/student/community" className="font-semibold text-emerald-700 hover:text-emerald-900">Ask the community <ArrowRight className="inline h-3 w-3" /></Link></p>
  </div>;
};
