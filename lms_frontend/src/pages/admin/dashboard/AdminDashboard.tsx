import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  Check,
  BarChart3,
  GraduationCap,
  Star,
  Zap,
  UserPlus,
  Video,
  Award,
  MessageSquare,
  Calendar,
  ArrowRight,
  Loader2,
  RefreshCw
} from 'lucide-react';
import { api } from '../../../services/api';
import { AdminDashboardData } from '../../../types';

interface CalculatedPoint {
  date: string;
  amount: number;
  clients: number;
  enrollments: number;
  label: string;
  x: number;
  y: number;
  clientY: number;
  enrollmentY: number;
}

// Convert data points to smooth Catmull-Rom cubic bezier SVG spline
function generateSpline(points: { x: number; y: number }[]): { curvePath: string; areaPath: string } {
  if (!points || points.length === 0) return { curvePath: '', areaPath: '' };
  if (points.length === 1) {
    return {
      curvePath: `M ${points[0].x} ${points[0].y}`,
      areaPath: `M ${points[0].x} ${points[0].y} L ${points[0].x} 205 L ${points[0].x} 205 Z`
    };
  }

  let curvePath = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? 0 : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 4.5;
    const cp1y = p1.y + (p2.y - p0.y) / 4.5;
    const cp2x = p2.x - (p3.x - p1.x) / 4.5;
    const cp2y = p2.y - (p3.y - p1.y) / 4.5;

    curvePath += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  const lastPt = points[points.length - 1];
  const firstPt = points[0];
  const areaPath = `${curvePath} L ${lastPt.x.toFixed(1)} 205 L ${firstPt.x.toFixed(1)} 205 Z`;

  return { curvePath, areaPath };
}

export const AdminDashboard: React.FC = () => {
  const [dashboardData, setDashboardData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [timeRange, setTimeRange] = useState('Last 30 Days');
  const [activeRevenueTab, setActiveRevenueTab] = useState<'Week' | 'Month' | 'Year'>('Month');
  const [hoveredPoint, setHoveredPoint] = useState<CalculatedPoint | null>(null);
  const [avatarErrors, setAvatarErrors] = useState<Record<number, boolean>>({});
  const [thumbnailErrors, setThumbnailErrors] = useState<Record<number, boolean>>({});

  // Fetch real-time data from backend endpoint
  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      setLoading(true);
      setLoadFailed(false);
      try {
        const data = await api.getAdminDashboard(timeRange);
        if (isMounted && data) {
          setDashboardData(data);
        } else if (isMounted) {
          setLoadFailed(true);
        }
      } catch (err) {
        console.error('Failed to load admin dashboard data from backend:', err);
        if (isMounted) setLoadFailed(true);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, [timeRange, refreshCount]);

  // Compute dynamic chart coordinates and SVG paths for active period
  const activeDataset = useMemo(() => {
    if (!dashboardData?.revenue_chart) return null;

    const rawSet = dashboardData.revenue_chart[activeRevenueTab];
    if (!rawSet || !rawSet.points || rawSet.points.length === 0) return null;

    // Determine dynamic integer scale ceiling (multiple of 4 for clean grid ticks)
    const maxVal = Math.max(
      ...rawSet.points.map((p) => Math.max(p.clients ?? 0, p.enrollments ?? p.amount ?? 0)),
      4
    );
    const yCeiling = Math.max(4, Math.ceil((maxVal * 1.2) / 4) * 4);

    const xStart = 42;
    const xEnd = 630;
    const yTop = 35;
    const yBottom = 205;

    const toY = (val: number) => {
      const ratio = Math.min(1, Math.max(0, val / yCeiling));
      return yBottom - ratio * (yBottom - yTop);
    };

    const points: CalculatedPoint[] = rawSet.points.map((pt, idx) => {
      const x = xStart + (idx / Math.max(1, rawSet.points.length - 1)) * (xEnd - xStart);
      const clientsVal = pt.clients ?? 0;
      const enrollmentsVal = pt.enrollments ?? pt.amount ?? 0;
      const clientY = toY(clientsVal);
      const enrollmentY = toY(enrollmentsVal);
      return {
        date: pt.date,
        amount: clientsVal + enrollmentsVal,
        clients: clientsVal,
        enrollments: enrollmentsVal,
        label: `${(clientsVal + enrollmentsVal).toLocaleString()}`,
        x,
        y: Math.min(clientY, enrollmentY),
        clientY,
        enrollmentY,
      };
    });

    const { curvePath: enrollmentCurvePath, areaPath: enrollmentAreaPath } = generateSpline(
      points.map((p) => ({ x: p.x, y: p.enrollmentY }))
    );
    const { curvePath: clientCurvePath, areaPath: clientAreaPath } = generateSpline(
      points.map((p) => ({ x: p.x, y: p.clientY }))
    );

    const defaultHighlight =
      points.length > 0
        ? points.reduce((best, cur) => (cur.amount >= best.amount ? cur : best), points[points.length - 1])
        : {
            date: 'Today',
            amount: 0,
            clients: 0,
            enrollments: 0,
            label: '0',
            x: 630,
            y: 205,
            clientY: 205,
            enrollmentY: 205,
          };

    return {
      labels: rawSet.labels,
      points,
      enrollmentCurvePath,
      enrollmentAreaPath,
      clientCurvePath,
      clientAreaPath,
      yCeiling,
      defaultHighlight
    };
  }, [dashboardData, activeRevenueTab]);

  const activeTooltip = hoveredPoint || activeDataset?.defaultHighlight;

  // 6 Quick Action items
  const quickActions = [
    { label: 'Create course', icon: BookOpen, to: '/admin/courses?tab=courses&action=create' },
    { label: 'Add user', icon: UserPlus, to: '/admin/users?tab=users&action=create' },
    { label: 'Course approvals', icon: Check, to: '/admin/courses?tab=courses&approval=pending' },
    { label: 'Live classes', icon: Video, to: '/admin/engagement?tab=live-classes' },
    { label: 'Certificates', icon: Award, to: '/admin/assessments?tab=certificates' },
    { label: 'Student queries', icon: MessageSquare, to: '/admin/engagement?tab=student-queries' },
  ];

  // Dynamic values or safe fallbacks
  const kpi = dashboardData?.kpi || {
    total_users: 0,
    users_growth: '0%',
    total_courses: 0,
    courses_growth: '0%',
    total_revenue: 0,
    revenue_growth: '0%',
    total_enrollments: 0,
    enrollments_growth: '0%',
  };

  const recentUsers = dashboardData?.recent_users || [];
  const topCourses = dashboardData?.top_courses || [];
  const platformStats = dashboardData?.platform_stats || {
    total_users: 0,
    total_users_formatted: '0',
    clients_percentage: 0,
    instructors_percentage: 0,
    staff_percentage: 0,
    clients_count: 0,
    instructors_count: 0,
    staff_count: 0,
  };

  // Donut chart arc calculations
  // Circumference for r=46 is 2 * PI * 46 = 289.02
  const circ = 289.02;
  const clientLen = (platformStats.clients_percentage / 100) * circ;
  const instLen = (platformStats.instructors_percentage / 100) * circ;
  const staffLen = (platformStats.staff_percentage / 100) * circ;

  const instOffset = -clientLen;
  const staffOffset = -(clientLen + instLen);

  return (
    <div className="w-full space-y-6 pb-12 font-sans text-slate-800 sm:space-y-7">
      {/* 1. Header Section */}
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700">Admin workspace</p>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-[28px]">
              Admin Dashboard
            </h1>
            {loading && (
              <Loader2 aria-label="Refreshing dashboard" className="h-4 w-4 shrink-0 animate-spin text-teal-700" />
            )}
          </div>
          <p className="mt-1.5 text-sm leading-6 text-slate-600">
            A snapshot of learners, courses, and platform activity.
          </p>
        </div>

        {/* Date Filter Dropdown */}
        <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex min-h-10 shrink-0 items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 focus-within:ring-2 focus-within:ring-teal-600 sm:self-auto">
          <Calendar aria-hidden="true" className="h-4 w-4 text-slate-500" />
          <span className="sr-only">Dashboard date range</span>
          <select
            aria-label="Dashboard date range"
            value={timeRange}
            onChange={(event) => setTimeRange(event.target.value)}
            className="min-h-10 cursor-pointer bg-transparent pr-1 text-sm font-semibold text-slate-700 outline-none"
          >
            {['Today', 'Last 7 Days', 'Last 30 Days', 'This Year'].map((range) => (
              <option key={range} value={range}>{range}</option>
            ))}
          </select>
        </label>
        <button type="button" disabled={loading} onClick={() => setRefreshCount(count => count + 1)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-60">
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
        </div>
      </header>

      {loadFailed && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <span>{dashboardData ? 'Refresh failed. Previously loaded data is still displayed.' : 'Dashboard data could not be loaded. Try again in a moment.'}</span>
          <button
            type="button"
            onClick={() => setRefreshCount((count) => count + 1)}
            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-rose-200 bg-white px-3 font-semibold text-rose-800 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
          >
            Retry
          </button>
        </div>
      )}

      <section aria-labelledby="admin-review-heading" className="rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 to-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-teal-700">Work queue</p>
            <h2 id="admin-review-heading" className="mt-1 text-lg font-bold text-slate-950">Needs attention</h2>
            <p className="mt-1 text-sm text-slate-600">Current items waiting for an administrative review.</p>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { label: 'Signup requests', count: dashboardData?.pending_signups, to: '/admin/users?tab=signup-requests', icon: UserPlus },
            { label: 'Assignment submissions', count: dashboardData?.pending_submissions, to: '/admin/assessments?tab=assignments', icon: Check },
            { label: 'Open student queries', count: dashboardData?.open_queries, to: '/admin/engagement?tab=student-queries', icon: MessageSquare },
          ].map(({ label, count, to, icon: Icon }) => (
            <Link key={label} to={to} className="group flex min-h-20 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition hover:border-teal-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Icon aria-hidden="true" className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-800">{label}</span>
                <span className="block text-xs text-slate-500">{typeof count === 'number' ? `${count.toLocaleString()} waiting` : 'Count unavailable'}</span>
              </span>
              <ArrowRight aria-hidden="true" className="h-4 w-4 text-slate-400 group-hover:text-teal-700" />
            </Link>
          ))}
        </div>
      </section>

      {/* 2. KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 sm:gap-4">
        <Link
          to="/admin/users"
          className="group flex min-h-32 items-start justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-100">
              <Users aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-slate-600">Total users</p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-slate-950">{dashboardData ? kpi.total_users.toLocaleString() : '—'}</p>
              {dashboardData && <p className="mt-2 text-xs font-semibold text-slate-500">{kpi.users_growth} <span className="font-normal">in selected period</span></p>}
            </div>
          </div>
          <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-700" />
        </Link>

        <Link
          to="/admin/courses"
          className="group flex min-h-32 items-start justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-100">
              <BookOpen aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-slate-600">Total courses</p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-slate-950">{dashboardData ? kpi.total_courses.toLocaleString() : '—'}</p>
              {dashboardData && <p className="mt-2 text-xs font-semibold text-slate-500">{kpi.courses_growth} <span className="font-normal">in selected period</span></p>}
            </div>
          </div>
          <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-700" />
        </Link>

        <Link
          to="/admin/enrollments"
          className="group flex min-h-32 items-start justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
              <GraduationCap aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-medium text-slate-600">Total enrollments</p>
              <p className="mt-1 text-3xl font-bold tracking-tight text-slate-950">{dashboardData ? kpi.total_enrollments.toLocaleString() : '—'}</p>
              {dashboardData && <p className="mt-2 text-xs font-semibold text-slate-500">{kpi.enrollments_growth} <span className="font-normal">in selected period</span></p>}
            </div>
          </div>
          <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-700" />
        </Link>
      </div>

      {/* 3. Middle Row: Revenue Overview (65%) & Recent Users (35%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Activity Trend Card */}
        <section aria-labelledby="admin-activity-heading" className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-8">
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <div className="flex items-center gap-2.5">
              <BarChart3 aria-hidden="true" className="h-5 w-5 text-teal-700" />
              <h2 id="admin-activity-heading" className="text-base font-bold text-slate-900">
                Client and enrollment activity
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {/* Series Legend */}
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
                  Clients
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1868f7]" />
                  Enrollments
                </span>
              </div>

              {/* Week / Month / Year Segmented Control */}
              <div role="group" aria-label="Chart time period" className="inline-flex items-center rounded-xl bg-slate-100 p-1 text-xs font-semibold text-slate-600">
                {(['Week', 'Month', 'Year'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={activeRevenueTab === tab}
                    onClick={() => {
                      setActiveRevenueTab(tab);
                      setHoveredPoint(null);
                    }}
                    className={`min-h-8 rounded-lg px-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      activeRevenueTab === tab
                        ? 'bg-white text-teal-800 shadow-sm'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* SVG Line Chart Container */}
          <div className="relative w-full pt-4 select-none">
            {/* Tooltip Card */}
            {activeTooltip && (
              <div
                className="absolute z-10 pointer-events-none transition-all duration-150 ease-out"
                style={{
                  left: `${Math.min(86, Math.max(14, (activeTooltip.x / 650) * 100))}%`,
                  top: `${(activeTooltip.y / 230) * 100}%`,
                  transform: 'translate(-50%, -118%)'
                }}
              >
                <div className="bg-white border border-slate-100 rounded-xl px-3 py-1.5 shadow-md text-center min-w-[126px]">
                  <div className="flex items-center justify-center gap-2.5 text-[11px] font-bold leading-tight whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-[#059669]">
                      <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                      {activeTooltip.clients} {activeTooltip.clients === 1 ? 'Client' : 'Clients'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#1868f7]">
                      <span className="w-2 h-2 rounded-full bg-[#1868f7]" />
                      {activeTooltip.enrollments} {activeTooltip.enrollments === 1 ? 'Enrollment' : 'Enrollments'}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                    {activeTooltip.date}
                  </p>
                </div>
              </div>
            )}

            {/* Chart SVG */}
            <svg
              role="group"
              aria-label={`Client and enrollment activity by ${activeRevenueTab.toLowerCase()}`}
              viewBox="0 0 650 220"
              className="w-full h-auto max-h-72 overflow-visible"
              preserveAspectRatio="xMidYMid meet"
            >
              <defs>
                <linearGradient id="enrollmentGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1868f7" stopOpacity="0.20" />
                  <stop offset="85%" stopColor="#1868f7" stopOpacity="0.03" />
                  <stop offset="100%" stopColor="#1868f7" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="clientGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
                  <stop offset="85%" stopColor="#10b981" stopOpacity="0.02" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines */}
              <line x1="30" y1="20" x2="640" y2="20" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="30" y1="65" x2="640" y2="65" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="30" y1="110" x2="640" y2="110" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="30" y1="155" x2="640" y2="155" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="30" y1="205" x2="640" y2="205" stroke="#f1f5f9" strokeWidth="1" />

              {/* Y-Axis Value Labels */}
              <text x="22" y="24" fill="#94a3b8" fontSize="11" fontWeight="500" textAnchor="end">
                {activeDataset ? `${Math.round(activeDataset.yCeiling)}` : '0'}
              </text>
              <text x="22" y="69" fill="#94a3b8" fontSize="11" fontWeight="500" textAnchor="end">
                {activeDataset ? `${Math.round(activeDataset.yCeiling * 0.75)}` : '0'}
              </text>
              <text x="22" y="114" fill="#94a3b8" fontSize="11" fontWeight="500" textAnchor="end">
                {activeDataset ? `${Math.round(activeDataset.yCeiling * 0.5)}` : '0'}
              </text>
              <text x="22" y="159" fill="#94a3b8" fontSize="11" fontWeight="500" textAnchor="end">
                {activeDataset ? `${Math.round(activeDataset.yCeiling * 0.25)}` : '0'}
              </text>
              <text x="22" y="209" fill="#94a3b8" fontSize="11" fontWeight="500" textAnchor="end">0</text>

              {/* Area Gradient Fills */}
              {activeDataset && (
                <>
                  <path d={activeDataset.clientAreaPath} fill="url(#clientGrad)" />
                  <path d={activeDataset.enrollmentAreaPath} fill="url(#enrollmentGrad)" />
                </>
              )}

              {/* Clients & Enrollments Spline Lines */}
              {activeDataset && (
                <>
                  <path
                    d={activeDataset.clientCurvePath}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={activeDataset.enrollmentCurvePath}
                    fill="none"
                    stroke="#1868f7"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}

              {/* Interactive Data Point Columns & Circles */}
              {activeDataset?.points.map((pt, idx) => {
                const isSelected = activeTooltip?.date === pt.date;
                const stepW = (630 - 42) / Math.max(1, activeDataset.points.length - 1);
                return (
                  <g
                    key={idx}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={`${pt.date}: ${pt.clients} ${pt.clients === 1 ? 'client' : 'clients'}, ${pt.enrollments} ${pt.enrollments === 1 ? 'enrollment' : 'enrollments'}`}
                    className="cursor-pointer group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                    onMouseEnter={() => setHoveredPoint(pt)}
                    onFocus={() => setHoveredPoint(pt)}
                    onBlur={() => setHoveredPoint(null)}
                    onClick={() => setHoveredPoint(pt)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setHoveredPoint(pt);
                      }
                    }}
                  >
                    <rect
                      x={pt.x - stepW / 2}
                      y={20}
                      width={stepW}
                      height={190}
                      fill="transparent"
                    />

                    {/* Client Dot */}
                    <circle
                      cx={pt.x}
                      cy={pt.clientY}
                      r={isSelected ? 5.5 : 3.5}
                      fill="#10b981"
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 2.5 : 1.8}
                      className={isSelected ? 'shadow-md' : 'transition-transform group-hover:scale-125'}
                    />

                    {/* Enrollment Dot */}
                    <circle
                      cx={pt.x}
                      cy={pt.enrollmentY}
                      r={isSelected ? 5.5 : 3.5}
                      fill="#1868f7"
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 2.5 : 1.8}
                      className={isSelected ? 'shadow-md' : 'transition-transform group-hover:scale-125'}
                    />
                  </g>
                );
              })}
            </svg>

            {!activeDataset && (
              <div className="pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 text-center text-sm font-medium text-slate-500">
                {!dashboardData && loading ? 'Loading activity…' : 'No activity data for this period.'}
              </div>
            )}

            {/* X-Axis Labels */}
            <div aria-label="Chart time labels" className="mt-2 flex justify-between pl-8 pr-1 text-[10px] font-medium text-slate-500 sm:text-xs">
              {activeDataset?.labels.map((lbl, idx) => {
                const mobileTick = idx === 0 || idx === Math.floor((activeDataset.labels.length - 1) / 2) || idx === activeDataset.labels.length - 1;
                return <span key={`${lbl}-${idx}`} className={`${mobileTick ? '' : 'hidden sm:inline'} whitespace-nowrap`}>{lbl}</span>;
              })}
            </div>
          </div>
        </section>

        {/* Recent Users Card */}
        <section aria-labelledby="recent-users-heading" className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-4">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2">
                <Users aria-hidden="true" className="h-5 w-5 text-teal-700" />
                <h2 id="recent-users-heading" className="text-base font-bold text-slate-900">
                  Recent Users
                </h2>
              </div>
              <Link
                to="/admin/users"
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
              </Link>
            </div>

            {/* Users List */}
            <div className="divide-y divide-slate-100">
              {recentUsers.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-500">
                  {!dashboardData && loading ? 'Loading recent users…' : loadFailed ? 'User activity is unavailable right now.' : 'No recent users to show.'}
                </p>
              )}
              {recentUsers.slice(0, 5).map((user, idx) => {
                if (!user) return null;
                return (
                <div
                  key={user.id || idx}
                  className="flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {!avatarErrors[idx] && user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={user.name || 'User'}
                        onError={() =>
                          setAvatarErrors((prev) => ({ ...prev, [idx]: true }))
                        }
                        className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-slate-100"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0 ring-1 ring-slate-200">
                        {user.initials || 'U'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate leading-snug">
                        {user.name || 'User'}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate leading-tight">
                        {user.email || ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2.5">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        user.role_badge_bg ||
                        (user.role === 'Instructor'
                          ? 'bg-[#f4edff] text-[#8b5cf6]'
                          : user.role === 'Staff'
                          ? 'bg-[#eafbf3] text-[#10b981]'
                          : 'bg-[#edf4ff] text-[#2563eb]')
                      }`}
                    >
                      {user.role || 'Client'}
                    </span>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      {user.time_ago || ''}
                    </span>
                  </div>
                </div>
              );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* 4. Bottom Row: Top Courses (4 cols), Platform Stats (4 cols), Quick Actions (4 cols) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 items-stretch">
        {/* Top Courses Card */}
        <section aria-labelledby="top-courses-heading" className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-4">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2">
                <GraduationCap aria-hidden="true" className="h-5 w-5 text-teal-700" />
                <h2 id="top-courses-heading" className="text-base font-bold text-slate-900">
                  Top Courses
                </h2>
              </div>
              <Link
                to="/admin/courses"
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
              </Link>
            </div>

            {/* Courses List */}
            <div className="mt-1 divide-y divide-slate-100">
              {topCourses.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  {!dashboardData && loading ? 'Loading courses…' : loadFailed ? 'Course activity is unavailable right now.' : 'No courses available yet.'}
                </p>
              ) : (
                topCourses.slice(0, 3).map((course, idx) => (
                  <div
                    key={course.id || idx}
                    className="py-3 flex items-center justify-between gap-2 hover:bg-slate-50/50 -mx-2 px-2 rounded-xl transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {course.thumbnail && !thumbnailErrors[idx] ? (
                        <img
                          src={course.thumbnail}
                          alt={course.title}
                          onError={() =>
                            setThumbnailErrors((prev) => ({ ...prev, [idx]: true }))
                          }
                          className="w-10 h-10 rounded-xl object-cover shrink-0 border border-slate-100 shadow-2xs"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                          <BookOpen className="w-4 h-4 text-slate-400" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate leading-snug">
                          {course.title}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                          <span>{course.students}</span>
                          <span className="inline-flex items-center gap-0.5 text-slate-600 font-semibold">
                            <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                            <span>{course.rating}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Sparkline wave */}
                    <div className="flex items-center gap-3 shrink-0">
                      <svg
                        className="w-14 h-6 overflow-visible"
                        viewBox="0 0 60 22"
                      >
                        <path
                          d={course.spark_path || 'M 2 18 L 58 18'}
                          fill="none"
                          stroke={course.spark_color || '#2563eb'}
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Platform Stats Donut Card */}
        <section aria-labelledby="platform-stats-heading" className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-4">
          <div>
            {/* Header */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
              <Users aria-hidden="true" className="h-5 w-5 text-teal-700" />
              <h2 id="platform-stats-heading" className="text-base font-bold text-slate-900">
                Platform Stats
              </h2>
            </div>

            {/* Donut Chart & Legend */}
            <div className="flex items-center justify-between gap-3 pt-4 sm:gap-4">
              {/* Donut Chart SVG */}
              <div className="relative flex h-32 w-32 shrink-0 items-center justify-center sm:h-36 sm:w-36">
                <svg
                  className="w-full h-full -rotate-90"
                  viewBox="0 0 120 120"
                >
                  {/* Background track circle */}
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="transparent"
                    stroke="#f8fafc"
                    strokeWidth="14"
                  />

                  {/* Segment 1: Clients */}
                  {clientLen > 0 && (
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="transparent"
                      stroke="#1868f7"
                      strokeWidth="14"
                      strokeDasharray={`${clientLen.toFixed(1)} ${circ.toFixed(1)}`}
                      strokeDashoffset="0"
                      strokeLinecap="round"
                    />
                  )}

                  {/* Segment 2: Instructors */}
                  {instLen > 0 && (
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="transparent"
                      stroke="#eab308"
                      strokeWidth="14"
                      strokeDasharray={`${instLen.toFixed(1)} ${circ.toFixed(1)}`}
                      strokeDashoffset={`${instOffset.toFixed(1)}`}
                      strokeLinecap="round"
                    />
                  )}

                  {/* Segment 3: Staff */}
                  {staffLen > 0 && (
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="transparent"
                      stroke="#8b5cf6"
                      strokeWidth="14"
                      strokeDasharray={`${staffLen.toFixed(1)} ${circ.toFixed(1)}`}
                      strokeDashoffset={`${staffOffset.toFixed(1)}`}
                      strokeLinecap="round"
                    />
                  )}
                </svg>

                {/* Donut Center Text */}
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <p className="text-lg font-bold text-slate-900 leading-tight">
                    {dashboardData ? platformStats.total_users_formatted : '—'}
                  </p>
                  <p className="text-[11px] text-slate-400 font-normal leading-none mt-0.5">
                    Total Users
                  </p>
                </div>
              </div>

              {/* Legend List matching screenshot */}
              <div className="space-y-3.5 flex-1 pl-2">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1868f7] shrink-0"></span>
                    <span className="text-slate-600 font-medium">Clients</span>
                  </div>
                  <span className="font-bold text-slate-900">
                    {dashboardData ? `${platformStats.clients_percentage}%` : '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#eab308] shrink-0"></span>
                    <span className="text-slate-600 font-medium">Instructors</span>
                  </div>
                  <span className="font-bold text-slate-900">
                    {dashboardData ? `${platformStats.instructors_percentage}%` : '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#8b5cf6] shrink-0"></span>
                    <span className="text-slate-600 font-medium">Staff</span>
                  </div>
                  <span className="font-bold text-slate-900">
                    {dashboardData ? `${platformStats.staff_percentage}%` : '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Actions Card */}
        <section aria-labelledby="quick-actions-heading" className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 lg:col-span-4">
          <div>
            {/* Header */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
              <Zap aria-hidden="true" className="h-5 w-5 text-amber-600" />
              <h2 id="quick-actions-heading" className="text-base font-bold text-slate-900">
                Quick Actions
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-4 sm:grid-cols-3">
              {quickActions.map((action) => {
                const IconComponent = action.icon;
                return (
                  <Link
                    key={action.label}
                    to={action.to}
                    className="group flex min-h-24 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center transition hover:border-teal-200 hover:bg-teal-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    <IconComponent aria-hidden="true" className="h-5 w-5 text-teal-700 transition-transform group-hover:-translate-y-0.5" />
                    <span className="mt-2 text-xs font-semibold leading-tight text-slate-700 transition-colors group-hover:text-teal-800">
                      {action.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
