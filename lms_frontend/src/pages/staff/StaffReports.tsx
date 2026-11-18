import React, { useEffect, useState } from 'react';
import { 
  BarChart3, 
  DollarSign, 
  TrendingUp, 
  Users, 
  ArrowUpRight, 
  Download, 
  Calendar,
  CreditCard,
  BookOpen
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, Order } from '../../types';

export const StaffReports: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [dailyAnalytics, setDailyAnalytics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.getCourses(),
      api.getOrders(),
      api.getStaffReports()
    ]).then(([courseData, orderData, reportData]) => {
      setCourses(courseData);
      setOrders(orderData);
      if (reportData?.daily_analytics) {
        setDailyAnalytics(reportData.daily_analytics);
      }
    }).finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-xs text-slate-400">Loading performance reports...</div>;
  }

  const succeededOrders = orders.filter(o => o.status === 'succeeded');
  const totalRevenue = succeededOrders.reduce((acc, o) => acc + Number(o.amount || 0), 0);
  const totalStudents = courses.reduce((acc, c) => acc + (c.students_count || 0), 0);
  const avgOrderValue = succeededOrders.length > 0 ? (totalRevenue / succeededOrders.length) : 0;
  const refundRate = orders.length > 0 
    ? ((orders.filter(o => o.status === 'refunded').length / orders.length) * 100).toFixed(1) 
    : '0.0';

  const chartItems = dailyAnalytics.length > 0
    ? dailyAnalytics.slice(0, 6).map((item, idx) => ({
        label: item.analytics_date ? new Date(item.analytics_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : `Day ${idx + 1}`,
        revenue: Number(item.total_revenue || 0),
      }))
    : [];
  const maxRevenue = Math.max(...chartItems.map(m => m.revenue), 1);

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
            Examine course revenue, student acquisition rates, and payout statements.
          </p>
        </div>

        <button
          onClick={() => alert('Downloading official CSV financial statements...')}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export Financial CSV</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-medium text-slate-500">Gross Royalties</span>
          <p className="text-2xl font-black text-slate-900 mt-2">${totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-1">
            <TrendingUp className="w-3.5 h-3.5" />
            Settled orders
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-medium text-slate-500">Enrolled Learners</span>
          <p className="text-2xl font-black text-indigo-600 mt-2">{totalStudents.toLocaleString()}</p>
          <span className="text-[11px] text-slate-400">Total course registrations</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-medium text-slate-500">Refund Rate</span>
          <p className="text-2xl font-black text-amber-600 mt-2">{refundRate}%</p>
          <span className="text-[11px] text-slate-400">Based on processed claims</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs font-medium text-slate-500">Average Order Value</span>
          <p className="text-2xl font-black text-slate-900 mt-2">${Number(avgOrderValue || 0).toFixed(2)}</p>
          <span className="text-[11px] text-slate-400">Per settled transaction</span>
        </div>
      </div>

      {/* Revenue Trajectory Visual */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Revenue Trajectory</h3>
            <p className="text-xs text-slate-500">Gross revenue telemetry across curriculum programs ($ USD)</p>
          </div>
          <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full">
            Real-time Telemetry
          </span>
        </div>

        {chartItems.length === 0 ? (
          <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <BarChart3 className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="text-xs font-medium text-slate-500">No daily revenue telemetry recorded yet.</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Telemetry aggregates automatically as student enrollments and transactions occur.</p>
          </div>
        ) : (
          <div className="flex items-end justify-between h-56 pt-8 px-4 border-b border-slate-100 gap-3 sm:gap-6">
            {chartItems.map((m: any, idx: number) => {
              const heightPercent = Math.round((m.revenue / maxRevenue) * 100);
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <span className="text-[10px] font-bold text-slate-400 group-hover:text-indigo-600 transition-colors">
                    ${m.revenue.toLocaleString()}
                  </span>
                  <div className="w-full max-w-[48px] bg-slate-100 rounded-t-xl overflow-hidden h-full flex items-end">
                    <div
                      className="w-full bg-gradient-to-t from-indigo-600 to-indigo-500 group-hover:from-indigo-700 group-hover:to-indigo-600 transition-all duration-300 rounded-t-xl"
                      style={{ height: `${heightPercent || 4}%` }}
                    ></div>
                  </div>
                  <span className="text-xs font-semibold text-slate-600 mt-1">{m.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Top Performing Programs Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Curriculum Offerings Performance</h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Course Program</th>
                <th className="px-6 py-3.5">Total Learners</th>
                <th className="px-6 py-3.5">Avg. Rating</th>
                <th className="px-6 py-3.5 text-right">Gross Valuation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {courses.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-400">No courses published yet.</td>
                </tr>
              ) : (
                courses.map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-900">
                      {course.title}
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {(course.students_count || 0).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-bold text-amber-500">★ {course.rating ? Number(course.rating).toFixed(1) : '—'}</span>
                    </td>
                    <td className="px-6 py-4 text-right font-black text-slate-900">
                      ${(((course.discount_price ?? course.price) || 0) * (course.students_count || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
