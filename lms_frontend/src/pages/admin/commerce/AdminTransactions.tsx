import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  Search, 
  Download, 
  CheckCircle, 
  XCircle, 
  RotateCcw, 
  ArrowUpRight, 
  Clock, 
  DollarSign, 
  Filter 
} from 'lucide-react';
import { api } from '../../../services/api';
import { Order } from '../../../types';

export const AdminTransactions: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    api.getOrders()
      .then((data) => {
        const mapped = data.map((o: any) => ({
          id: o.id,
          order_number: o.order_number || `ORD-${o.id}`,
          student_name: o.user?.first_name ? `${o.user.first_name} ${o.user.last_name || ''}`.trim() : (o.user?.email || 'N/A'),
          student_email: o.user?.email || 'N/A',
          course_title: (o.items && o.items[0]?.item_name) || o.course_title || 'General Order',
          amount: Number(o.total_amount) || Number(o.amount) || 0,
          status: (o.status === 'completed' ? 'succeeded' : o.status || 'succeeded') as 'succeeded' | 'pending' | 'failed' | 'refunded',
          payment_method: o.payment_method || 'Payment Gateway',
          created_at: o.created_at || new Date().toISOString()
        }));
        setOrders(mapped);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleRefund = (id: number) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: 'refunded' } : o));
  };

  const filtered = orders.filter(o => {
    const matchesSearch = (o.order_number || '').toLowerCase().includes(search.toLowerCase()) || 
                          (o.student_name || '').toLowerCase().includes(search.toLowerCase()) ||
                          (o.student_email || '').toLowerCase().includes(search.toLowerCase()) ||
                          (o.course_title || '').toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || o.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-2">
            <CreditCard className="w-3.5 h-3.5" />
            <span>Financials & Audit Ledger</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Transactions & Invoicing
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Complete transaction history across one-off course checkouts, subscription invoices, and processed refunds.
          </p>
        </div>

        <button className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs flex items-center gap-2 self-start sm:self-auto cursor-pointer">
          <Download className="w-4 h-4 text-emerald-600" />
          <span>Export CSV Statement</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Transactions</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{orders.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {orders.filter(o => o.status === 'succeeded').length} Succeeded
          </span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Gross Settlement</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            ${orders.reduce((acc, o) => acc + (o.status === 'succeeded' ? Number(o.amount || 0) : 0), 0).toFixed(2)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">All settled transactions</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Average Order Value</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            ${orders.filter(o => o.status === 'succeeded').length > 0 
              ? (orders.filter(o => o.status === 'succeeded').reduce((acc, o) => acc + Number(o.amount || 0), 0) / orders.filter(o => o.status === 'succeeded').length).toFixed(2)
              : '0.00'}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">AOV metric</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Refund Claims</span>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {orders.filter(o => o.status === 'refunded').length}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Under 30-day guarantee</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input aria-label="Search order #, customer, course"
            type="text"
            placeholder="Search order #, customer, course..."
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
            <option value="all">All Orders</option>
            <option value="succeeded">Succeeded</option>
            <option value="pending">Pending</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Invoice #</th>
                <th className="px-6 py-3.5">Customer</th>
                <th className="px-6 py-3.5">Item Purchased</th>
                <th className="px-6 py-3.5">Amount</th>
                <th className="px-6 py-3.5">Method</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">Loading orders from database...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">No transactions recorded yet.</td>
                </tr>
              ) : (
                filtered.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 font-mono font-bold text-indigo-700">
                      {order.order_number}
                    </td>

                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-900">{order.student_name}</p>
                      <p className="text-[11px] text-slate-400 font-normal">{order.student_email}</p>
                    </td>

                    <td className="px-6 py-4 font-bold text-slate-800 line-clamp-1 max-w-xs">
                      {order.course_title}
                    </td>

                    <td className="px-6 py-4 font-mono font-bold text-slate-900">
                      ${Number(order.amount || 0).toFixed(2)}
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      <span className="capitalize">{order.payment_method}</span>
                    </td>

                    <td className="px-6 py-4">
                      {order.status === 'succeeded' && (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                          <CheckCircle className="w-3.5 h-3.5" />
                          Paid
                        </span>
                      )}
                      {order.status === 'refunded' && (
                        <span className="inline-flex items-center gap-1 text-rose-500 font-bold">
                          <RotateCcw className="w-3.5 h-3.5" />
                          Refunded
                        </span>
                      )}
                      {order.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 text-amber-500 font-bold">
                          <Clock className="w-3.5 h-3.5" />
                          Pending
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right space-x-2">
                      {order.status === 'succeeded' && (
                        <button
                          onClick={() => handleRefund(order.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          Refund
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
