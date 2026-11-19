import React, { useEffect, useState } from 'react';
import { 
  BarChart3,
  DollarSign,
  Users,
  Download,
  Calendar,
  BadgePercent,
  FileSpreadsheet,
  RefreshCw,
  CreditCard
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, Order } from '../../types';

interface DailyAnalyticsRecord {
  analytics_date?: string;
  total_revenue?: number | string;
}

const settledStatuses = new Set(['completed', 'succeeded', 'paid']);

const formatCurrency = (amount: number, currency: string) =>
  new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

export const StaffReports: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [dailyAnalytics, setDailyAnalytics] = useState<DailyAnalyticsRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const loadReports = async () => {
      setLoading(true);
      setLoadError('');
      try {
        const [courseData, orderData, reportData] = await Promise.all([
          api.getCourses(),
          api.getOrders(),
          api.getStaffReports(),
        ]);
        if (!reportData) {
          throw new Error('The reports endpoint did not return data.');
        }
        if (active) {
          setCourses(courseData);
          setOrders(orderData);
          setDailyAnalytics(Array.isArray(reportData.daily_analytics) ? reportData.daily_analytics : []);
        }
      } catch (error) {
        console.error('Failed to load staff reports:', error);
        if (active) {
          setLoadError('Reports could not be loaded. Please try again.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadReports();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const settledOrders = orders.filter(order => settledStatuses.has(String(order.status).toLowerCase()));
  const refundedOrders = orders.filter(order => String(order.status).toLowerCase() === 'refunded');
  const revenueByCurrency = settledOrders.reduce<Record<string, number>>((totals, order) => {
    const currency = order.currency?.toUpperCase() || 'USD';
    totals[currency] = (totals[currency] || 0) + Number(order.total_amount ?? order.amount ?? 0);
    return totals;
  }, {});
  const currencies = Object.keys(revenueByCurrency);
  const hasSingleCurrency = currencies.length <= 1;
  const reportCurrency = currencies[0] || 'USD';
  const totalRevenue = revenueByCurrency[reportCurrency] || 0;
  const totalEnrollments = courses.reduce((total, course) => total + (course.students_count || 0), 0);
  const avgOrderValue = settledOrders.length > 0 ? totalRevenue / settledOrders.length : 0;
  const refundDenominator = settledOrders.length + refundedOrders.length;
  const refundRate = refundDenominator > 0
    ? ((refundedOrders.length / refundDenominator) * 100).toFixed(1)
    : '0.0';
  const revenueSummary = hasSingleCurrency
    ? `${settledOrders.length} settled orders`
    : Object.entries(revenueByCurrency)
        .map(([currency, amount]) => `${currency} ${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}`)
        .join(' · ');

  const chartItems = [...dailyAnalytics]
    .filter(item => item.analytics_date)
    .sort((a, b) => (a.analytics_date || '').localeCompare(b.analytics_date || ''))
    .slice(-6)
    .map(item => ({
      label: new Date(`${item.analytics_date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      revenue: Number(item.total_revenue || 0),
    }));
  const maxRevenue = Math.max(...chartItems.map(m => m.revenue), 1);
  const topCourses = [...courses].sort((a, b) => (b.students_count || 0) - (a.students_count || 0));

  const handleExport = () => {
    const csvValue = (value: string | number | undefined) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const csvRows = [
      ['Order number', 'Created at', 'Status', 'Amount', 'Currency'],
      ...orders.map(order => [
        order.order_number,
        order.created_at,
        order.status,
        Number(order.total_amount ?? order.amount ?? 0).toFixed(2),
        order.currency || 'USD',
      ]),
    ];
    const csv = csvRows.map(row => row.map(csvValue).join(',')).join('\r\n');
    const downloadUrl = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `staff-financial-report-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      {loading ? (
        <div className="space-y-5">
          <div className="h-52 animate-pulse rounded-[30px] bg-emerald-950/10" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map(item => <div key={item} className="h-28 animate-pulse rounded-2xl bg-slate-200" />)}
          </div>
          <div className="h-80 animate-pulse rounded-3xl bg-slate-200" />
        </div>
      ) : loadError ? (
        <section className="rounded-3xl border border-rose-200 bg-white p-10 text-center">
          <p role="alert" className="text-sm font-bold text-rose-700">{loadError}</p>
          <button
            type="button"
            onClick={() => setReloadKey(key => key + 1)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </button>
        </section>
      ) : (
        <>
          <section className="relative isolate overflow-hidden rounded-[30px] bg-[#102e24] px-5 py-6 text-white shadow-xl shadow-emerald-950/10 sm:px-8 sm:py-8">
            <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_82%_15%,rgba(74,222,128,0.22),transparent_38%),radial-gradient(ellipse_at_8%_100%,rgba(132,204,22,0.12),transparent_34%)]" />
            <div className="absolute -right-10 top-1/2 hidden h-64 w-64 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
            <div className="absolute -right-1 top-1/2 hidden h-44 w-44 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-100/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-100">
                  <BarChart3 className="h-3.5 w-3.5 text-lime-200" />
                  Performance studio
                </div>
                <h1 className="text-3xl font-black leading-tight tracking-tight sm:text-4xl">Your courses,<br className="hidden sm:block" /> in perspective.</h1>
                <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/70">
                  Review settled sales, enrollments, refunds, and course ratings—all in one report.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExport}
                disabled={orders.length === 0}
                className="inline-flex h-11 items-center gap-2 self-start rounded-xl bg-lime-300 px-4 text-xs font-black text-emerald-950 shadow-lg shadow-black/15 transition hover:bg-lime-200 disabled:cursor-not-allowed disabled:opacity-50 lg:self-auto"
                title={orders.length === 0 ? 'No orders to export' : 'Download order report as CSV'}
              >
                <Download className="h-4 w-4" />
                Export orders CSV
              </button>
            </div>
          </section>

          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                label: 'Settled revenue',
                value: hasSingleCurrency ? formatCurrency(totalRevenue, reportCurrency) : 'Multiple',
                detail: revenueSummary || 'No settled orders',
                icon: DollarSign,
                tone: 'emerald',
              },
              {
                label: 'Course enrollments',
                value: totalEnrollments.toLocaleString(),
                detail: 'Registrations across all courses',
                icon: Users,
                tone: 'green',
              },
              {
                label: 'Refund rate',
                value: `${refundRate}%`,
                detail: `${refundedOrders.length} refunded of ${refundDenominator} processed orders`,
                icon: BadgePercent,
                tone: 'amber',
              },
              {
                label: 'Average settled order',
                value: hasSingleCurrency ? formatCurrency(avgOrderValue, reportCurrency) : '—',
                detail: hasSingleCurrency ? 'Settled revenue ÷ settled orders' : 'Unavailable across mixed currencies',
                icon: CreditCard,
                tone: 'slate',
              },
            ].map((metric) => {
              const Icon = metric.icon;
              return (
                <div key={metric.label} className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${
                  metric.tone === 'emerald'
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-slate-200 bg-white'
                }`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">{metric.label}</p>
                    <Icon className="h-4 w-4 shrink-0 text-emerald-700" />
                  </div>
                  <p className="mt-3 truncate text-2xl font-black tracking-tight text-slate-900">{metric.value}</p>
                  <p className="mt-1 truncate text-[10px] font-semibold text-slate-500" title={metric.detail}>{metric.detail}</p>
                </div>
              );
            })}
          </section>

          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700">Daily analytics</p>
                <h2 className="mt-1 text-lg font-black tracking-tight text-slate-900">Revenue activity</h2>
                <p className="mt-1 text-xs text-slate-500">Latest six recorded days, shown from oldest to newest.</p>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[10px] font-bold text-emerald-800">
                <Calendar className="h-3.5 w-3.5" />
                Daily totals
              </span>
            </div>

            {chartItems.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <BarChart3 className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-bold text-slate-700">No daily revenue data yet</p>
                <p className="mt-1 text-xs text-slate-400">Daily totals appear here as analytics records are created.</p>
              </div>
            ) : (
              <div className="flex h-64 items-end gap-3 overflow-x-auto px-5 pb-4 pt-8 sm:gap-5 sm:px-8">
                {chartItems.map((item, index) => {
                  const heightPercent = item.revenue > 0 ? Math.max(6, Math.round((item.revenue / maxRevenue) * 100)) : 3;
                  return (
                    <div key={`${item.label}-${index}`} className="group flex h-full min-w-12 flex-1 flex-col items-center justify-end gap-2">
                      <span className="text-[10px] font-bold text-slate-400 transition group-hover:text-emerald-800">
                        {item.revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </span>
                      <div className="flex h-full w-full max-w-12 items-end overflow-hidden rounded-t-xl bg-emerald-50">
                        <div
                          className="w-full rounded-t-xl bg-gradient-to-t from-emerald-800 to-lime-400 transition-all duration-300 group-hover:brightness-105"
                          style={{ height: `${heightPercent}%` }}
                        />
                      </div>
                      <span className="whitespace-nowrap text-[10px] font-bold text-slate-500">{item.label}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="border-t border-slate-100 px-5 py-3 text-[10px] leading-5 text-slate-400 sm:px-6">
              Chart values come from the backend daily analytics records. The revenue summary above is calculated from settled order totals.
            </div>
          </section>

          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700">Course portfolio</p>
                <h2 className="mt-1 text-lg font-black tracking-tight text-slate-900">Course performance</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-bold text-slate-500">{courses.length} courses</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80">
                    <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Course</th>
                    <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Enrollments</th>
                    <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Rating</th>
                    <th className="px-5 py-3.5 text-right text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Current price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topCourses.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-sm text-slate-400">No courses found.</td>
                    </tr>
                  ) : (
                    topCourses.map((course, index) => (
                      <tr key={course.id} className="transition-colors hover:bg-emerald-50/35">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[10px] font-black text-emerald-800">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className="max-w-md truncate text-xs font-bold text-slate-800">{course.title}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-black text-slate-800">
                            <Users className="h-3.5 w-3.5 text-emerald-700" />
                            {(course.students_count || 0).toLocaleString()}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="font-bold text-amber-600">
                            {course.rating ? `★ ${Number(course.rating).toFixed(1)}` : '—'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right text-xs font-black text-slate-800">
                          {formatCurrency(Number(course.discount_price ?? course.price ?? 0), 'USD')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <details className="group rounded-2xl border border-slate-200 bg-white shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-xs font-black text-slate-800">
              <span className="inline-flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                How these reports work
              </span>
              <span className="text-[10px] font-bold text-emerald-700 group-open:hidden">Show details</span>
              <span className="hidden text-[10px] font-bold text-emerald-700 group-open:inline">Hide details</span>
            </summary>
            <div className="space-y-2 border-t border-slate-100 px-5 py-4 text-xs leading-5 text-slate-600">
              <p><strong className="text-slate-800">Settled revenue</strong> sums order totals whose status is completed, succeeded, or paid. Different currencies are shown separately rather than added together.</p>
              <p><strong className="text-slate-800">Course enrollments</strong> sums each course's enrollment count, so a learner enrolled in multiple courses is counted once per course.</p>
              <p><strong className="text-slate-800">Refund rate</strong> is refunded orders divided by settled plus refunded orders. The CSV export includes each order's status and total.</p>
              <p><strong className="text-slate-800">Revenue activity</strong> uses the latest six dates from the backend daily analytics endpoint, sorted chronologically.</p>
            </div>
          </details>
        </>
      )}
    </div>
  );
};
