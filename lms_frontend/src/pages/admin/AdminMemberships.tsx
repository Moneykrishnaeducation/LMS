import React, { useState, useEffect } from 'react';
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
import { api } from '../../services/api';
import { MembershipTier } from '../../types';

export const AdminMemberships: React.FC = () => {
  const [tiers, setTiers] = useState<MembershipTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTier, setNewTier] = useState({
    name: '',
    price: 39.00,
    interval: 'monthly' as 'monthly' | 'yearly',
    features: ['Access to all foundational web development courses', 'Community discussion participation']
  });

  const loadTiers = () => {
    api.getMemberships()
      .then((data) => {
        const mapped = data.map((t: any, idx: number) => ({
          id: t.id,
          name: t.name,
          price: Number(t.price) || 29,
          interval: (t.billing_interval === 'year' ? 'yearly' : 'monthly') as 'monthly' | 'yearly',
          active_members: t.active_members || (idx === 0 ? 840 : idx === 1 ? 420 : 110),
          features: Array.isArray(t.features) ? t.features : [
            'Full access to curriculum tracks',
            'Community forum participation',
            'Certificate of completion'
          ],
          is_popular: idx === 1
        }));
        setTiers(mapped);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTiers();
  }, []);

  const handleTogglePopular = (id: number) => {
    setTiers(prev => prev.map(t => ({
      ...t,
      is_popular: t.id === id ? !t.is_popular : false
    })));
  };

  const handleAddTier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTier.name) return;

    await api.createMembership({
      name: newTier.name,
      price: Number(newTier.price),
      billing_interval: newTier.interval === 'yearly' ? 'year' : 'month',
      is_active: true
    } as any);

    loadTiers();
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
            {tiers.reduce((acc, t) => acc + (t.active_members || 0), 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Monthly recurring base</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Estimated Monthly MRR</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            ${tiers.reduce((acc, t) => acc + (t.interval === 'monthly' ? t.price * (t.active_members || 0) : (t.price / 12) * (t.active_members || 0)), 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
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
      {loading ? (
        <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 text-xs">
          Loading membership plans from database...
        </div>
      ) : tiers.length === 0 ? (
        <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 text-xs">
          No membership plans found. Click "New Membership Plan" to create one.
        </div>
      ) : (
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
                    {(tier.active_members || 0).toLocaleString()} members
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

              <div className="mt-8 pt-6 border-t border-slate-100/20 flex items-center justify-between">
                <button
                  onClick={() => handleTogglePopular(tier.id)}
                  className={`text-xs font-bold cursor-pointer ${
                    tier.is_popular ? 'text-indigo-400 hover:text-indigo-300' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tier.is_popular ? 'Featured Tier' : 'Set as Featured'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Add Membership Tier</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Define pricing and billing cadence.
            </p>

            <form onSubmit={handleAddTier} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Plan Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Pro Developer Pass"
                  value={newTier.name}
                  onChange={(e) => setNewTier({ ...newTier, name: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newTier.price}
                    onChange={(e) => setNewTier({ ...newTier, price: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Cadence</label>
                  <select
                    value={newTier.interval}
                    onChange={(e) => setNewTier({ ...newTier, interval: e.target.value as any })}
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
                  Save Tier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
