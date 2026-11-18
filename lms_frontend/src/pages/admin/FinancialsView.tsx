import React, { useEffect, useState } from 'react';
import { CreditCard, Tag, Plus, CheckCircle, Clock } from 'lucide-react';
import { api } from '../../services/api';
import { Order, Coupon } from '../../types';

export const FinancialsView: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [newCode, setNewCode] = useState('');
  const [discountVal, setDiscountVal] = useState(25);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const [ordList, cpnList] = await Promise.all([
        api.getOrders(),
        api.getCoupons(),
      ]);
      setOrders(ordList);
      setCoupons(cpnList);
      setLoading(false);
    };
    load();
  }, []);

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim()) return;

    await api.createCoupon({
      code: newCode.toUpperCase().trim(),
      discount_type: 'percentage',
      discount_value: discountVal,
      max_uses: 100,
      valid_from: new Date().toISOString(),
      valid_until: new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString(),
      is_active: true,
    } as any);

    const cpnList = await api.getCoupons();
    setCoupons(cpnList);
    setNewCode('');
  };

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b border-slate-200">
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Financials, Orders & Coupon Management
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Monitor incoming Stripe transactions, customer invoices, and promotional coupon codes.
        </p>
      </div>

      {/* Coupon Code Creator & Active Promo Codes */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Tag className="w-4 h-4 text-indigo-600" />
            <h3 className="font-bold text-slate-900 text-sm">Create Promo Code</h3>
          </div>

          <form onSubmit={handleCreateCoupon} className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="font-bold text-slate-700">Coupon Code</label>
              <input
                type="text"
                placeholder="e.g. FLASH30"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none uppercase font-mono font-bold"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700">Discount Percentage (%)</label>
              <input
                type="number"
                min={5}
                max={90}
                value={discountVal}
                onChange={(e) => setDiscountVal(Number(e.target.value))}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-bold"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-200 transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Create Coupon</span>
            </button>
          </form>
        </div>

        {/* Active coupons list */}
        <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
          <h3 className="font-bold text-slate-900 text-sm">Active Promotional Campaigns</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {coupons.map((cpn) => (
              <div
                key={cpn.id}
                className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-sm text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                      {cpn.code}
                    </span>
                    <span className="text-xs font-bold text-emerald-600">
                      {cpn.discount_value}% OFF
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Used {cpn.times_used} of {cpn.max_uses} times
                  </p>
                </div>
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900">Recent Platform Transactions</h3>
            <p className="text-xs text-slate-500">Settled purchases across all course offerings</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Order ID</th>
                <th className="px-6 py-3.5">Customer</th>
                <th className="px-6 py-3.5">Course Program</th>
                <th className="px-6 py-3.5">Amount</th>
                <th className="px-6 py-3.5">Method</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 font-mono font-bold text-indigo-600">
                    {order.order_number}
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-900">{order.student_name}</p>
                    <p className="text-[11px] text-slate-400">{order.student_email}</p>
                  </td>
                  <td className="px-6 py-4 max-w-xs truncate font-medium">
                    {order.course_title}
                  </td>
                  <td className="px-6 py-4 font-black text-slate-900">
                    ${Number(order.amount || 0).toFixed(2)}
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-[11px]">
                    {order.payment_method}
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                      {order.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right text-slate-400 text-[11px]">
                    {new Date(order.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
