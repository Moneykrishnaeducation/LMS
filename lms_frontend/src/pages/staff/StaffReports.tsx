import React, { useEffect, useState } from 'react';
import { 
  BarChart3, 
  DollarSign, 
  TrendingUp, 
  Users, 
  ArrowUpRight, 
  Download, 
  Calendar,
  CreditCard
} from 'lucide-react';
import { api } from '../../services/api';

export const StaffReports: React.FC = () => {
  const [reports, setReports] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await api.getStaffReports();
      setReports(data);
      setLoading(false);
    };
    load();
  }, []);

  if (loading || !reports) {
    return <div className="p-8 text-xs text-slate-400">Loading revenue reports...</div>;
  }

  const maxRevenue = Math.max(...reports.monthly_earnings.map((m: any) => m.revenue));

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-2">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Monetization & Analytics</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Instructor Revenue & Performance Reports
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Examine month-over-month course revenue, student acquisition rates, and payout statements.
          </p>
        </div>

        <button
          onClick={() => alert('Downloading official CSV financial statements...')}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs flex items-center gap-2 self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Export Financial CSV</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-medium text-slate-500">Gross Royalties</span>
          <p className="text-2xl font-black text-slate-900 mt-2">$134,320.00</p>
          <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-1">
            <TrendingUp className="w-3.5 h-3.5" />
            +22.5% YoY
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-medium text-slate-500">Monthly Payout</span>
          <p className="text-2xl font-black text-slate-900 mt-2">$34,520.00</p>
          <span className="text-[11px] text-slate-400">Direct deposit scheduled</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-medium text-slate-500">Refund Rate</span>
          <p className="text-2xl font-black text-emerald-600 mt-2">0.8%</p>
          <span className="text-[11px] text-slate-400">Industry benchmark: 4.5%</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-medium text-slate-500">Student LTV</span>
          <p className="text-2xl font-black text-slate-900 mt-2">$88.40</p>
          <span className="text-[11px] text-slate-400">Average lifetime value</span>
        </div>
      </div>

      {/* Monthly Earnings Chart */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Monthly Revenue Growth</h3>
            <p className="text-xs text-slate-500">Gross revenue generated across your courses ($ USD)</p>
          </div>
          <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
            Past 6 Months
          </span>
        </div>

        <div className="flex items-end justify-between h-56 pt-8 px-4 border-b border-slate-100 gap-3 sm:gap-6">
          {reports.monthly_earnings.map((m: any) => {
            const heightPercent = Math.round((m.revenue / maxRevenue) * 100);
            return (
              <div key={m.month} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                <span className="text-[10px] font-bold text-slate-400 group-hover:text-indigo-600 transition-colors">
                  ${(m.revenue / 1000).toFixed(1)}k
                </span>
                <div className="w-full max-w-[48px] bg-slate-100 rounded-t-xl overflow-hidden h-full flex items-end">
                  <div
                    className="w-full bg-gradient-to-t from-indigo-600 to-indigo-500 group-hover:from-indigo-700 group-hover:to-indigo-600 transition-all duration-300 rounded-t-xl"
                    style={{ height: `${heightPercent}%` }}
                  ></div>
                </div>
                <span className="text-xs font-semibold text-slate-600 mt-1">{m.month}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Performing Programs Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Top Performing Offerings</h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Course Program</th>
                <th className="px-6 py-3.5">Total Learners</th>
                <th className="px-6 py-3.5">Avg. Rating</th>
                <th className="px-6 py-3.5 text-right">Lifetime Earnings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {reports.top_courses.map((course: any, i: number) => (
                <tr key={i} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-900">
                    {course.title}
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-900">
                    {course.students.toLocaleString()}
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-bold text-amber-500">★ {course.rating}</span>
                  </td>
                  <td className="px-6 py-4 text-right font-black text-slate-900">
                    ${course.revenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
