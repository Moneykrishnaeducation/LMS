import React, { useState, useEffect } from 'react';
import { 
  Tag, 
  Search, 
  Plus, 
  Copy, 
  Check, 
  Calendar, 
  Percent, 
  DollarSign, 
  CheckCircle, 
  XCircle, 
  Clock 
} from 'lucide-react';
import { api } from '../../../services/api';
import { Coupon } from '../../../types';

export const AdminCoupons: React.FC = () => {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discount_type: 'percentage' as 'percentage' | 'fixed',
    discount_value: 20,
    max_uses: 500,
    valid_until: '2026-12-31'
  });

  const loadCoupons = () => {
    api.getCoupons()
      .then((data) => {
        const mapped = data.map((c: any) => ({
          id: c.id,
          code: c.code,
          discount_type: c.discount_type || 'percentage',
          discount_value: Number(c.discount_value) || 0,
          max_uses: c.usage_limit || c.max_uses || 100,
          times_used: c.times_used || 0,
          valid_from: c.valid_from ? new Date(c.valid_from).toISOString().split('T')[0] : '',
          valid_until: c.valid_until ? new Date(c.valid_until).toISOString().split('T')[0] : '',
          is_active: c.is_active !== undefined ? c.is_active : true
        }));
        setCoupons(mapped);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCoupons();
  }, []);

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleToggleActive = async (id: number) => {
    const coupon = coupons.find(c => c.id === id);
    if (!coupon) return;
    const newStatus = !coupon.is_active;
    setCoupons(prev => prev.map(c => c.id === id ? { ...c, is_active: newStatus } : c));
    await api.toggleCouponActive(id, newStatus);
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCoupon.code) return;

    await api.createCoupon({
      code: newCoupon.code.toUpperCase().replace(/\s+/g, ''),
      discount_type: newCoupon.discount_type,
      discount_value: Number(newCoupon.discount_value),
      max_uses: Number(newCoupon.max_uses),
      valid_from: new Date().toISOString(),
      valid_until: new Date(newCoupon.valid_until).toISOString(),
      is_active: true
    } as any);

    loadCoupons();
    setShowAddModal(false);
    setNewCoupon({
      code: '',
      discount_type: 'percentage',
      discount_value: 20,
      max_uses: 500,
      valid_until: '2026-12-31'
    });
  };

  const filtered = coupons.filter(c => (c.code || '').toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-2">
            <Tag className="w-3.5 h-3.5" />
            <span>Discounts & Conversions Engine</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Promotional Coupons & Vouchers
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Generate campaign promo codes, set redemption caps, configure percentage discounts, and track affiliate redemption rates.
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-200 flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Coupon Code</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Active Coupons</span>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {coupons.filter(c => c.is_active).length}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Live in checkout engine</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Redemptions</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {coupons.reduce((acc, c) => acc + (c.times_used || 0), 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Times successfully claimed</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Average Discount</span>
          <p className="text-2xl font-black text-amber-600 mt-1">
            {coupons.length > 0 
              ? `${Math.round(coupons.reduce((sum, c) => sum + (c.discount_value || 0), 0) / coupons.length)}%` 
              : '0%'}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Across active promotions</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Max Redeem Pool</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {coupons.reduce((acc, c) => acc + (c.max_uses || 0), 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Allocated capacity</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input aria-label="Search coupon code"
            type="text"
            placeholder="Search coupon code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Coupons Grid */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 text-xs">
          Loading coupons from database...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-slate-200 text-xs">
          No coupon codes found. Click "Create Coupon Code" to add one.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(coupon => (
            <div
              key={coupon.id}
              className={`p-6 rounded-3xl border transition-all flex flex-col justify-between ${
                coupon.is_active
                  ? 'bg-white border-slate-200 shadow-2xs hover:border-slate-300'
                  : 'bg-slate-50 border-slate-200 opacity-60'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono font-black text-lg px-3 py-1 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-200 tracking-wider">
                    {coupon.code}
                  </span>
                  <button
                    onClick={() => handleCopy(coupon.code)}
                    className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Copy Code"
                  >
                    {copiedCode === coupon.code ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>

                <div className="mt-4">
                  <span className="text-3xl font-black text-slate-900">
                    {coupon.discount_type === 'percentage' ? `${coupon.discount_value}% OFF` : `$${coupon.discount_value} OFF`}
                  </span>
                  <p className="text-xs text-slate-400 mt-1">
                    Redeemed {coupon.times_used || 0} {coupon.max_uses ? `of ${coupon.max_uses} times (${Math.round(((coupon.times_used || 0) / coupon.max_uses) * 100)}%)` : 'times'}
                  </p>

                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-2">
                    <div
                      className="bg-emerald-500 h-full rounded-full"
                      style={{ width: `${coupon.max_uses ? Math.min(100, ((coupon.times_used || 0) / coupon.max_uses) * 100) : 100}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    Expires: {coupon.valid_until}
                  </span>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                  coupon.is_active
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}>
                  {coupon.is_active ? 'Active' : 'Disabled'}
                </span>

                <button
                  onClick={() => handleToggleActive(coupon.id)}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {coupon.is_active ? 'Deactivate' : 'Reactivate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Coupon Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100">
            <h3 className="text-lg font-bold text-slate-900">Create Promotional Coupon</h3>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Set discount rates and maximum redemptions.
            </p>

            <form onSubmit={handleCreateCoupon} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Promo Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. FLASH50"
                  value={newCoupon.code}
                  onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })}
                  className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-mono font-bold uppercase tracking-wider"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Type</label>
                  <select
                    value={newCoupon.discount_type}
                    onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value as 'percentage' | 'fixed' })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-semibold text-slate-700"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount ($)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Discount Value</label>
                  <input
                    type="number"
                    required
                    value={newCoupon.discount_value}
                    onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Redemption Limit</label>
                  <input
                    type="number"
                    value={newCoupon.max_uses}
                    onChange={(e) => setNewCoupon({ ...newCoupon, max_uses: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Expiry Date</label>
                  <input
                    type="date"
                    value={newCoupon.valid_until}
                    onChange={(e) => setNewCoupon({ ...newCoupon, valid_until: e.target.value })}
                    className="w-full mt-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500"
                  />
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
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md shadow-emerald-200 cursor-pointer"
                >
                  Create Code
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
