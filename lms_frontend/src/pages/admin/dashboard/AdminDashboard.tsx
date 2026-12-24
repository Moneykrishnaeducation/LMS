import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  BookOpen,
  Check,
  TrendingUp,
  BarChart3,
  MoreVertical,
  GraduationCap,
  Star,
  Zap,
  UserPlus,
  Video,
  Award,
  MessageSquare,
  Calendar,
  ChevronDown,
  ArrowRight,
  Clock,
  Loader2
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
  const [timeRange, setTimeRange] = useState('Last 30 Days');
  const [isTimeDropdownOpen, setIsTimeDropdownOpen] = useState(false);
  const [activeRevenueTab, setActiveRevenueTab] = useState<'Week' | 'Month' | 'Year'>('Month');
  const [hoveredPoint, setHoveredPoint] = useState<CalculatedPoint | null>(null);
  const [avatarErrors, setAvatarErrors] = useState<Record<number, boolean>>({});
  const [thumbnailErrors, setThumbnailErrors] = useState<Record<number, boolean>>({});

  // Fetch real-time data from backend endpoint
  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      setLoading(true);
      try {
        const data = await api.getAdminDashboard(timeRange);
        if (isMounted && data) {
          setDashboardData(data);
        }
      } catch (err) {
        console.error('Failed to load admin dashboard data from backend:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, [timeRange]);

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
    { label: 'Add Course', icon: BookOpen, to: '/admin/courses' },
    { label: 'Add User', icon: UserPlus, to: '/admin/users' },
    { label: 'Approvals', icon: Check, to: '/admin/courses' },
    { label: 'Live Classes', icon: Video, to: '/admin/live-classes' },
    { label: 'Certificates', icon: Award, to: '/admin/certificates' },
    { label: 'Community', icon: MessageSquare, to: '/admin/community' },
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
    <div className="w-full space-y-6 pb-12 font-sans text-slate-800">
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-[26px] font-bold text-[#0f172a] tracking-tight">
              Admin Dashboard
            </h1>
            {loading && (
              <Loader2 className="w-4 h-4 text-[#1868f7] animate-spin shrink-0" />
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-500 font-normal mt-0.5">
            Welcome back! Here's what's happening on your platform today.
          </p>
        </div>

        {/* Date Filter Dropdown */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setIsTimeDropdownOpen(!isTimeDropdownOpen)}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-white border border-slate-200/90 rounded-lg text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-slate-500 stroke-[1.8]" />
            <span>{timeRange}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {isTimeDropdownOpen && (
            <div className="absolute right-0 mt-1.5 w-36 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30 text-xs font-medium text-slate-700 animate-in fade-in slide-in-from-top-1">
              {['Today', 'Last 7 Days', 'Last 30 Days', 'This Year'].map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => {
                    setTimeRange(range);
                    setIsTimeDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 hover:bg-slate-50 cursor-pointer ${
                    timeRange === range ? 'text-[#1868f7] font-semibold bg-blue-50/50' : ''
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Top 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Total Users (Vibrant Royal Blue) */}
        <Link
          to="/admin/users"
          className="relative overflow-hidden rounded-2xl bg-[#1868f7] p-5 text-white shadow-2xs block transition-transform hover:scale-[1.01]"
        >
          <Users className="absolute right-4 -top-1 w-20 h-20 text-white/[0.12] pointer-events-none" />

          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center text-white shrink-0 shadow-2xs">
                <Users className="w-6 h-6 stroke-[2.2]" />
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight leading-none text-white">
                  {kpi.total_users.toLocaleString()}
                </p>
                <p className="text-xs text-white/85 font-normal mt-1">
                  Total Users
                </p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[#34d399] font-bold text-xs flex items-center gap-0.5 justify-end">
                <span className="text-[10px]">↑</span> {kpi.users_growth.replace('+', '')}
              </span>
            </div>
          </div>
        </Link>

        {/* Card 2: Total Courses (Golden / Amber) */}
        <Link
          to="/admin/courses"
          className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#d97706] to-[#eab308] p-5 text-white shadow-2xs block transition-transform hover:scale-[1.01]"
        >
          <GraduationCap className="absolute right-4 -top-1 w-20 h-20 text-white/[0.14] pointer-events-none" />

          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center text-white shrink-0 shadow-2xs">
                <BookOpen className="w-6 h-6 stroke-[2.2]" />
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight leading-none text-white">
                  {kpi.total_courses.toLocaleString()}
                </p>
                <p className="text-xs text-white/85 font-normal mt-1">
                  Total Courses
                </p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[#34d399] font-bold text-xs flex items-center gap-0.5 justify-end">
                <span className="text-[10px]">↑</span> {kpi.courses_growth.replace('+', '')}
              </span>
            </div>
          </div>
        </Link>

        {/* Card 4: Total Enrollments (White Card) */}
        <Link
          to="/admin/enrollments"
          className="relative overflow-hidden rounded-2xl bg-white border border-slate-100/90 p-5 shadow-2xs flex items-center justify-between block transition-transform hover:scale-[1.01]"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-[#1868f7] text-white flex items-center justify-center shrink-0 shadow-2xs">
              <Check className="w-6 h-6 stroke-[3]" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900 tracking-tight leading-none">
                {kpi.total_enrollments.toLocaleString()}
              </p>
              <p className="text-xs text-slate-500 font-normal mt-1">
                Total Enrollments
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end justify-center">
            <TrendingUp className="w-7 h-7 text-slate-200 stroke-[1.8]" />
            <span className="text-[#10b981] font-bold text-xs flex items-center gap-0.5 mt-1">
              <span className="text-[10px]">↑</span> {kpi.enrollments_growth.replace('+', '')}
            </span>
          </div>
        </Link>
      </div>

      {/* 3. Middle Row: Revenue Overview (65%) & Recent Users (35%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Revenue Overview Card */}
        <div className="lg:col-span-8 bg-white border border-slate-100/90 rounded-2xl p-6 shadow-2xs flex flex-col justify-between">
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-5 h-5 text-[#1868f7] stroke-[2.2]" />
              <h2 className="text-base font-bold text-slate-800">
                Client & Enrollment Overview
              </h2>
            </div>

            <div className="flex items-center gap-3">
              {/* Series Legend */}
              <div className="hidden sm:flex items-center gap-3 text-[11px] font-semibold text-slate-600">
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
              <div className="inline-flex items-center bg-slate-100/80 p-0.5 rounded-full text-xs font-semibold text-slate-600">
                {(['Week', 'Month', 'Year'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setActiveRevenueTab(tab);
                      setHoveredPoint(null);
                    }}
                    className={`px-3.5 py-1 rounded-full transition-all cursor-pointer ${
                      activeRevenueTab === tab
                        ? 'bg-[#0f172a] text-white shadow-2xs font-semibold'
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
              viewBox="0 0 650 220"
              className="w-full h-56 sm:h-64 overflow-visible"
              preserveAspectRatio="none"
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
                    className="cursor-pointer group"
                    onMouseEnter={() => setHoveredPoint(pt)}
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

            {/* X-Axis Labels */}
            <div className="flex justify-between pl-8 pr-1 mt-2 text-xs font-medium text-slate-500">
              {activeDataset?.labels.map((lbl, idx) => (
                <span key={idx}>{lbl}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Users Card */}
        <div className="lg:col-span-4 bg-white border border-slate-100/90 rounded-2xl p-6 shadow-2xs flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100/60">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#1868f7] stroke-[2.2]" />
                <h2 className="text-base font-bold text-slate-800">
                  Recent Users
                </h2>
              </div>
              <Link
                to="/admin/users"
                className="text-xs font-semibold text-[#1868f7] hover:text-blue-700 flex items-center gap-1 transition-colors"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
              </Link>
            </div>

            {/* Users List */}
            <div className="divide-y divide-slate-100/60">
              {recentUsers.slice(0, 5).map((user, idx) => {
                if (!user) return null;
                return (
                <div
                  key={user.id || idx}
                  className="py-3 flex items-center justify-between gap-3 group hover:bg-slate-50/50 -mx-2 px-2 rounded-xl transition"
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

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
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
                    <Link
                      to="/admin/users"
                      className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                      title="User Actions"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Bottom Row: Top Courses (4 cols), Platform Stats (4 cols), Quick Actions (4 cols) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 items-stretch">
        {/* Top Courses Card */}
        <div className="lg:col-span-4 bg-white border border-slate-100/90 rounded-2xl p-6 shadow-2xs flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100/60">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-[#1868f7] stroke-[2.2]" />
                <h2 className="text-base font-bold text-slate-800">
                  Top Courses
                </h2>
              </div>
              <Link
                to="/admin/courses"
                className="text-xs font-semibold text-[#1868f7] hover:text-blue-700 flex items-center gap-1 transition-colors"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
              </Link>
            </div>

            {/* Courses List */}
            <div className="divide-y divide-slate-100/60 mt-1">
              {topCourses.length === 0 ? (
                <p className="py-6 text-xs text-slate-400 text-center">
                  No courses available yet.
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
        </div>

        {/* Platform Stats Donut Card */}
        <div className="lg:col-span-4 bg-white border border-slate-100/90 rounded-2xl p-6 shadow-2xs flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100/60">
              <Clock className="w-5 h-5 text-[#1868f7] stroke-[2.2]" />
              <h2 className="text-base font-bold text-slate-800">
                Platform Stats
              </h2>
            </div>

            {/* Donut Chart & Legend */}
            <div className="flex items-center justify-between gap-4 pt-4">
              {/* Donut Chart SVG */}
              <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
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
                    {platformStats.total_users_formatted}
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
                    {platformStats.clients_percentage}%
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#eab308] shrink-0"></span>
                    <span className="text-slate-600 font-medium">Instructors</span>
                  </div>
                  <span className="font-bold text-slate-900">
                    {platformStats.instructors_percentage}%
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#8b5cf6] shrink-0"></span>
                    <span className="text-slate-600 font-medium">Staff</span>
                  </div>
                  <span className="font-bold text-slate-900">
                    {platformStats.staff_percentage}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions Card */}
        <div className="lg:col-span-4 bg-white border border-slate-100/90 rounded-2xl p-6 shadow-2xs flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="flex items-center gap-2 pb-4 border-b border-slate-100/60">
              <Zap className="w-5 h-5 text-amber-500 fill-amber-500 stroke-[2]" />
              <h2 className="text-base font-bold text-slate-800">
                Quick Actions
              </h2>
            </div>

            {/* 2x3 Grid of Actions */}
            <div className="grid grid-cols-3 gap-2.5 pt-4">
              {quickActions.map((action, idx) => {
                const IconComponent = action.icon;
                return (
                  <Link
                    key={idx}
                    to={action.to}
                    className="h-20 flex flex-col items-center justify-center p-2 rounded-xl border border-slate-100/80 bg-[#f9fafc] hover:bg-blue-50/50 hover:border-blue-200 transition-all text-center group shadow-2xs cursor-pointer"
                  >
                    <IconComponent className="w-5 h-5 text-[#1868f7] stroke-[2] group-hover:scale-110 transition-transform" />
                    <span className="text-[11px] font-semibold text-slate-700 mt-2 leading-tight group-hover:text-[#1868f7] transition-colors whitespace-nowrap">
                      {action.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
