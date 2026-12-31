import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  RefreshCw,
  Star,
  Users,
} from 'lucide-react';
import { api } from '../../../services/api';
import { PlatformStats, Course, MonthlyCourseData, MonthlyAnalyticsSummary } from '../../../types';
import {
  MonthlyPerformanceChart,
  ChartMetric,
  ChartPeriod,
} from '../../../components/charts/MonthlyPerformanceChart';

export const AdminReportsAnalytics: React.FC = () => {
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [monthlyData, setMonthlyData] = useState<MonthlyCourseData[]>([]);
  const [monthlySummary, setMonthlySummary] = useState<MonthlyAnalyticsSummary | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<ChartMetric>('enrollments');
  const [selectedPeriod, setSelectedPeriod] = useState<ChartPeriod>('12m');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const hasLoadedRef = useRef(false);

  const loadReports = useCallback(async (period: ChartPeriod, isPeriodRefresh = false) => {
    if (isPeriodRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError(false);
    try {
      const [statData, courseData, reportData] = await Promise.all([
        api.getPlatformStats(),
        api.getCourses(),
        api.getStaffReports(period),
      ]);
      setStats(statData);
      setCourses(courseData);
      const monthlyAnalytics = reportData?.monthly_analytics;
      setMonthlyData(Array.isArray(monthlyAnalytics?.monthly_data) ? monthlyAnalytics.monthly_data : []);
      setMonthlySummary(monthlyAnalytics?.summary || null);
      hasLoadedRef.current = true;
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReports(selectedPeriod, hasLoadedRef.current);
  }, [selectedPeriod, loadReports]);

  const handleExportCsv = () => {
    const header = ['Course Title', 'Total Learners', 'Modules', 'Rating'];
    const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const rows = courses.map((c) => [
      c.title || '',
      c.students_count || 0,
      c.sections?.length || 0,
      c.rating ? Number(c.rating).toFixed(1) : '',
    ]);
    const csv = [header, ...rows].map((row) => row.map(escape).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `course-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const maxLearners = Math.max(...courses.map((c) => c.students_count || 0), 1);
  const completionPct = Math.min(100, Math.max(0, Number(stats?.completionRate || 0)));

  return (
    <div className="space-y-6 pb-8">
      {/* Deep Forest Intelligence Hero */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#031f10] via-[#05341b] to-[#0a5429] p-5 text-white shadow-lg ring-1 ring-emerald-300/15 sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-lime-400/15 blur-3xl" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
            backgroundSize: '22px 22px',
          }}
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-emerald-200/20 bg-white/10 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-lime-200 backdrop-blur-sm">
              <BarChart3 className="h-3 w-3 text-lime-300" aria-hidden="true" />
              <span>Business Intelligence</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
              Reports &amp; platform analytics
            </h1>
            <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-emerald-100/80 sm:text-sm">
              Monitor enrollment momentum, syllabus completion, and top-performing programs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={loading || refreshing}
              onClick={() => loadReports(selectedPeriod, hasLoadedRef.current)}
              aria-label="Refresh analytics"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/15 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing || loading ? 'animate-spin text-lime-300' : ''}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={loading || courses.length === 0}
              onClick={handleExportCsv}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-lime-400 px-4 text-xs font-bold text-[#052e16] shadow-sm transition hover:bg-lime-300 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#031f10] cursor-pointer sm:text-sm"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </header>

      {loadError && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <span>Analytics could not be loaded right now.</span>
          <button
            type="button"
            onClick={() => loadReports(selectedPeriod)}
            className="inline-flex min-h-9 items-center justify-center rounded-xl border border-rose-200 bg-white px-3.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Telemetry KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-emerald-500/12 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total enrolled learners</p>
              <p className="mt-1.5 text-3xl font-black tabular-nums tracking-tight text-slate-950">
                {loading ? '—' : (stats?.totalStudents || 0).toLocaleString()}
              </p>
              <span className="mt-2 block text-xs text-slate-500">Active user community</span>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0d6e2e] text-white shadow-md shadow-emerald-700/25">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#0d6e2e] to-emerald-500" />
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-lime-500/14 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Completion rate</p>
              <p className="mt-1.5 text-3xl font-black tabular-nums tracking-tight text-slate-950">
                {loading ? '—' : `${stats?.completionRate || 0}%`}
              </p>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0d6e2e] to-lime-500 transition-all duration-300"
                  style={{ width: `${loading ? 0 : completionPct}%` }}
                />
              </div>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-lime-600 text-white shadow-md shadow-lime-600/25">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-lime-500 to-emerald-500" />
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
          <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-amber-500/12 blur-2xl" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Published courses</p>
              <p className="mt-1.5 text-3xl font-black tabular-nums tracking-tight text-slate-950">
                {loading ? '—' : courses.length}
              </p>
              <span className="mt-2 block text-xs text-slate-500">Active curriculum tracks</span>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md shadow-amber-500/25">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-amber-400 to-orange-500" />
        </div>
      </div>

      {/* Monthly Course Performance & Enrollment Trajectory Graph */}
      <MonthlyPerformanceChart
        monthlyData={monthlyData}
        monthlySummary={monthlySummary}
        selectedMetric={selectedMetric}
        onMetricChange={setSelectedMetric}
        selectedPeriod={selectedPeriod}
        onPeriodChange={setSelectedPeriod}
        loading={loading}
        refreshing={refreshing}
      />

      {/* Top Enrolled Courses Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#052e16] text-lime-300">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-950 sm:text-base">Enrolled curriculum programs</h3>
              <p className="text-xs text-slate-500">Ranked by learner enrollment and student rating</p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold tabular-nums text-emerald-800">
            {loading ? '—' : `${courses.length} programs`}
          </span>
        </div>

        {/* Mobile Scroll Hint */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600 lg:hidden">
          <span>Swipe horizontally to view all columns</span>
          <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
        </div>

        {/* Responsive Table (Always Table View) */}
        <div className="overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-[#052e16] text-[10.5px] font-bold uppercase tracking-[0.08em] text-emerald-50">
              <tr>
                <th className="whitespace-nowrap px-5 py-3.5">Course program</th>
                <th className="whitespace-nowrap px-5 py-3.5">Total learners</th>
                <th className="whitespace-nowrap px-5 py-3.5">Modules</th>
                <th className="whitespace-nowrap px-5 py-3.5">Rating</th>
                <th className="whitespace-nowrap px-5 py-3.5 text-right">Performance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">Loading course analytics...</td>
                </tr>
              ) : courses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">No courses published yet.</td>
                </tr>
              ) : (
                courses.map((c) => {
                  const count = c.students_count || 0;
                  const share = Math.max(count > 0 ? 6 : 0, Math.round((count / maxLearners) * 100));
                  const isPopular = count > 10;
                  return (
                  <tr key={c.id} className="transition-colors hover:bg-emerald-50/40">
                    <td className="max-w-sm px-5 py-4 font-bold text-slate-900">
                      <span className="line-clamp-1">{c.title}</span>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2.5">
                        <span className="min-w-[2.5rem] font-extrabold tabular-nums text-slate-900">
                          {count.toLocaleString()}
                        </span>
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0d6e2e] to-lime-500"
                            style={{ width: `${share}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 font-semibold tabular-nums text-slate-700">
                      {c.sections?.length || 0}
                    </td>
                    <td className="px-5 py-4">
                      {c.rating ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-amber-700 ring-1 ring-amber-200/80">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
                          {Number(c.rating).toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset ${
                          isPopular
                            ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                            : 'bg-slate-50 text-slate-600 ring-slate-200'
                        }`}
                      >
                        {isPopular ? 'Popular' : 'Active'}
                      </span>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
