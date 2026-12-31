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
  RefreshCw,
  ArrowUpRight,
  Activity,
  ChevronRight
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

  const maxEnrollments = Math.max(...topCourses.map((c) => c.students_count || 0), 1);

  return (
    <div className="w-full space-y-6 pb-12 font-sans text-slate-800 sm:space-y-7">
      {/* 1. Deep Forest Command Hero + Integrated Work Queue */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#031f10] via-[#05341b] to-[#0a5429] p-5 text-white shadow-lg ring-1 ring-emerald-300/15 sm:p-7">
        {/* Subtle Ambient Glows & Grid Texture */}
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-lime-400/15 blur-3xl" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
            backgroundSize: '22px 22px',
          }}
        />

        <div className="relative space-y-6">
          {/* Top Row: Title & Controls */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-emerald-200/20 bg-white/10 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-lime-200 backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-400 animate-pulse" aria-hidden="true" />
                <span>Executive Command Center</span>
              </div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                  Admin Dashboard
                </h1>
                {loading && (
                  <Loader2 aria-label="Refreshing dashboard" className="h-4 w-4 shrink-0 animate-spin text-lime-300" />
                )}
              </div>
              <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-emerald-100/80 sm:text-sm">
                Real-time telemetry across learners, catalog momentum, and operational review queues.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/15 focus-within:ring-2 focus-within:ring-lime-400 sm:text-sm">
                <Calendar aria-hidden="true" className="h-4 w-4 text-lime-300" />
                <span className="sr-only">Dashboard date range</span>
                <select
                  aria-label="Dashboard date range"
                  value={timeRange}
                  onChange={(event) => setTimeRange(event.target.value)}
                  className="min-h-10 cursor-pointer bg-transparent pr-1 text-xs font-semibold text-white outline-none sm:text-sm [&>option]:bg-[#052e16] [&>option]:text-white"
                >
                  {['Today', 'Last 7 Days', 'Last 30 Days', 'This Year'].map((range) => (
                    <option key={range} value={range}>{range}</option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                disabled={loading}
                onClick={() => setRefreshCount(count => count + 1)}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-lime-400 px-4 text-xs font-bold text-[#052e16] shadow-sm transition hover:bg-lime-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#031f10] disabled:opacity-60 cursor-pointer sm:text-sm"
              >
                <RefreshCw aria-hidden="true" className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Integrated Attention Queue Rail */}
          <section aria-labelledby="admin-review-heading" className="border-t border-white/10 pt-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity aria-hidden="true" className="h-3.5 w-3.5 text-lime-300" />
                <h2 id="admin-review-heading" className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-100/85">
                  Needs attention
                </h2>
              </div>
              <span className="text-[11px] text-emerald-200/70">Live review queues</span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {[
                { label: 'Signup requests', count: dashboardData?.pending_signups, to: '/admin/users?tab=signup-requests', icon: UserPlus, accent: 'text-lime-300 bg-lime-400/15 ring-lime-400/25' },
                { label: 'Assignment submissions', count: dashboardData?.pending_submissions, to: '/admin/assessments?tab=assignments', icon: Check, accent: 'text-emerald-300 bg-emerald-400/15 ring-emerald-400/25' },
                { label: 'Open student queries', count: dashboardData?.open_queries, to: '/admin/engagement?tab=student-queries', icon: MessageSquare, accent: 'text-amber-300 bg-amber-400/15 ring-amber-400/25' },
              ].map(({ label, count, to, icon: Icon, accent }) => (
                <Link
                  key={label}
                  to={to}
                  className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur-sm transition hover:border-lime-400/40 hover:bg-white/[0.11] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400"
                >
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${accent}`}>
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-emerald-50">{label}</span>
                    <span className="mt-0.5 flex items-baseline gap-1.5">
                      <span className="text-lg font-black tabular-nums leading-none text-white">
                        {typeof count === 'number' ? count.toLocaleString() : '—'}
                      </span>
                      <span className="text-[11px] text-emerald-200/65">
                        {typeof count === 'number' ? 'waiting' : 'unavailable'}
                      </span>
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-300/60 transition group-hover:translate-x-0.5 group-hover:text-lime-300" />
                </Link>
              ))}
            </div>
          </section>
        </div>
      </header>

      {loadFailed && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <span>{dashboardData ? 'Refresh failed. Previously loaded data is still displayed.' : 'Dashboard data could not be loaded. Try again in a moment.'}</span>
          <button
            type="button"
            onClick={() => setRefreshCount((count) => count + 1)}
            className="inline-flex min-h-9 items-center justify-center rounded-xl border border-rose-200 bg-white px-3.5 font-semibold text-rose-800 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. Telemetry KPI Tiles */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[
          {
            label: 'Total users',
            value: dashboardData ? kpi.total_users.toLocaleString() : '—',
            growth: kpi.users_growth,
            to: '/admin/users',
            icon: Users,
            glow: 'bg-emerald-500/12',
            iconWrap: 'bg-[#0d6e2e] text-white shadow-emerald-700/25',
            bar: 'from-[#0d6e2e] to-emerald-500',
            pill: 'bg-emerald-50 text-emerald-800 ring-emerald-200/80',
          },
          {
            label: 'Total courses',
            value: dashboardData ? kpi.total_courses.toLocaleString() : '—',
            growth: kpi.courses_growth,
            to: '/admin/courses',
            icon: BookOpen,
            glow: 'bg-amber-500/12',
            iconWrap: 'bg-amber-500 text-white shadow-amber-500/25',
            bar: 'from-amber-400 to-yellow-500',
            pill: 'bg-amber-50 text-amber-800 ring-amber-200/80',
          },
          {
            label: 'Total enrollments',
            value: dashboardData ? kpi.total_enrollments.toLocaleString() : '—',
            growth: kpi.enrollments_growth,
            to: '/admin/enrollments',
            icon: GraduationCap,
            glow: 'bg-lime-500/14',
            iconWrap: 'bg-lime-600 text-white shadow-lime-600/25',
            bar: 'from-lime-500 to-emerald-500',
            pill: 'bg-lime-50 text-lime-800 ring-lime-200/80',
          },
        ].map(({ label, value, growth, to, icon: Icon, glow, iconWrap, bar, pill }) => (
          <Link
            key={label}
            to={to}
            className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            <span aria-hidden="true" className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-2xl ${glow}`} />
            <div className="relative flex items-start justify-between gap-3">
              <div className="space-y-3">
                <span className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl shadow-md ${iconWrap}`}>
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</p>
                  <p className="mt-1 text-3xl font-black tabular-nums tracking-tight text-slate-950">{value}</p>
                </div>
              </div>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-400 transition group-hover:border-slate-900 group-hover:bg-slate-900 group-hover:text-white">
                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </span>
            </div>
            {dashboardData && (
              <div className="relative mt-4 flex items-center gap-2 text-xs">
                <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-bold ring-1 ring-inset ${pill}`}>
                  {growth}
                </span>
                <span className="text-slate-500">in selected period</span>
              </div>
            )}
            <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r opacity-70 transition-opacity group-hover:opacity-100 ${bar}`} />
          </Link>
        ))}
      </div>

      {/* 3. Middle Row: Activity Telemetry (8 cols) & Recent Users (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Activity Trend Card */}
        <section aria-labelledby="admin-activity-heading" className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-6 lg:col-span-8">
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#052e16] text-lime-300">
                <BarChart3 aria-hidden="true" className="h-4 w-4" />
              </span>
              <div>
                <h2 id="admin-activity-heading" className="text-sm font-extrabold text-slate-950 sm:text-base">
                  Client &amp; enrollment activity
                </h2>
                <p className="text-[11px] text-slate-500">Trend comparison across selected interval</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {/* Series Legend */}
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-lime-500" />
                  Clients
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#15803d]" />
                  Enrollments
                </span>
              </div>

              {/* Week / Month / Year Segmented Control */}
              <div role="group" aria-label="Chart time period" className="inline-flex items-center rounded-xl bg-slate-100 p-1 text-xs font-bold text-slate-600">
                {(['Week', 'Month', 'Year'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={activeRevenueTab === tab}
                    onClick={() => {
                      setActiveRevenueTab(tab);
                      setHoveredPoint(null);
                    }}
                    className={`min-h-8 rounded-lg px-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 cursor-pointer ${
                      activeRevenueTab === tab
                        ? 'bg-[#052e16] text-white shadow-sm'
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
          <div className="relative w-full pt-5 select-none">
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
                <div className="min-w-[136px] rounded-xl border border-emerald-400/20 bg-[#052e16] px-3 py-2 text-center shadow-xl">
                  <div className="flex items-center justify-center gap-2.5 whitespace-nowrap text-[11px] font-bold leading-tight">
                    <span className="inline-flex items-center gap-1 text-lime-300">
                      <span className="h-2 w-2 rounded-full bg-lime-400" />
                      {activeTooltip.clients} {activeTooltip.clients === 1 ? 'Client' : 'Clients'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      {activeTooltip.enrollments} {activeTooltip.enrollments === 1 ? 'Enroll' : 'Enrolls'}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] font-medium text-emerald-200/70">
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
                  <stop offset="0%" stopColor="#15803d" stopOpacity="0.24" />
                  <stop offset="85%" stopColor="#15803d" stopOpacity="0.03" />
                  <stop offset="100%" stopColor="#15803d" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="clientGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#84cc16" stopOpacity="0.24" />
                  <stop offset="85%" stopColor="#84cc16" stopOpacity="0.03" />
                  <stop offset="100%" stopColor="#84cc16" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Horizontal Dashed Gridlines */}
              <line x1="30" y1="20" x2="640" y2="20" stroke="#e2e8f0" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="30" y1="65" x2="640" y2="65" stroke="#e2e8f0" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="30" y1="110" x2="640" y2="110" stroke="#e2e8f0" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="30" y1="155" x2="640" y2="155" stroke="#e2e8f0" strokeDasharray="3 4" strokeWidth="1" />
              <line x1="30" y1="205" x2="640" y2="205" stroke="#cbd5e1" strokeWidth="1" />

              {/* Y-Axis Value Labels */}
              <text x="22" y="24" fill="#64748b" fontSize="11" fontWeight="600" textAnchor="end">
                {activeDataset ? `${Math.round(activeDataset.yCeiling)}` : '0'}
              </text>
              <text x="22" y="69" fill="#64748b" fontSize="11" fontWeight="600" textAnchor="end">
                {activeDataset ? `${Math.round(activeDataset.yCeiling * 0.75)}` : '0'}
              </text>
              <text x="22" y="114" fill="#64748b" fontSize="11" fontWeight="600" textAnchor="end">
                {activeDataset ? `${Math.round(activeDataset.yCeiling * 0.5)}` : '0'}
              </text>
              <text x="22" y="159" fill="#64748b" fontSize="11" fontWeight="600" textAnchor="end">
                {activeDataset ? `${Math.round(activeDataset.yCeiling * 0.25)}` : '0'}
              </text>
              <text x="22" y="209" fill="#64748b" fontSize="11" fontWeight="600" textAnchor="end">0</text>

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
                    stroke="#84cc16"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={activeDataset.enrollmentCurvePath}
                    fill="none"
                    stroke="#15803d"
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
                    className="cursor-pointer group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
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

                    {/* Hover crosshair line */}
                    {isSelected && (
                      <line x1={pt.x} y1={20} x2={pt.x} y2={205} stroke="#94a3b8" strokeDasharray="3 3" strokeWidth="1" opacity="0.6" />
                    )}

                    {/* Client Dot */}
                    <circle
                      cx={pt.x}
                      cy={pt.clientY}
                      r={isSelected ? 5.5 : 3.5}
                      fill="#84cc16"
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 2.5 : 1.8}
                      className={isSelected ? 'shadow-md' : 'transition-transform group-hover:scale-125'}
                    />

                    {/* Enrollment Dot */}
                    <circle
                      cx={pt.x}
                      cy={pt.enrollmentY}
                      r={isSelected ? 5.5 : 3.5}
                      fill="#15803d"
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
            <div aria-label="Chart time labels" className="mt-2.5 flex justify-between pl-8 pr-1 text-[10px] font-semibold text-slate-500 sm:text-xs">
              {activeDataset?.labels.map((lbl, idx) => {
                const mobileTick = idx === 0 || idx === Math.floor((activeDataset.labels.length - 1) / 2) || idx === activeDataset.labels.length - 1;
                return <span key={`${lbl}-${idx}`} className={`${mobileTick ? '' : 'hidden sm:inline'} whitespace-nowrap`}>{lbl}</span>;
              })}
            </div>
          </div>
        </section>

        {/* Recent Users Card */}
        <section aria-labelledby="recent-users-heading" className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-6 lg:col-span-4">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Users aria-hidden="true" className="h-4 w-4" />
                </span>
                <h2 id="recent-users-heading" className="text-sm font-extrabold text-slate-950 sm:text-base">
                  Recent Users
                </h2>
              </div>
              <Link
                to="/admin/users"
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 text-[11px] font-bold text-emerald-800 transition hover:border-[#0d6e2e] hover:bg-[#0d6e2e] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <span>View All</span>
                <ArrowRight className="h-3 w-3 stroke-[2.5]" />
              </Link>
            </div>

            {/* Users List */}
            <div className="mt-1 divide-y divide-slate-100">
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
                        className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-slate-200"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xs font-bold text-white">
                        {user.initials || 'U'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold leading-snug text-slate-900">
                        {user.name || 'User'}
                      </p>
                      <p className="truncate text-[11px] leading-tight text-slate-400">
                        {user.email || ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        user.role === 'Instructor'
                          ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80'
                          : user.role === 'Staff'
                          ? 'bg-lime-50 text-lime-800 ring-1 ring-lime-200/80'
                          : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80'
                      }`}
                    >
                      {user.role || 'Client'}
                    </span>
                    <span className="whitespace-nowrap text-[10px] font-medium text-slate-400">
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
        <section aria-labelledby="top-courses-heading" className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-6 lg:col-span-4">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <GraduationCap aria-hidden="true" className="h-4 w-4" />
                </span>
                <h2 id="top-courses-heading" className="text-sm font-extrabold text-slate-950 sm:text-base">
                  Top Courses
                </h2>
              </div>
              <Link
                to="/admin/courses"
                className="inline-flex min-h-8 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 text-[11px] font-bold text-emerald-800 transition hover:border-[#0d6e2e] hover:bg-[#0d6e2e] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <span>View All</span>
                <ArrowRight className="h-3 w-3 stroke-[2.5]" />
              </Link>
            </div>

            {/* Courses List */}
            <div className="mt-2 space-y-3">
              {topCourses.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  {!dashboardData && loading ? 'Loading courses…' : loadFailed ? 'Course activity is unavailable right now.' : 'No courses available yet.'}
                </p>
              ) : (
                topCourses.slice(0, 3).map((course, idx) => {
                  const pct = Math.max(8, Math.round(((course.students_count || 0) / maxEnrollments) * 100));
                  return (
                  <div
                    key={course.id || idx}
                    className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 transition hover:border-slate-200 hover:bg-slate-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        {course.thumbnail && !thumbnailErrors[idx] ? (
                          <img
                            src={course.thumbnail}
                            alt={course.title}
                            onError={() =>
                              setThumbnailErrors((prev) => ({ ...prev, [idx]: true }))
                            }
                            className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white">
                            <BookOpen className="h-4 w-4 text-slate-400" />
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold leading-snug text-slate-900">
                            {course.title}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                            <span>{course.students}</span>
                            <span className="inline-flex items-center gap-0.5 font-bold text-slate-700">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              <span>{course.rating}</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <svg
                        className="h-6 w-14 shrink-0 overflow-visible"
                        viewBox="0 0 60 22"
                      >
                        <path
                          d={course.spark_path || 'M 2 18 L 58 18'}
                          fill="none"
                          stroke={course.spark_color && !/#(1868f7|2563eb|3b82f6|0ea5e9|4f46e5|6366f1|06b6d4|8b5cf6)/i.test(course.spark_color) ? course.spark_color : '#16a34a'}
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0d6e2e] to-lime-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        {/* Platform Stats Donut Card */}
        <section aria-labelledby="platform-stats-heading" className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-6 lg:col-span-4">
          <div>
            {/* Header */}
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime-50 text-lime-700">
                <Users aria-hidden="true" className="h-4 w-4" />
              </span>
              <h2 id="platform-stats-heading" className="text-sm font-extrabold text-slate-950 sm:text-base">
                Audience Mix
              </h2>
            </div>

            {/* Donut Chart & Progress Legend */}
            <div className="flex items-center justify-between gap-4 pt-5">
              <div className="relative flex h-32 w-32 shrink-0 items-center justify-center sm:h-36 sm:w-36">
                <svg
                  className="h-full w-full -rotate-90"
                  viewBox="0 0 120 120"
                >
                  <circle
                    cx="60"
                    cy="60"
                    r="46"
                    fill="transparent"
                    stroke="#f1f5f9"
                    strokeWidth="14"
                  />

                  {clientLen > 0 && (
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="transparent"
                      stroke="#16a34a"
                      strokeWidth="14"
                      strokeDasharray={`${clientLen.toFixed(1)} ${circ.toFixed(1)}`}
                      strokeDashoffset="0"
                      strokeLinecap="round"
                    />
                  )}

                  {instLen > 0 && (
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="transparent"
                      stroke="#f59e0b"
                      strokeWidth="14"
                      strokeDasharray={`${instLen.toFixed(1)} ${circ.toFixed(1)}`}
                      strokeDashoffset={`${instOffset.toFixed(1)}`}
                      strokeLinecap="round"
                    />
                  )}

                  {staffLen > 0 && (
                    <circle
                      cx="60"
                      cy="60"
                      r="46"
                      fill="transparent"
                      stroke="#84cc16"
                      strokeWidth="14"
                      strokeDasharray={`${staffLen.toFixed(1)} ${circ.toFixed(1)}`}
                      strokeDashoffset={`${staffOffset.toFixed(1)}`}
                      strokeLinecap="round"
                    />
                  )}
                </svg>

                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <p className="text-xl font-black tabular-nums leading-tight text-slate-950">
                    {dashboardData ? platformStats.total_users_formatted : '—'}
                  </p>
                  <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Users
                  </p>
                </div>
              </div>

              <div className="flex-1 space-y-3.5 pl-1">
                {[
                  { label: 'Clients', pct: platformStats.clients_percentage, count: platformStats.clients_count, dot: 'bg-emerald-600', bar: 'bg-emerald-600' },
                  { label: 'Instructors', pct: platformStats.instructors_percentage, count: platformStats.instructors_count, dot: 'bg-amber-500', bar: 'bg-amber-500' },
                  { label: 'Staff', pct: platformStats.staff_percentage, count: platformStats.staff_count, dot: 'bg-lime-500', bar: 'bg-lime-500' },
                ].map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-semibold text-slate-600">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${row.dot}`} />
                        {row.label}
                      </span>
                      <span className="font-extrabold tabular-nums text-slate-950">
                        {dashboardData ? `${row.pct}%` : '—'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${dashboardData ? row.pct : 0}%` }} />
                    </div>
                    {dashboardData && (
                      <p className="text-[10px] font-medium tabular-nums text-slate-400">
                        {(row.count || 0).toLocaleString()} accounts
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Quick Actions Card */}
        <section aria-labelledby="quick-actions-heading" className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-6 lg:col-span-4">
          <div>
            {/* Header */}
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#052e16] text-lime-300">
                <Zap aria-hidden="true" className="h-4 w-4" />
              </span>
              <h2 id="quick-actions-heading" className="text-sm font-extrabold text-slate-950 sm:text-base">
                Quick Actions
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-4">
              {quickActions.map((action) => {
                const IconComponent = action.icon;
                return (
                  <Link
                    key={action.label}
                    to={action.to}
                    className="group flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3 py-3 text-left transition duration-150 hover:border-[#052e16] hover:bg-[#052e16] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#0d6e2e] shadow-2xs transition group-hover:bg-white/10 group-hover:text-lime-300">
                      <IconComponent aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 truncate text-xs font-bold leading-tight text-slate-800 transition-colors group-hover:text-white">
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
