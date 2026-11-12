import React, { useState } from 'react';
import { 
  Sparkles, 
  Search, 
  Plus, 
  Check, 
  CheckCircle2, 
  DollarSign, 
  Users, 
  Edit2, 
  Sliders,
  Star
} from 'lucide-react';
import { mockMembershipTiers } from '../../services/mockData';
import { MembershipTier } from '../../types';

export const AdminMemberships: React.FC = () => {
  const [tiers, setTiers] = useState<MembershipTier[]>(mockMembershipTiers);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTier, setNewTier] = useState({
    name: '',
    price: 39.00,
    interval: 'monthly' as 'monthly' | 'yearly',
    features: ['Access to all foundational web development courses', 'Community discussion participation']
  });

  const handleTogglePopular = (id: number) => {
    setTiers(prev => prev.map(t => ({
      ...t,
      is_popular: t.id === id ? !t.is_popular : false
    })));
  };

  const handleAddTier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTier.name) return;

    const created: MembershipTier = {
      id: Date.now(),
      name: newTier.name,
      price: Number(newTier.price),
      interval: newTier.interval,
      active_members: 0,
      features: newTier.features,
      is_popular: false
    };

    setTiers([...tiers, created]);
    setShowAddModal(false);
    setNewTier({
      name: '',
      price: 39.00,
      interval: 'monthly',
      features: ['Access to foundational web courses', 'Community discussion participation']
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Recurring Revenue Architecture</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Membership Tiers & Pricing Plans
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure subscription tiers, feature entitlement matrices, monthly/annual rates, and plan packaging.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Membership Plan</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Configured Plans</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{tiers.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Active on pricing page</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Active Subscribers</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {tiers.reduce((acc, t) => acc + t.active_members, 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Monthly recurring base</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Estimated Monthly MRR</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            ${tiers.reduce((acc, t) => acc + (t.interval === 'monthly' ? t.price * t.active_members : (t.price / 12) * t.active_members), 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">+8.4% MRR growth</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Avg Retention Life</span>
          <p className="text-2xl font-black text-purple-600 mt-1">9.4 Months</p>
          <span className="text-[11px] text-slate-400 mt-1 block">High subscriber stickiness</span>
        </div>
      </div>

      {/* Tiers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {tiers.map(tier => (
          <div
            key={tier.id}
            className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between border transition-all relative ${
              tier.is_popular
                ? 'bg-slate-900 text-white border-slate-900 shadow-xl'
                : 'bg-white text-slate-900 border-slate-200 shadow-2xs hover:border-slate-300'
            }`}
          >
            {tier.is_popular && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-indigo-600 text-white font-black text-[10px] uppercase tracking-wider rounded-full shadow-md">
                Most Popular Choice
              </span>
            )}

            <div>
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">{tier.name}</h3>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                  tier.is_popular ? 'bg-slate-800 text-indigo-400' : 'bg-indigo-50 text-indigo-700'
                }`}>
                  {tier.active_members.toLocaleString()} members
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-black">${tier.price}</span>
                <span className={`text-xs ${tier.is_popular ? 'text-slate-400' : 'text-slate-500'}`}>
                  /{tier.interval === 'monthly' ? 'month' : 'year'}
                </span>
              </div>

              <div className="mt-6 space-y-3">
                <p className={`text-[11px] font-bold uppercase tracking-wider ${
                  tier.is_popular ? 'text-slate-400' : 'text-slate-400'
                }`}>
                  Included Entitlements:
                </p>
                {tier.features.map((feat, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-xs">
                    <Check className={`w-4 h-4 shrink-0 mt-0.5 ${
                      tier.is_popular ? 'text-indigo-400' : 'text-indigo-600'
                    }`} />
                    <span className={tier.is_popular ? 'text-slate-300' : 'text-slate-600'}>
                      {feat}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200/20 flex items-center justify-between gap-3">
              <button
                onClick={() => handleTogglePopular(tier.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  tier.is_popular
                    ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {tier.is_popular ? 'Remove Badge' : 'Set as Popular'}
              </button>

              <button className={`px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                tier.is_popular
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
              }`}>
                Edit Plan
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Create Membership Tier</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Specify pricing interval and entitled platform features.
            </p>

            <form onSubmit={handleAddTier} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Tier Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. VIP Founders Circle"
                  value={newTier.name}
                  onChange={(e) => setNewTier({ ...newTier, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Price ($USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newTier.price}
                    onChange={(e) => setNewTier({ ...newTier, price: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Interval</label>
                  <select
                    value={newTier.interval}
                    onChange={(e) => setNewTier({ ...newTier, interval: e.target.value as 'monthly' | 'yearly' })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-semibold text-slate-700"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md shadow-indigo-200 cursor-pointer"
                >
                  Publish Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
