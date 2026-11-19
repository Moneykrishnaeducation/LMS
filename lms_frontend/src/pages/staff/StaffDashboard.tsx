import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { 
  DollarSign, 
  Users, 
  BookOpen, 
  Star, 
  PlusCircle, 
  Video, 
  ArrowRight,
  TrendingUp,
  CheckSquare,
  Clock,
  Sparkles,
  BarChart3,
  Building2,
  Search,
  Mail,
  MessageSquare,
  Calendar,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  ArrowUpRight,
  Activity,
  GraduationCap,
  Layers,
  RefreshCw
} from 'lucide-react';
import { api } from '../../services/api';
import { StaffDashboardResponse } from '../../types';
import { useAuth } from '../../context/AuthContext';

type ChartMetric = 'enrollments' | 'revenue' | 'completion';
type ChartPeriod = '6m' | '12m';

export const StaffDashboard: React.FC = () => {
  const { user } = useAuth();
  
  // Single Unified API State: /api/v1/staff/dashboard/
  const [dashboardData, setDashboardData] = useState<StaffDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Chart Controls
  const [selectedMetric, setSelectedMetric] = useState<ChartMetric>('enrollments');
  const [selectedPeriod, setSelectedPeriod] = useState<ChartPeriod>('12m');
  const [activeHoverIndex, setActiveHoverIndex] = useState<number | null>(null);

  // Client Controls & 10-Row Pagination
  const [clientSearch, setClientSearch] = useState('');
  const [clientFilter, setClientFilter] = useState<'all' | 'enterprise' | 'individual' | 'high_progress' | 'attention'>('all');
  const [clientPage, setClientPage] = useState(1);
  const CLIENTS_PER_PAGE = 10;

  // Course Controls & 10-Row Pagination
  const [courseSearch, setCourseSearch] = useState('');
  const [courseCategoryFilter, setCourseCategoryFilter] = useState<string>('all');
  const [coursePage, setCoursePage] = useState(1);
  const COURSES_PER_PAGE = 10;

  // =========================================================================
  // SINGLE API CALL: GET /api/v1/staff/dashboard/?period=12m (or 6m)
  // =========================================================================
  const fetchDashboardData = useCallback(async (period: ChartPeriod, isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const data = await api.getStaffDashboard(period);
      if (data) {
        setDashboardData(data);
      }
    } catch (err) {
      console.error('Failed to load staff dashboard via single endpoint', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData(selectedPeriod);
  }, [fetchDashboardData, selectedPeriod]);

  // Destructure from the single API payload
  const kpis = dashboardData?.kpis;
  const monthlyData = useMemo(() => dashboardData?.monthly_analytics?.monthly_data || [], [dashboardData]);
  const monthlySummary = dashboardData?.monthly_analytics?.summary || null;
  const clients = useMemo(() => dashboardData?.clients || [], [dashboardData]);
  const clientStats = dashboardData?.client_stats || { total: 0, enterpriseCount: 0, avgProgress: 0, highPerformers: 0 };
  const courses = useMemo(() => dashboardData?.courses || [], [dashboardData]);
  const liveClasses = useMemo(() => dashboardData?.live_classes || [], [dashboardData]);

  // Greeting
  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  // Filtered Clients list (derived from API response)
  const filteredClients = useMemo(() => {
    return clients.filter(client => {
      const query = clientSearch.toLowerCase();
      const matchesSearch = 
        client.name.toLowerCase().includes(query) ||
        client.email.toLowerCase().includes(query) ||
        client.organization.toLowerCase().includes(query) ||
        client.enrolledCourses.some(c => c.toLowerCase().includes(query));

      if (!matchesSearch) return false;

      if (clientFilter === 'enterprise') return client.clientType === 'Enterprise' || client.clientType === 'Corporate Team';
      if (clientFilter === 'individual') return client.clientType === 'Individual';
      if (clientFilter === 'high_progress') return client.progress >= 70;
      if (clientFilter === 'attention') return client.progress < 30;
      return true;
    });
  }, [clients, clientSearch, clientFilter]);

  // Filtered Courses (derived from API response)
  const filteredCourses = useMemo(() => {
    return courses.filter(c => {
      const query = courseSearch.toLowerCase();
      const matchesSearch = 
        c.title.toLowerCase().includes(query) ||
        (c.category?.name || '').toLowerCase().includes(query);
      
      if (!matchesSearch) return false;
      if (courseCategoryFilter !== 'all') {
        return (c.category?.slug === courseCategoryFilter || c.category?.name?.toLowerCase() === courseCategoryFilter.toLowerCase());
      }
      return true;
    });
  }, [courses, courseSearch, courseCategoryFilter]);

  // Course Categories
  const categoriesList = useMemo(() => {
    const set = new Set<string>();
    courses.forEach(c => {
      if (c.category?.name) set.add(c.category.name);
    });
    return Array.from(set);
  }, [courses]);

  // Reset pagination on filter or search changes
  useEffect(() => {
    setClientPage(1);
  }, [clientSearch, clientFilter]);

  useEffect(() => {
    setCoursePage(1);
  }, [courseSearch, courseCategoryFilter]);

  // 10 Rows per table calculation
  const paginatedClients = useMemo(() => {
    const start = (clientPage - 1) * CLIENTS_PER_PAGE;
    return filteredClients.slice(start, start + CLIENTS_PER_PAGE);
  }, [filteredClients, clientPage]);

  const totalClientPages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredClients.length / CLIENTS_PER_PAGE));
  }, [filteredClients]);

  const paginatedCourses = useMemo(() => {
    const start = (coursePage - 1) * COURSES_PER_PAGE;
    return filteredCourses.slice(start, start + COURSES_PER_PAGE);
  }, [filteredCourses, coursePage]);

  const totalCoursePages = useMemo(() => {
    return Math.max(1, Math.ceil(filteredCourses.length / COURSES_PER_PAGE));
  }, [filteredCourses]);

  // Chart Metric Calculations from Single API Endpoint
  const chartMetrics = useMemo(() => {
    if (monthlyData.length === 0) {
      return { maxVal: 10, minVal: 0, avgVal: 0, sumVal: 0, peakMonth: '—', values: [] };
    }

    const values = monthlyData.map(d => {
      if (selectedMetric === 'enrollments') return d.enrollments;
      if (selectedMetric === 'revenue') return d.revenue;
      return d.completionRate;
    });

    const maxVal = Math.max(...values, 1);
    const minVal = Math.min(...values);
    const sumVal = values.reduce((a, b) => a + b, 0);
    const avgVal = Math.round(sumVal / values.length);

    const peakIndex = values.indexOf(maxVal);
    const peakMonth = monthlyData[peakIndex]?.month || '';

    return { maxVal, minVal, avgVal, sumVal, peakMonth, values };
  }, [monthlyData, selectedMetric]);

  // SVG Smooth Curved Path Generator
  const generateSvgCurve = useMemo(() => {
    const width = 800;
    const height = 180;
    const padding = 30;
    const dataPoints = monthlyData;
    const max = Math.max(chartMetrics.maxVal * 1.15, 1);

    if (dataPoints.length === 0) return { path: '', areaPath: '', points: [] };

    const points = dataPoints.map((d, index) => {
      const val = selectedMetric === 'enrollments' 
        ? d.enrollments 
        : selectedMetric === 'revenue' 
          ? d.revenue 
          : d.completionRate;

      const x = padding + (index / Math.max(dataPoints.length - 1, 1)) * (width - padding * 2);
      const y = height - padding - (val / max) * (height - padding * 2);
      return { x, y, val, month: d.shortMonth, fullMonth: d.month, data: d };
    });

    if (points.length === 1) {
      return { path: `M ${points[0].x} ${points[0].y}`, areaPath: '', points };
    }

    let path = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const curr = points[i];
      const next = points[i + 1];
      const cpX = (curr.x + next.x) / 2;
      path += ` C ${cpX} ${curr.y}, ${cpX} ${next.y}, ${next.x} ${next.y}`;
    }

    const lastX = points[points.length - 1].x;
    const firstX = points[0].x;
    const baseY = height - padding + 10;
    const areaPath = `${path} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;

    return { path, areaPath, points };
  }, [monthlyData, chartMetrics.maxVal, selectedMetric]);

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-300">
      
      {/* Top Banner & Instructor Greeting */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 sm:p-8 text-white shadow-xl border border-indigo-900/30">
        <div className="absolute -right-24 -top-24 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-purple-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-semibold backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-indigo-300 animate-pulse" />
              <span>Unified Single Endpoint • /api/v1/staff/dashboard/</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white">
              {greeting}, {user?.first_name || user?.username || 'Instructor'}!
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 font-normal leading-relaxed">
              Consolidated staff dashboard powered by a single aggregated API endpoint providing live course metrics, 
              monthly enrollment charts, and the client learner directory.
            </p>

            {/* Micro Status Bar */}
            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <div className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                <span>{clientStats.enterpriseCount} Enterprise Clients</span>
              </div>
              <span className="text-slate-600">•</span>
              <div className="flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-emerald-400" />
                <span>{(kpis?.totalStudents || courses.reduce((a, c) => a + (c.students_count || 0), 0)).toLocaleString()} Enrolled Learners</span>
              </div>
              <span className="text-slate-600">•</span>
              <div className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-amber-400" />
                <span>{courses.length} Active Courses</span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-3 self-start lg:self-center">
            <Link
              to="/staff/course-create"
              className="px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create Course</span>
            </Link>

            <Link
              to="/staff/live-classes"
              className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 active:scale-95 text-white text-xs font-bold border border-white/15 backdrop-blur-md flex items-center gap-2 transition-all cursor-pointer"
            >
              <Video className="w-4 h-4 text-purple-400" />
              <span>Live Class</span>
            </Link>

            <button
              onClick={() => fetchDashboardData(selectedPeriod, true)}
              className="p-3 rounded-2xl bg-white/10 hover:bg-white/15 active:scale-95 text-white border border-white/15 backdrop-blur-md transition-all cursor-pointer"
              title="Refresh Single API Endpoint"
            >
              <RefreshCw className={`w-4 h-4 ${(loading || refreshing) ? 'animate-spin text-indigo-400' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Revenue Card */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Gross Royalties</span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              ${(kpis?.totalRevenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="inline-flex items-center text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                <TrendingUp className="w-3 h-3 mr-1" />
                {kpis?.growthRate !== undefined ? `${kpis.growthRate >= 0 ? '+' : ''}${kpis.growthRate}% MoM` : 'Live Revenue'}
              </span>
              <span className="text-[11px] text-slate-400">calculated in endpoint</span>
            </div>
          </div>
        </div>

        {/* Active Clients & Learners Card */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Client Learners</span>
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {(kpis?.totalStudents || courses.reduce((a, c) => a + (c.students_count || 0), 0)).toLocaleString()}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="inline-flex items-center text-[11px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                <ArrowUpRight className="w-3 h-3 mr-0.5" />
                {clientStats.total} registered
              </span>
              <span className="text-[11px] text-slate-400">active roster</span>
            </div>
          </div>
        </div>

        {/* Published Curriculum Card */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Programs</span>
            <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {courses.length}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md">
                {kpis?.totalModules || courses.reduce((acc, c) => acc + (c.sections?.length || 1), 0)} modules
              </span>
              <span className="text-[11px] text-slate-400">published catalog</span>
            </div>
          </div>
        </div>

        {/* Client Satisfaction Card */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Client Satisfaction</span>
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {kpis?.avgRating || '5.0'} <span className="text-sm font-semibold text-slate-400">/ 5.0</span>
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="inline-flex items-center text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                ★ {kpis?.avgRating && Number(kpis.avgRating) > 0 ? `${(Number(kpis.avgRating) * 20).toFixed(0)}% Satisfaction` : 'Verified Feedback'}
              </span>
              <span className="text-[11px] text-slate-400">{(kpis?.totalReviews || 0).toLocaleString()} verified ratings</span>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 📊 FEATURE 1: MONTHLY COURSE CHART / GRAPH (SINGLE API SOURCE)  */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        {/* Chart Header & Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-black text-slate-900 tracking-tight">
                Monthly Course Performance & Enrollment Trajectory
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Data delivered via single endpoint: <code className="bg-slate-100 px-1.5 py-0.5 rounded text-indigo-600 font-mono text-[11px]">/api/v1/staff/dashboard/?period={selectedPeriod}</code>
            </p>
          </div>

          {/* Metric & Period Toggle Pills */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Metric Switcher */}
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold">
              <button
                onClick={() => setSelectedMetric('enrollments')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  selectedMetric === 'enrollments'
                    ? 'bg-white text-indigo-600 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Enrollments
              </button>
              <button
                onClick={() => setSelectedMetric('revenue')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  selectedMetric === 'revenue'
                    ? 'bg-white text-indigo-600 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Royalties ($)
              </button>
              <button
                onClick={() => setSelectedMetric('completion')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  selectedMetric === 'completion'
                    ? 'bg-white text-indigo-600 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Avg Progress (%)
              </button>
            </div>

            {/* Timeframe Switcher (Queries the single dashboard endpoint with selected period) */}
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-semibold">
              <button
                onClick={() => setSelectedPeriod('6m')}
                disabled={loading || refreshing}
                className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  selectedPeriod === '6m'
                    ? 'bg-indigo-600 text-white shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Last 6M
              </button>
              <button
                onClick={() => setSelectedPeriod('12m')}
                disabled={loading || refreshing}
                className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                  selectedPeriod === '12m'
                    ? 'bg-indigo-600 text-white shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Full 12M
              </button>
            </div>
          </div>
        </div>

        {/* Visual Graph Area */}
        <div className="relative pt-4">
          
          {/* Active Hover Tooltip */}
          {activeHoverIndex !== null && monthlyData[activeHoverIndex] && (
            <div 
              className="absolute -top-3 z-30 transition-all pointer-events-none transform -translate-x-1/2 bg-slate-900/95 text-white p-3 rounded-2xl shadow-xl text-xs backdrop-blur-md border border-slate-700 min-w-[210px]"
              style={{
                left: `${((activeHoverIndex + 0.5) / monthlyData.length) * 100}%`
              }}
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                <span className="font-bold text-slate-200">
                  {monthlyData[activeHoverIndex].month} {monthlyData[activeHoverIndex].year}
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  monthlyData[activeHoverIndex].growth >= 0 
                    ? 'bg-emerald-950 text-emerald-400' 
                    : 'bg-rose-950 text-rose-400'
                }`}>
                  {monthlyData[activeHoverIndex].growth >= 0 ? '+' : ''}{monthlyData[activeHoverIndex].growth}% MoM
                </span>
              </div>
              <div className="space-y-1 pt-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">
                    {selectedMetric === 'enrollments' ? 'Course Enrollments:' : selectedMetric === 'revenue' ? 'Monthly Revenue:' : 'Avg Progress:'}
                  </span>
                  <span className="font-black text-indigo-300 text-sm">
                    {selectedMetric === 'enrollments' 
                      ? `${monthlyData[activeHoverIndex].enrollments.toLocaleString()} students`
                      : selectedMetric === 'revenue'
                        ? `$${monthlyData[activeHoverIndex].revenue.toLocaleString()}`
                        : `${monthlyData[activeHoverIndex].completionRate}%`}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Active Learners:</span>
                  <span className="font-semibold text-slate-200">{monthlyData[activeHoverIndex].activeLearners}</span>
                </div>
                {monthlyData[activeHoverIndex].topCourse && (
                  <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800 truncate">
                    Top Course: <span className="text-amber-300 font-medium">{monthlyData[activeHoverIndex].topCourse}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Background Grid Horizontal Guides */}
          <div className="absolute inset-x-0 top-12 bottom-12 flex flex-col justify-between pointer-events-none opacity-40">
            <div className="border-b border-dashed border-slate-200 w-full"></div>
            <div className="border-b border-dashed border-slate-200 w-full"></div>
            <div className="border-b border-dashed border-slate-200 w-full"></div>
            <div className="border-b border-dashed border-slate-200 w-full"></div>
          </div>

          {/* Combined Bar + SVG Graph Container */}
          <div className="h-64 sm:h-72 w-full flex items-end justify-between gap-2 sm:gap-4 relative pt-10 px-2 sm:px-6">
            
            {/* SVG Curvature Layer Overlay */}
            <svg 
              className="absolute inset-0 w-full h-full pointer-events-none z-10" 
              viewBox="0 0 800 180" 
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="areaGradientSingleEndpoint" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {generateSvgCurve.areaPath && (
                <path d={generateSvgCurve.areaPath} fill="url(#areaGradientSingleEndpoint)" />
              )}
              {generateSvgCurve.path && (
                <path 
                  d={generateSvgCurve.path} 
                  fill="none" 
                  stroke="#4f46e5" 
                  strokeWidth="3.5" 
                  strokeLinecap="round" 
                  strokeLinejoin="round" 
                />
              )}
            </svg>

            {/* Individual Monthly Bars from Single API Endpoint */}
            {monthlyData.length === 0 ? (
              <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                {loading ? 'Loading monthly telemetry from /api/v1/staff/dashboard/...' : 'No monthly course data recorded yet.'}
              </div>
            ) : (
              monthlyData.map((item, idx) => {
                const currentVal = selectedMetric === 'enrollments' 
                  ? item.enrollments 
                  : selectedMetric === 'revenue' 
                    ? item.revenue 
                    : item.completionRate;

                const barHeightPct = Math.max(Math.round((currentVal / chartMetrics.maxVal) * 100), 5);
                const isHovered = activeHoverIndex === idx;

                return (
                  <div
                    key={`${item.month}-${item.year}`}
                    onMouseEnter={() => setActiveHoverIndex(idx)}
                    onMouseLeave={() => setActiveHoverIndex(null)}
                    className="flex-1 flex flex-col items-center justify-end h-full group relative z-20 cursor-pointer"
                  >
                    <span className={`text-[10px] font-bold mb-1.5 transition-all ${
                      isHovered ? 'text-indigo-600 scale-110 font-black' : 'text-slate-400 group-hover:text-slate-600'
                    }`}>
                      {selectedMetric === 'revenue' ? `$${currentVal.toFixed(0)}` : currentVal}
                      {selectedMetric === 'completion' ? '%' : ''}
                    </span>

                    <div className="w-full max-w-[44px] bg-slate-100 rounded-t-xl overflow-hidden h-full flex items-end transition-all">
                      <div
                        style={{ height: `${barHeightPct}%` }}
                        className={`w-full rounded-t-xl transition-all duration-300 ${
                          isHovered
                            ? 'bg-gradient-to-t from-indigo-700 to-indigo-500 shadow-md shadow-indigo-300'
                            : 'bg-gradient-to-t from-indigo-500/80 to-indigo-400/90 group-hover:from-indigo-600 group-hover:to-indigo-500'
                        }`}
                      />
                    </div>

                    <div className="mt-2 text-center">
                      <span className={`text-xs font-semibold block transition-colors ${
                        isHovered ? 'text-indigo-600 font-bold' : 'text-slate-500'
                      }`}>
                        {item.shortMonth}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Telemetry Summary Strip Delivered via Single API */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-medium text-slate-400 block">Peak Month</span>
            <span className="text-sm font-bold text-slate-800 mt-0.5 block">
              {monthlySummary?.peak_month || chartMetrics.peakMonth}
            </span>
            <span className="text-[10px] text-emerald-600 font-semibold">Highest course volume</span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-medium text-slate-400 block">Monthly Average</span>
            <span className="text-sm font-bold text-slate-800 mt-0.5 block">
              {selectedMetric === 'revenue' 
                ? `$${(monthlySummary?.avg_monthly_revenue ?? chartMetrics.avgVal).toLocaleString()}` 
                : `${(monthlySummary?.avg_monthly_enrollments ?? chartMetrics.avgVal).toLocaleString()} enrollments`}
            </span>
            <span className="text-[10px] text-indigo-600 font-semibold">Calculated in API</span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-medium text-slate-400 block">Total Volume</span>
            <span className="text-sm font-bold text-slate-800 mt-0.5 block">
              {selectedMetric === 'revenue' 
                ? `$${(monthlySummary?.total_revenue ?? chartMetrics.sumVal).toLocaleString()}` 
                : `${(monthlySummary?.total_enrollments ?? chartMetrics.sumVal).toLocaleString()} enrollments`}
            </span>
            <span className="text-[10px] text-purple-600 font-semibold">Over {selectedPeriod === '6m' ? '6' : '12'} months</span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-medium text-slate-400 block">Forecast Growth</span>
            <span className="text-sm font-bold text-emerald-600 mt-0.5 block">
              {monthlySummary?.forecast_growth !== undefined ? `+${monthlySummary.forecast_growth}% Projected` : 'Steady Trajectory'}
            </span>
            <span className="text-[10px] text-slate-500 font-medium">Cohort velocity</span>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 🏢 FEATURE 2: CLIENT & ENTERPRISE DIRECTORY (FROM SINGLE API)  */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Section Header */}
        <div className="p-6 sm:p-8 border-b border-slate-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold mb-2">
                <Building2 className="w-3.5 h-3.5" />
                <span>Client & Enterprise Accounts</span>
              </div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">
                Client Accounts & Corporate Learner Roster
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Active corporate B2B clients, organizational teams, and independent learners delivered via the dashboard API.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/staff/students"
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
              >
                <span>Full Student Roster</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Client Filter & Search Toolbar */}
          <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setClientFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  clientFilter === 'all'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Clients ({clientStats.total})
              </button>
              <button
                onClick={() => setClientFilter('enterprise')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  clientFilter === 'enterprise'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Enterprise & Teams ({clientStats.enterpriseCount})</span>
              </button>
              <button
                onClick={() => setClientFilter('individual')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  clientFilter === 'individual'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Individual Clients
              </button>
              <button
                onClick={() => setClientFilter('high_progress')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer text-emerald-700 ${
                  clientFilter === 'high_progress'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50 hover:bg-emerald-100'
                }`}
              >
                High Progress (≥70%)
              </button>
              <button
                onClick={() => setClientFilter('attention')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer text-amber-700 ${
                  clientFilter === 'attention'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-amber-50 hover:bg-amber-100'
                }`}
              >
                Needs Follow-up (&lt;30%)
              </button>
            </div>

            {/* Client Search Bar */}
            <div className="w-full lg:w-72 relative">
              <input
                type="text"
                placeholder="Search clients, organization, email..."
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>
        </div>

        {/* Client Table View */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-4">Client / Learner</th>
                <th className="px-6 py-4">Organization & Account Type</th>
                <th className="px-6 py-4">Enrolled Curriculum</th>
                <th className="px-6 py-4">Course Progress</th>
                <th className="px-6 py-4">Last Activity</th>
                <th className="px-6 py-4 text-right">Direct Client Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400">
                    <Building2 className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-600">No client accounts found</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Try clearing your search query or switching filters.</p>
                  </td>
                </tr>
              ) : (
                paginatedClients.map((client) => {
                  const isHigh = client.progress >= 70;
                  const isLow = client.progress < 30;

                  return (
                    <tr key={client.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Client Info */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {client.avatar ? (
                            <img
                              src={client.avatar}
                              alt={client.name}
                              className="w-10 h-10 rounded-full object-cover ring-2 ring-indigo-50"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-600 to-purple-600 text-white font-bold flex items-center justify-center text-xs shadow-xs">
                              {client.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                            </div>
                          )}
                          <div>
                            <p className="font-bold text-slate-900 flex items-center gap-1.5">
                              {client.name}
                              {client.clientType === 'Enterprise' && (
                                <span className="inline-block px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-700">
                                  B2B
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-400 font-normal">{client.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* Organization & Tier */}
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <p className="font-semibold text-slate-900 flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5 text-slate-400" />
                            {client.organization}
                          </p>
                          <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            client.clientType === 'Enterprise'
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : client.clientType === 'Corporate Team'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-slate-100 text-slate-600'
                          }`}>
                            {client.clientType}
                          </span>
                        </div>
                      </td>

                      {/* Enrolled Courses */}
                      <td className="px-6 py-4 max-w-xs">
                        <div className="flex flex-wrap gap-1">
                          {client.enrolledCourses.map((c, i) => (
                            <span 
                              key={i} 
                              className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] truncate max-w-[200px]"
                              title={c}
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Progress Bar */}
                      <td className="px-6 py-4 min-w-[140px]">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className={`font-bold ${
                              isHigh ? 'text-emerald-600' : isLow ? 'text-amber-600' : 'text-indigo-600'
                            }`}>
                              {client.progress}%
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {isHigh ? 'Completed' : isLow ? 'At Risk' : 'In Progress'}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all duration-500 ${
                                isHigh 
                                  ? 'bg-emerald-500' 
                                  : isLow 
                                    ? 'bg-amber-500' 
                                    : 'bg-indigo-600'
                              }`}
                              style={{ width: `${client.progress}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Last Activity */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{client.lastActive}</span>
                        </div>
                      </td>

                      {/* Direct Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to="/staff/messages"
                            className="p-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors"
                            title="Message Client"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </Link>
                          {client.email && (
                            <a
                              href={`mailto:${client.email}`}
                              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                              title="Direct Email"
                            >
                              <Mail className="w-4 h-4" />
                            </a>
                          )}
                          <Link
                            to="/staff/students"
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] transition-colors"
                          >
                            Dossier
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Client Table 10-Row Pagination Footer */}
        <div className="px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-500">
            Showing <span className="font-bold text-slate-800">{filteredClients.length > 0 ? (clientPage - 1) * CLIENTS_PER_PAGE + 1 : 0}</span> to <span className="font-bold text-slate-800">{Math.min(clientPage * CLIENTS_PER_PAGE, filteredClients.length)}</span> of <span className="font-bold text-slate-800">{filteredClients.length}</span> clients (10 rows max per page)
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setClientPage(p => Math.max(p - 1, 1))}
              disabled={clientPage <= 1}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <span className="px-2 font-bold text-slate-700 text-xs">
              Page {clientPage} of {totalClientPages}
            </span>
            <button
              onClick={() => setClientPage(p => Math.min(p + 1, totalClientPages))}
              disabled={clientPage >= totalClientPages}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 📚 FEATURE 3: COURSE PORTFOLIO & MONETIZATION LEDGER           */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Table Header */}
        <div className="p-6 sm:p-8 border-b border-slate-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Published Catalog</span>
              </div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">
                Course Portfolio & Monetization Ledger
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect enrollment velocity, student satisfaction stars, and curriculum modules.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to="/staff/course-create"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs flex items-center gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                <span>New Course</span>
              </Link>
              <Link
                to="/staff/my-courses"
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
              >
                View All
              </Link>
            </div>
          </div>

          {/* Search & Category Filter */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => setCourseCategoryFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  courseCategoryFilter === 'all'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Categories ({courses.length})
              </button>
              {categoriesList.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCourseCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    courseCategoryFilter.toLowerCase() === cat.toLowerCase()
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-64 relative">
              <input
                type="text"
                placeholder="Search courses..."
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none transition-all"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>
        </div>

        {/* Courses Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-4">Course Title & Curriculum</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Client Enrollments</th>
                <th className="px-6 py-4">Pricing & Revenue</th>
                <th className="px-6 py-4">Rating</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    <BookOpen className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-600">No courses match your criteria</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Try resetting the search query or category filter.</p>
                  </td>
                </tr>
              ) : (
                paginatedCourses.map((course) => {
                  const courseGross = (course.students_count || 0) * (course.discount_price || course.price || 0);

                  return (
                    <tr key={course.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={course.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=300'}
                            alt={course.title}
                            className="w-14 h-9 rounded-xl object-cover shrink-0 shadow-2xs border border-slate-100"
                          />
                          <div>
                            <p className="font-bold text-slate-900 hover:text-indigo-600 transition-colors">
                              {course.title}
                            </p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                              <span>{course.sections?.length || 0} modules</span>
                              <span>•</span>
                              <span className="capitalize">{course.course_level || 'All levels'}</span>
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[11px]">
                          {course.category?.name || 'General Curriculum'}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <span className="font-black text-slate-900 text-sm">
                            {(course.students_count || 0).toLocaleString()}
                          </span>
                          <span className="text-[11px] text-slate-400 block">Active learners</span>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="space-y-0.5">
                          <div className="font-bold text-slate-900">
                            ${course.discount_price || course.price || 0}
                            {course.discount_price && course.price && (
                              <span className="text-[10px] text-slate-400 line-through ml-1.5">
                                ${course.price}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-bold text-emerald-600 block">
                            ${courseGross.toLocaleString()} gross
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1 font-bold text-amber-500">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>{course.rating ? Number(course.rating).toFixed(1) : '5.0'}</span>
                          <span className="text-slate-400 font-normal text-[10px]">
                            ({course.reviews_count || 0})
                          </span>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          course.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : course.status === 'draft'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-600'
                        }`}>
                          {course.status || 'published'}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/staff/course-edit/${course.id}`}
                            className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 font-bold hover:bg-indigo-100 transition-colors"
                          >
                            Edit
                          </Link>
                          <Link
                            to={`/courses/${course.id}`}
                            className="p-1.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                            title="View Public Course"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Course Table 10-Row Pagination Footer */}
        <div className="px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-500">
            Showing <span className="font-bold text-slate-800">{filteredCourses.length > 0 ? (coursePage - 1) * COURSES_PER_PAGE + 1 : 0}</span> to <span className="font-bold text-slate-800">{Math.min(coursePage * COURSES_PER_PAGE, filteredCourses.length)}</span> of <span className="font-bold text-slate-800">{filteredCourses.length}</span> courses (10 rows max per page)
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCoursePage(p => Math.max(p - 1, 1))}
              disabled={coursePage <= 1}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <span className="px-2 font-bold text-slate-700 text-xs">
              Page {coursePage} of {totalCoursePages}
            </span>
            <button
              onClick={() => setCoursePage(p => Math.min(p + 1, totalCoursePages))}
              disabled={coursePage >= totalCoursePages}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 🚀 QUICK ACTIONS & UPCOMING LIVE WEBINARS STUDIO GRID */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Quick Operations Strip */}
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            to="/staff/lessons"
            className="p-5 rounded-3xl bg-white border border-slate-200 hover:border-indigo-400 hover:shadow-md transition-all space-y-3 group"
          >
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-sm">Curriculum & Modules</h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Add video lectures, downloadable assets, and organize course sections.
              </p>
            </div>
            <div className="text-xs font-bold text-indigo-600 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
              <span>Manage Lessons</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>

          <Link
            to="/staff/assignments"
            className="p-5 rounded-3xl bg-white border border-slate-200 hover:border-purple-400 hover:shadow-md transition-all space-y-3 group"
          >
            <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-sm">Gradebook Submissions</h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Review code repos, capstone submissions, enter marks, and send critique.
              </p>
            </div>
            <div className="text-xs font-bold text-purple-600 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
              <span>Grade Homework</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>

          <Link
            to="/staff/reports"
            className="p-5 rounded-3xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all space-y-3 group"
          >
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-sm">Financial Telemetry</h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Examine detailed payout settlements, refund audit logs, and export CSVs.
              </p>
            </div>
            <div className="text-xs font-bold text-emerald-600 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
              <span>Export Statements</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>
        </div>

        {/* Live Classes Widget */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
                <Video className="w-4 h-4" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">Upcoming Live Webinars</h4>
            </div>
            <Link
              to="/staff/live-classes"
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
            >
              Schedule
            </Link>
          </div>

          <div className="space-y-3">
            {liveClasses.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-center space-y-2">
                <p className="text-xs font-semibold text-slate-700">No webinars scheduled today</p>
                <p className="text-[11px] text-slate-400">Host interactive Zoom/Meet coaching sessions for your enrolled students.</p>
                <Link
                  to="/staff/live-classes"
                  className="inline-block px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold text-xs"
                >
                  Create Live Class
                </Link>
              </div>
            ) : (
              liveClasses.slice(0, 3).map((item) => (
                <div 
                  key={item.id} 
                  className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100/80 transition-colors border border-slate-100 flex items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{item.title}</p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      <span>{item.scheduled_start ? new Date(item.scheduled_start).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Scheduled'}</span>
                    </p>
                  </div>
                  <a
                    href={item.meeting_url || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] shrink-0"
                  >
                    Start Call
                  </a>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
};
