import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Gift,
  KeyRound,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { api, apiClient } from '../../../services/api';
import { fetchAllPages, normalizeAdminUser } from '../../../services/adminApiAdapter';
import type { User } from '../../../types';
import {
  AdminModal,
  AdminSectionHeader,
  AdminToast,
  AdminToastMessage,
} from '../../../components/admin';

type ReferralSubTab = 'referrals' | 'codes' | 'rewards' | 'transactions';
type ReferralStatus = 'pending' | 'qualified' | 'rewarded' | 'rejected';
type TransactionType = 'credit' | 'debit' | 'reversal';

interface ReferralCodeRecord {
  id: number;
  owner: number;
  code: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface ReferralRecord {
  id: number;
  referrer: number;
  referred_user: number | null;
  signup_request: number | null;
  referral_code: number;
  status: ReferralStatus;
  qualified_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ReferralRewardRecord {
  id: number;
  referral: number;
  reward_type: string;
  amount: string | number;
  points: number;
  currency: string;
  is_issued: boolean;
  issued_at: string | null;
  created_at: string;
  updated_at: string;
}

interface RewardTransactionRecord {
  id: number;
  user: number;
  reward: number | null;
  transaction_type: TransactionType;
  points: number;
  description: string;
  reference: string;
  created_at: string;
  updated_at: string;
}

const REFERRAL_STATUSES: { value: ReferralStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'rewarded', label: 'Rewarded' },
  { value: 'rejected', label: 'Rejected' },
];

function userDisplayName(user?: User, fallbackId?: number | null): string {
  if (!user) return fallbackId ? `User #${fallbackId}` : '—';
  const combined = `${user.first_name || ''} ${user.last_name || ''}`.trim();
  return combined || user.username || user.email || `User #${user.id}`;
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatAmount(amount: string | number, currency = 'INR'): string {
  const num = Number(amount) || 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currency} ${num.toFixed(2)}`;
  }
}

function referralStatusBadge(status: ReferralStatus) {
  switch (status) {
    case 'rewarded':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
          <Award className="h-3 w-3" aria-hidden="true" />
          Rewarded
        </span>
      );
    case 'qualified':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[10px] font-bold text-teal-800">
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
          Qualified
        </span>
      );
    case 'rejected':
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700">
          <XCircle className="h-3 w-3" aria-hidden="true" />
          Rejected
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Pending
        </span>
      );
  }
}

function txTypeBadge(type: TransactionType) {
  if (type === 'credit') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
        <ArrowDownLeft className="h-3 w-3" aria-hidden="true" />
        Credit
      </span>
    );
  }
  if (type === 'debit') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700">
        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
        Debit
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800">
      <RotateCcw className="h-3 w-3" aria-hidden="true" />
      Reversal
    </span>
  );
}

export const AdminReferrals: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ReferralSubTab>('referrals');

  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [codes, setCodes] = useState<ReferralCodeRecord[]>([]);
  const [rewards, setRewards] = useState<ReferralRewardRecord[]>([]);
  const [transactions, setTransactions] = useState<RewardTransactionRecord[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [partialWarnings, setPartialWarnings] = useState<string[]>([]);

  const [search, setSearch] = useState('');
  const [referralStatusFilter, setReferralStatusFilter] = useState<'all' | ReferralStatus>('all');
  const [codeActiveFilter, setCodeActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [rewardIssuedFilter, setRewardIssuedFilter] = useState<'all' | 'issued' | 'pending'>('all');
  const [txTypeFilter, setTxTypeFilter] = useState<'all' | TransactionType>('all');

  const [editingReferral, setEditingReferral] = useState<{
    item: ReferralRecord;
    status: ReferralStatus;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [toast, setToast] = useState<AdminToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadData = async () => {
    setLoading(true);
    setLoadError(false);
    setPartialWarnings([]);

    const [refRes, codeRes, rewardRes, txRes, usersRes] = await Promise.allSettled([
      api.getReferrals(),
      api.getReferralCodes(),
      api.getReferralRewards(),
      api.getRewardTransactions(),
      fetchAllPages(apiClient, '/api/admin/users/'),
    ]);

    const warnings: string[] = [];
    const primaryResults = [
      { name: 'referrals', res: refRes },
      { name: 'referral codes', res: codeRes },
      { name: 'rewards', res: rewardRes },
      { name: 'transactions', res: txRes },
    ];
    const failedPrimary = primaryResults.filter((p) => p.res.status === 'rejected');

    if (failedPrimary.length === primaryResults.length) {
      setReferrals([]);
      setCodes([]);
      setRewards([]);
      setTransactions([]);
      setLoadError(true);
      setLoading(false);
      return;
    }

    for (const f of failedPrimary) warnings.push(f.name);
    if (usersRes.status === 'rejected') warnings.push('user directory (showing IDs)');

    setReferrals(refRes.status === 'fulfilled' ? (refRes.value as ReferralRecord[]) : []);
    setCodes(codeRes.status === 'fulfilled' ? (codeRes.value as ReferralCodeRecord[]) : []);
    setRewards(rewardRes.status === 'fulfilled' ? (rewardRes.value as ReferralRewardRecord[]) : []);
    setTransactions(txRes.status === 'fulfilled' ? (txRes.value as RewardTransactionRecord[]) : []);
    setUsers(
      usersRes.status === 'fulfilled' ? usersRes.value.items.map(normalizeAdminUser) : []
    );
    setPartialWarnings(warnings);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const userMap = useMemo(() => new Map<number, User>(users.map((u) => [u.id, u])), [users]);
  const codeMap = useMemo(() => new Map<number, ReferralCodeRecord>(codes.map((c) => [c.id, c])), [codes]);
  const referralMap = useMemo(() => new Map<number, ReferralRecord>(referrals.map((r) => [r.id, r])), [referrals]);

  const stats = useMemo(() => {
    const qualifiedOrRewarded = referrals.filter(
      (r) => r.status === 'qualified' || r.status === 'rewarded'
    ).length;
    const activeCodes = codes.filter((c) => c.is_active).length;
    const issuedRewards = rewards.filter((r) => r.is_issued).length;
    const netPoints = transactions.reduce((sum, tx) => {
      const pts = Number(tx.points) || 0;
      if (tx.transaction_type === 'debit') return sum - Math.abs(pts);
      return sum + pts;
    }, 0);
    return {
      totalReferrals: referrals.length,
      pendingReferrals: referrals.filter((r) => r.status === 'pending').length,
      qualifiedOrRewarded,
      activeCodes,
      totalCodes: codes.length,
      issuedRewards,
      totalRewards: rewards.length,
      netPoints,
    };
  }, [referrals, codes, rewards, transactions]);

  const filteredReferrals = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...referrals]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .filter((r) => {
        if (referralStatusFilter !== 'all' && r.status !== referralStatusFilter) return false;
        if (!term) return true;
        const referrer = userMap.get(r.referrer);
        const referred = r.referred_user ? userMap.get(r.referred_user) : undefined;
        const code = codeMap.get(r.referral_code);
        return [
          `#${r.id}`,
          userDisplayName(referrer, r.referrer),
          referrer?.email || '',
          referred ? userDisplayName(referred, r.referred_user) : '',
          referred?.email || '',
          code?.code || '',
          r.status,
        ]
          .join(' ')
          .toLowerCase()
          .includes(term);
      });
  }, [referrals, search, referralStatusFilter, userMap, codeMap]);

  const filteredCodes = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...codes]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .filter((c) => {
        if (codeActiveFilter === 'active' && !c.is_active) return false;
        if (codeActiveFilter === 'inactive' && c.is_active) return false;
        if (!term) return true;
        const owner = userMap.get(c.owner);
        return [
          c.code,
          userDisplayName(owner, c.owner),
          owner?.email || '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(term);
      });
  }, [codes, search, codeActiveFilter, userMap]);

  const filteredRewards = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...rewards]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .filter((rw) => {
        if (rewardIssuedFilter === 'issued' && !rw.is_issued) return false;
        if (rewardIssuedFilter === 'pending' && rw.is_issued) return false;
        if (!term) return true;
        const ref = referralMap.get(rw.referral);
        const referrer = ref ? userMap.get(ref.referrer) : undefined;
        return [
          `#${rw.id}`,
          `#${rw.referral}`,
          rw.reward_type,
          rw.currency,
          userDisplayName(referrer, ref?.referrer),
          referrer?.email || '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(term);
      });
  }, [rewards, search, rewardIssuedFilter, referralMap, userMap]);

  const filteredTransactions = useMemo(() => {
    const term = search.trim().toLowerCase();
    return [...transactions]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .filter((tx) => {
        if (txTypeFilter !== 'all' && tx.transaction_type !== txTypeFilter) return false;
        if (!term) return true;
        const user = userMap.get(tx.user);
        return [
          `#${tx.id}`,
          userDisplayName(user, tx.user),
          user?.email || '',
          tx.description,
          tx.reference,
          tx.transaction_type,
        ]
          .join(' ')
          .toLowerCase()
          .includes(term);
      });
  }, [transactions, search, txTypeFilter, userMap]);

  const handleSaveReferralStatus = async () => {
    if (!editingReferral) return;
    const key = `ref-${editingReferral.item.id}`;
    setBusyId(key);
    try {
      const payload: Record<string, unknown> = { status: editingReferral.status };
      if (
        (editingReferral.status === 'qualified' || editingReferral.status === 'rewarded') &&
        !editingReferral.item.qualified_at
      ) {
        payload.qualified_at = new Date().toISOString();
      }
      const updated = (await api.updateReferral(editingReferral.item.id, payload)) as ReferralRecord;
      setReferrals((prev) =>
        prev.map((r) => (r.id === editingReferral.item.id ? { ...r, ...updated } : r))
      );
      showToast({
        type: 'success',
        message: `Referral #${editingReferral.item.id} updated to ${editingReferral.status}.`,
      });
      setEditingReferral(null);
    } catch {
      showToast({
        type: 'error',
        title: 'Update failed',
        message: 'Could not update referral status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleCode = async (code: ReferralCodeRecord) => {
    const key = `code-${code.id}`;
    setBusyId(key);
    try {
      const updated = (await api.updateReferralCode(code.id, {
        is_active: !code.is_active,
      })) as ReferralCodeRecord;
      setCodes((prev) => prev.map((c) => (c.id === code.id ? { ...c, ...updated } : c)));
      showToast({
        type: 'success',
        message: `Referral code ${code.code} ${updated.is_active ? 'activated' : 'deactivated'}.`,
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Update failed',
        message: `Could not update code ${code.code}.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleIssueReward = async (reward: ReferralRewardRecord) => {
    const key = `reward-${reward.id}`;
    setBusyId(key);
    try {
      const updated = (await api.updateReferralReward(reward.id, {
        is_issued: true,
        issued_at: new Date().toISOString(),
      })) as ReferralRewardRecord;
      setRewards((prev) => prev.map((rw) => (rw.id === reward.id ? { ...rw, ...updated } : rw)));
      showToast({
        type: 'success',
        message: `Reward #${reward.id} marked as issued.`,
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Issue failed',
        message: `Could not mark reward #${reward.id} as issued.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const copyCode = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast({ type: 'info', message: `Copied "${value}" to clipboard.` });
    } catch {
      showToast({ type: 'warning', message: 'Clipboard access unavailable.' });
    }
  };

  const subTabs: { id: ReferralSubTab; label: string; count: number; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'referrals', label: 'Referrals', count: referrals.length, icon: Users },
    { id: 'codes', label: 'Referral Codes', count: codes.length, icon: KeyRound },
    { id: 'rewards', label: 'Rewards', count: rewards.length, icon: Gift },
    { id: 'transactions', label: 'Transactions', count: transactions.length, icon: Coins },
  ];

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      <AdminSectionHeader
        eyebrow="Growth & incentives"
        title="Referrals & rewards"
        description="Track referral attribution, manage active referral codes, issue rewards, and audit point transactions."
        actions={
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-teal-700' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {partialWarnings.length > 0 && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p>
            Some data could not be loaded: <span className="font-semibold">{partialWarnings.join(', ')}</span>.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">Total referrals</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.totalReferrals}</p>
          <p className="mt-0.5 text-[11px] text-amber-700">{stats.pendingReferrals} pending</p>
        </div>
        <div className="rounded-2xl border border-teal-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-teal-700">Qualified / rewarded</p>
          <p className="mt-1 text-2xl font-bold text-teal-700">{stats.qualifiedOrRewarded}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Converted referrals</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">Active codes</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.activeCodes}
            <span className="ml-1 text-sm font-semibold text-slate-400">/ {stats.totalCodes}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Usable referral links</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-2xs">
          <p className="text-xs font-medium text-emerald-700">Issued rewards</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {stats.issuedRewards}
            <span className="ml-1 text-sm font-semibold text-emerald-500">/ {stats.totalRewards}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Net ledger: {stats.netPoints.toLocaleString()} pts
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3" role="tablist" aria-label="Referrals and rewards sections">
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.id);
                setSearch('');
              }}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-semibold transition ${
                active
                  ? 'bg-teal-700 text-white shadow-2xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + contextual filter bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:w-80">
          <label htmlFor="referrals-search" className="sr-only">
            Search {activeTab}
          </label>
          <input
            id="referrals-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === 'referrals'
                ? 'Search referrer, referred user, or code...'
                : activeTab === 'codes'
                  ? 'Search referral code or owner...'
                  : activeTab === 'rewards'
                    ? 'Search reward type, referral ID, or user...'
                    : 'Search user, description, or reference...'
            }
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-4 text-xs outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
          />
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeTab === 'referrals' &&
            (['all', 'pending', 'qualified', 'rewarded', 'rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setReferralStatusFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  referralStatusFilter === st
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}

          {activeTab === 'codes' &&
            (['all', 'active', 'inactive'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setCodeActiveFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  codeActiveFilter === st
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}

          {activeTab === 'rewards' &&
            (['all', 'issued', 'pending'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setRewardIssuedFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  rewardIssuedFilter === st
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}

          {activeTab === 'transactions' &&
            (['all', 'credit', 'debit', 'reversal'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setTxTypeFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  txTypeFilter === st
                    ? 'bg-teal-700 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
        </div>
      </div>

      {loading ? (
        <div role="status" className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-xs text-slate-500">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-teal-700" aria-hidden="true" />
          Loading referrals and rewards...
        </div>
      ) : loadError ? (
        <div role="alert" className="space-y-2 rounded-2xl border border-rose-200 bg-white p-10 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-800">Could not load referral data</p>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          {/* REFERRALS TAB */}
          {activeTab === 'referrals' && (
            filteredReferrals.length === 0 ? (
              <div className="space-y-2 p-12 text-center">
                <Users className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-700">No referrals found</p>
                <p className="text-xs text-slate-500">Attributed referrals will appear here once submitted.</p>
              </div>
            ) : (
              <>
                <div className="space-y-3 p-3 lg:hidden">
                  {filteredReferrals.map((r) => {
                    const referrer = userMap.get(r.referrer);
                    const referred = r.referred_user ? userMap.get(r.referred_user) : undefined;
                    const code = codeMap.get(r.referral_code);
                    return (
                      <article key={r.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-semibold text-slate-400">Referral #{r.id}</p>
                            <p className="text-sm font-bold text-slate-900">
                              {userDisplayName(referrer, r.referrer)}
                            </p>
                            {referrer?.email && <p className="text-[11px] text-slate-500">{referrer.email}</p>}
                          </div>
                          {referralStatusBadge(r.status)}
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                          <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">Referred</p>
                            <p className="font-medium text-slate-800">
                              {r.referred_user
                                ? userDisplayName(referred, r.referred_user)
                                : r.signup_request
                                  ? `Signup Req #${r.signup_request}`
                                  : 'Pending signup'}
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">Code</p>
                            <p className="font-mono font-bold text-teal-700">
                              {code?.code || `#${r.referral_code}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                          <span className="text-[11px] text-slate-500">Created {formatDate(r.created_at)}</span>
                          <button
                            type="button"
                            onClick={() => setEditingReferral({ item: r, status: r.status })}
                            className="inline-flex min-h-9 items-center rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
                          >
                            Update status
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3.5">ID</th>
                        <th className="px-5 py-3.5">Referrer</th>
                        <th className="px-5 py-3.5">Referred user</th>
                        <th className="px-5 py-3.5">Code</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5">Qualified</th>
                        <th className="px-5 py-3.5">Created</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {filteredReferrals.map((r) => {
                        const referrer = userMap.get(r.referrer);
                        const referred = r.referred_user ? userMap.get(r.referred_user) : undefined;
                        const code = codeMap.get(r.referral_code);
                        return (
                          <tr key={r.id} className="hover:bg-slate-50/70">
                            <td className="px-5 py-4 font-mono text-[11px] text-slate-500">#{r.id}</td>
                            <td className="px-5 py-4">
                              <p className="font-bold text-slate-900">{userDisplayName(referrer, r.referrer)}</p>
                              {referrer?.email && <p className="text-[11px] text-slate-500">{referrer.email}</p>}
                            </td>
                            <td className="px-5 py-4">
                              {r.referred_user ? (
                                <>
                                  <p className="font-semibold text-slate-800">
                                    {userDisplayName(referred, r.referred_user)}
                                  </p>
                                  {referred?.email && <p className="text-[11px] text-slate-500">{referred.email}</p>}
                                </>
                              ) : r.signup_request ? (
                                <span className="text-[11px] text-slate-500">Signup request #{r.signup_request}</span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <span className="rounded-md bg-teal-50 px-2 py-1 font-mono text-[11px] font-bold text-teal-800">
                                {code?.code || `#${r.referral_code}`}
                              </span>
                            </td>
                            <td className="px-5 py-4">{referralStatusBadge(r.status)}</td>
                            <td className="px-5 py-4 text-[11px] text-slate-500">{formatDate(r.qualified_at)}</td>
                            <td className="px-5 py-4 text-[11px] text-slate-500">{formatDate(r.created_at)}</td>
                            <td className="px-5 py-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setEditingReferral({ item: r, status: r.status })}
                                className="rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800"
                              >
                                Update
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )
          )}

          {/* REFERRAL CODES TAB */}
          {activeTab === 'codes' && (
            filteredCodes.length === 0 ? (
              <div className="space-y-2 p-12 text-center">
                <KeyRound className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-700">No referral codes found</p>
                <p className="text-xs text-slate-500">User referral codes will appear here once generated.</p>
              </div>
            ) : (
              <>
                <div className="space-y-3 p-3 lg:hidden">
                  {filteredCodes.map((c) => {
                    const owner = userMap.get(c.owner);
                    const isBusy = busyId === `code-${c.id}`;
                    return (
                      <article key={c.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <button
                              type="button"
                              onClick={() => copyCode(c.code)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-teal-50 px-2.5 py-1 font-mono text-xs font-bold text-teal-800"
                            >
                              <span>{c.code}</span>
                              <Copy className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <p className="mt-1.5 text-sm font-bold text-slate-900">
                              {userDisplayName(owner, c.owner)}
                            </p>
                            {owner?.email && <p className="text-[11px] text-slate-500">{owner.email}</p>}
                          </div>
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                              c.is_active
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {c.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                          <span className="text-[11px] text-slate-500">Created {formatDate(c.created_at)}</span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleCode(c)}
                            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold disabled:opacity-50 ${
                              c.is_active
                                ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'bg-teal-700 text-white hover:bg-teal-800'
                            }`}
                          >
                            {isBusy && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                            {c.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3.5">Code</th>
                        <th className="px-5 py-3.5">Owner</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5">Created</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {filteredCodes.map((c) => {
                        const owner = userMap.get(c.owner);
                        const isBusy = busyId === `code-${c.id}`;
                        return (
                          <tr key={c.id} className="hover:bg-slate-50/70">
                            <td className="px-5 py-4">
                              <button
                                type="button"
                                onClick={() => copyCode(c.code)}
                                title="Copy code"
                                className="inline-flex items-center gap-1.5 rounded-md bg-teal-50 px-2.5 py-1 font-mono text-xs font-bold text-teal-800 hover:bg-teal-100"
                              >
                                <span>{c.code}</span>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </td>
                            <td className="px-5 py-4">
                              <p className="font-bold text-slate-900">{userDisplayName(owner, c.owner)}</p>
                              {owner?.email && <p className="text-[11px] text-slate-500">{owner.email}</p>}
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                                  c.is_active
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-slate-200 bg-slate-100 text-slate-600'
                                }`}
                              >
                                {c.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-[11px] text-slate-500">{formatDate(c.created_at)}</td>
                            <td className="px-5 py-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleCode(c)}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold disabled:opacity-50 ${
                                  c.is_active
                                    ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                    : 'bg-teal-700 text-white hover:bg-teal-800'
                                }`}
                              >
                                {isBusy && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                                {c.is_active ? 'Deactivate' : 'Activate'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )
          )}

          {/* REWARDS TAB */}
          {activeTab === 'rewards' && (
            filteredRewards.length === 0 ? (
              <div className="space-y-2 p-12 text-center">
                <Gift className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-700">No referral rewards found</p>
                <p className="text-xs text-slate-500">Rewards attached to qualified referrals will appear here.</p>
              </div>
            ) : (
              <>
                <div className="space-y-3 p-3 lg:hidden">
                  {filteredRewards.map((rw) => {
                    const ref = referralMap.get(rw.referral);
                    const referrer = ref ? userMap.get(ref.referrer) : undefined;
                    const isBusy = busyId === `reward-${rw.id}`;
                    return (
                      <article key={rw.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11px] font-semibold text-slate-400">
                              Reward #{rw.id} &bull; Referral #{rw.referral}
                            </p>
                            <p className="text-sm font-bold text-slate-900 capitalize">
                              {rw.reward_type.replace(/_/g, ' ')}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {referrer ? userDisplayName(referrer, ref?.referrer) : `Referrer #${ref?.referrer ?? '—'}`}
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                              rw.is_issued
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {rw.is_issued ? 'Issued' : 'Pending'}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-semibold text-slate-800">
                          <span>{formatAmount(rw.amount, rw.currency)}</span>
                          <span className="text-teal-700">{rw.points} pts</span>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                          <span className="text-[11px] text-slate-500">
                            {rw.is_issued ? `Issued ${formatDate(rw.issued_at)}` : `Created ${formatDate(rw.created_at)}`}
                          </span>
                          {!rw.is_issued && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleIssueReward(rw)}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                            >
                              {isBusy && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                              Mark issued
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3.5">ID</th>
                        <th className="px-5 py-3.5">Referral & Referrer</th>
                        <th className="px-5 py-3.5">Type</th>
                        <th className="px-5 py-3.5">Amount</th>
                        <th className="px-5 py-3.5">Points</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5">Issued at</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {filteredRewards.map((rw) => {
                        const ref = referralMap.get(rw.referral);
                        const referrer = ref ? userMap.get(ref.referrer) : undefined;
                        const isBusy = busyId === `reward-${rw.id}`;
                        return (
                          <tr key={rw.id} className="hover:bg-slate-50/70">
                            <td className="px-5 py-4 font-mono text-[11px] text-slate-500">#{rw.id}</td>
                            <td className="px-5 py-4">
                              <p className="font-bold text-slate-900">
                                {ref ? userDisplayName(referrer, ref.referrer) : `Referral #${rw.referral}`}
                              </p>
                              <p className="text-[11px] text-slate-500">Referral #{rw.referral}</p>
                            </td>
                            <td className="px-5 py-4 capitalize text-slate-800">
                              {rw.reward_type.replace(/_/g, ' ')}
                            </td>
                            <td className="px-5 py-4 font-semibold text-slate-900">
                              {formatAmount(rw.amount, rw.currency)}
                            </td>
                            <td className="px-5 py-4 font-bold text-teal-700">{rw.points} pts</td>
                            <td className="px-5 py-4">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                                  rw.is_issued
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-amber-200 bg-amber-50 text-amber-800'
                                }`}
                              >
                                {rw.is_issued ? 'Issued' : 'Pending'}
                              </span>
                            </td>
                            <td className="px-5 py-4 text-[11px] text-slate-500">{formatDate(rw.issued_at)}</td>
                            <td className="px-5 py-4 text-right whitespace-nowrap">
                              {rw.is_issued ? (
                                <span className="text-[11px] text-slate-400">Completed</span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleIssueReward(rw)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                                >
                                  {isBusy && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                                  Mark issued
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )
          )}

          {/* TRANSACTIONS TAB */}
          {activeTab === 'transactions' && (
            filteredTransactions.length === 0 ? (
              <div className="space-y-2 p-12 text-center">
                <Coins className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-700">No reward transactions found</p>
                <p className="text-xs text-slate-500">Point credits, debits, and reversals will be logged here.</p>
              </div>
            ) : (
              <>
                <div className="space-y-3 p-3 lg:hidden">
                  {filteredTransactions.map((tx) => {
                    const user = userMap.get(tx.user);
                    return (
                      <article key={tx.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-slate-900">{userDisplayName(user, tx.user)}</p>
                            {user?.email && <p className="text-[11px] text-slate-500">{user.email}</p>}
                          </div>
                          {txTypeBadge(tx.transaction_type)}
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900">
                            {tx.transaction_type === 'debit' ? '-' : '+'}
                            {Math.abs(Number(tx.points) || 0)} pts
                          </span>
                          <span className="text-[11px] text-slate-500">{formatDate(tx.created_at)}</span>
                        </div>
                        {tx.description && <p className="text-xs text-slate-600">{tx.description}</p>}
                        {tx.reference && (
                          <p className="font-mono text-[10px] text-slate-400">Ref: {tx.reference}</p>
                        )}
                      </article>
                    );
                  })}
                </div>

                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3.5">ID</th>
                        <th className="px-5 py-3.5">User</th>
                        <th className="px-5 py-3.5">Type</th>
                        <th className="px-5 py-3.5">Points</th>
                        <th className="px-5 py-3.5">Description</th>
                        <th className="px-5 py-3.5">Reference</th>
                        <th className="px-5 py-3.5">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {filteredTransactions.map((tx) => {
                        const user = userMap.get(tx.user);
                        const isDebit = tx.transaction_type === 'debit';
                        return (
                          <tr key={tx.id} className="hover:bg-slate-50/70">
                            <td className="px-5 py-4 font-mono text-[11px] text-slate-500">#{tx.id}</td>
                            <td className="px-5 py-4">
                              <p className="font-bold text-slate-900">{userDisplayName(user, tx.user)}</p>
                              {user?.email && <p className="text-[11px] text-slate-500">{user.email}</p>}
                            </td>
                            <td className="px-5 py-4">{txTypeBadge(tx.transaction_type)}</td>
                            <td className={`px-5 py-4 font-bold ${isDebit ? 'text-rose-600' : 'text-emerald-700'}`}>
                              {isDebit ? '-' : '+'}
                              {Math.abs(Number(tx.points) || 0)} pts
                            </td>
                            <td className="max-w-xs px-5 py-4 text-[11px] text-slate-600">
                              {tx.description || <span className="text-slate-400">—</span>}
                            </td>
                            <td className="px-5 py-4 font-mono text-[11px] text-slate-500">
                              {tx.reference || (tx.reward ? `Reward #${tx.reward}` : '—')}
                            </td>
                            <td className="px-5 py-4 text-[11px] text-slate-500 whitespace-nowrap">
                              {formatDate(tx.created_at)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )
          )}
        </div>
      )}

      <AdminModal
        open={Boolean(editingReferral)}
        onClose={() => setEditingReferral(null)}
        closeDisabled={editingReferral ? busyId === `ref-${editingReferral.item.id}` : false}
        title={editingReferral ? `Update referral #${editingReferral.item.id}` : 'Update referral'}
        description={
          editingReferral
            ? `Referrer: ${userDisplayName(
                userMap.get(editingReferral.item.referrer),
                editingReferral.item.referrer
              )}`
            : undefined
        }
        titleId="referral-status-modal-title"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingReferral(null)}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={Boolean(editingReferral && busyId === `ref-${editingReferral.item.id}`)}
              onClick={handleSaveReferralStatus}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-5 text-xs font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-60"
            >
              {editingReferral && busyId === `ref-${editingReferral.item.id}` && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>Save status</span>
            </button>
          </>
        }
      >
        {editingReferral && (
          <div className="space-y-3">
            <label htmlFor="referral-status-select" className="block text-xs font-semibold text-slate-700">
              Referral status
            </label>
            <select
              id="referral-status-select"
              value={editingReferral.status}
              onChange={(e) =>
                setEditingReferral((prev) =>
                  prev ? { ...prev, status: e.target.value as ReferralStatus } : null
                )
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
            >
              {REFERRAL_STATUSES.map((st) => (
                <option key={st.value} value={st.value}>
                  {st.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Marking a referral as qualified or rewarded will automatically record the qualification timestamp if unset.
            </p>
          </div>
        )}
      </AdminModal>
    </div>
  );
};
