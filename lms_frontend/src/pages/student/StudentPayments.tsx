import React, { useEffect, useState } from 'react';
import { CreditCard, Download, ExternalLink, CheckCircle2, DollarSign } from 'lucide-react';
import { api } from '../../services/api';
import { StudentPaymentRecord } from '../../types';

export const StudentPayments: React.FC = () => {
  const [payments, setPayments] = useState<StudentPaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await api.getStudentPayments();
      setPayments(data);
      setLoading(false);
    };
    load();
  }, []);

  const totalSpent = payments.reduce((acc, p) => acc + Number(p.amount || 0), 0);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-2">
          <CreditCard className="w-3.5 h-3.5" />
          <span>Billing & Orders</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Payment History & Receipts
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          View all your course purchases, downloadable tax receipts, and payment transactions.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Total Lifetime Investment</span>
          <p className="text-2xl font-black text-slate-900 mt-2">${totalSpent.toFixed(2)}</p>
          <span className="text-[11px] text-slate-400">Across {payments.length} transactions</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Payment Gateway</span>
          <p className="text-base font-bold text-slate-900 mt-2">
            {payments.length > 0 ? (payments[0].payment_method || 'Online Payment') : 'Direct Checkout'}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold">
            {payments.length > 0 ? 'Secure 256-bit SSL' : 'Verified Gateway'}
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Money-Back Guarantee</span>
          <p className="text-base font-bold text-slate-900 mt-2">100% Protected</p>
          <span className="text-[11px] text-slate-400">30-day refund window on all programs</span>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Billing History</h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Invoice #</th>
                <th className="px-6 py-3.5">Item / Program</th>
                <th className="px-6 py-3.5">Date</th>
                <th className="px-6 py-3.5">Amount</th>
                <th className="px-6 py-3.5">Payment Method</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">Loading payment receipts...</td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">No payment receipts found.</td>
                </tr>
              ) : (
                payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 font-mono font-bold text-emerald-600">
                    {p.invoice_number}
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-900 max-w-xs truncate">
                    {p.course_title}
                  </td>
                  <td className="px-6 py-4 text-slate-500">
                    {p.date}
                  </td>
                  <td className="px-6 py-4 font-black text-slate-900">
                    ${Number(p.amount || 0).toFixed(2)}
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-[11px]">
                    {p.payment_method}
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                      {p.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => alert(`Downloading official PDF tax receipt for ${p.invoice_number}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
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
