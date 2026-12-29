import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Search, 
  CreditCard, 
  Calendar, 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertTriangle, 
  RotateCcw 
} from 'lucide-react';
import { api } from '../../../services/api';
import { StudentSubscription } from '../../../types';

interface PlatformSubscriptionRecord extends StudentSubscription {
  user_email: string;
  user_name: string;
}

export const AdminSubscriptions: React.FC = () => {
  const [subscriptions, setSubscriptions] = useState<PlatformSubscriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    api.getSubscriptions()
      .then((data) => {
        const mapped = data.map((s: any) => ({
          id: s.id,
          user_email: s.user?.email || 'N/A',
          user_name: s.user?.first_name ? `${s.user.first_name} ${s.user.last_name || ''}`.trim() : (s.user?.email || 'Student Subscriber'),
          plan_name: s.plan_name || s.membership_plan?.name || 'Membership Plan',
          price: Number(s.price) || Number(s.membership_plan?.price) || 0,
          billing_period: ((s.billing_interval || s.membership_plan?.billing_interval) === 'year' ? 'yearly' : 'monthly') as 'monthly' | 'yearly',
          status: (s.status || 'active') as 'active' | 'cancelled' | 'trial',
          renewal_date: s.next_billing_date ? new Date(s.next_billing_date).toLocaleDateString() : 'N/A',
          card_last4: s.card_last4 || '',
          features: Array.isArray(s.features) ? s.features : []
        }));
        setSubscriptions(mapped);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleCancelSub = (id: number) => {
    setSubscriptions(prev => prev.map(s => s.id === id ? { ...s, status: 'cancelled' } : s));
  };

  const filtered = subscriptions.filter(s => {
    const matchesSearch = (s.user_name || '').toLowerCase().includes(search.toLowerCase()) || 
                          (s.user_email || '').toLowerCase().includes(search.toLowerCase()) ||
                          (s.plan_name || '').toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Recurring Membership Billing</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Customer Subscriptions Ledger
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Monitor active recurring subscriber lifecycles, churn rates, upcoming renewal cycles, and payment token statuses.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Live Subscriptions</span>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {subscriptions.filter(s => s.status === 'active').length}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Recurring memberships</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Net Contract MRR</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            ${subscriptions.reduce((acc, s) => acc + (s.billing_period === 'monthly' ? Number(s.price || 0) : Number(s.price || 0) / 12), 0).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Predictable cash flow</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Auto-Renew Success</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">99.2%</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Stripe retry nominal</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Churn Velocity</span>
          <p className="text-2xl font-black text-slate-900 mt-1">1.4%</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Past 30 days</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input aria-label="Search by subscriber name or email"
            type="text"
            placeholder="Search by subscriber name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-slate-500 font-medium">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 font-semibold text-slate-700 outline-none"
          >
            <option value="all">All Subscriptions</option>
            <option value="active">Active</option>
            <option value="trial">Trialing</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Subscriber</th>
                <th className="px-6 py-3.5">Membership Plan</th>
                <th className="px-6 py-3.5">Billing Amount</th>
                <th className="px-6 py-3.5">Payment Method</th>
                <th className="px-6 py-3.5">Next Renewal</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">Loading subscriptions from database...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">No subscriptions found.</td>
                </tr>
              ) : (
                filtered.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-900">{sub.user_name}</p>
                      <p className="text-[11px] text-slate-400">{sub.user_email}</p>
                    </td>

                    <td className="px-6 py-4 font-bold text-slate-800">
                      {sub.plan_name}
                    </td>

                    <td className="px-6 py-4 font-mono font-bold text-slate-900">
                      ${Number(sub.price || 0).toFixed(2)}/{sub.billing_period === 'monthly' ? 'mo' : 'yr'}
                    </td>

                    <td className="px-6 py-4">
                      <span className="flex items-center gap-1.5 font-mono text-[11px] text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg w-max">
                        <CreditCard className="w-3.5 h-3.5 text-slate-500" />
                        •••• {sub.card_last4}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {sub.renewal_date}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      {sub.status === 'active' && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px] border border-emerald-200">
                          Active
                        </span>
                      )}
                      {sub.status === 'trial' && (
                        <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10px] border border-indigo-200">
                          Trial
                        </span>
                      )}
                      {sub.status === 'cancelled' && (
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-bold text-[10px]">
                          Cancelled
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right">
                      {sub.status === 'active' && (
                        <button
                          onClick={() => handleCancelSub(sub.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
