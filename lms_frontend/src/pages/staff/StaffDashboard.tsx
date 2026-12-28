import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { 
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
  RefreshCw,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  CheckCircle2,
  AlertCircle,
  Eye,
  SlidersHorizontal,
  UserCheck
} from 'lucide-react';
import { api } from '../../services/api';
import { StaffDashboardResponse } from '../../types';
import { useAuth } from '../../context/AuthContext';

type ChartMetric = 'enrollments' | 'completion';
type ChartPeriod = '6m' | '12m';

export const StaffDashboard: React.FC = () => {
  const { user, role } = useAuth();
  const isAdmin = role === 'admin' || Boolean(user?.is_superuser);
  
  // Single Unified API State: /api/v1/staff/dashboard/
  const [dashboardData, setDashboardData] = useState<StaffDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Chart Controls
  const [selectedMetric, setSelectedMetric] = useState<ChartMetric>('enrollments');
  const [selectedPeriod, setSelectedPeriod] = useState<ChartPeriod>('12m');
  const [activeHoverIndex, setActiveHoverIndex] = useState<number | null>(null);

  // Client Controls & 10-Row Pagination
  const [clientSearch, setClientSearch] = useState('');
  const [clientFilter, setClientFilter] = useState<'all' | 'enterprise' | 'individual' | 'high_progress' | 'attention'>('all');
  const [clientPage, setClientPage] = useState(1);
  const [clientSortField, setClientSortField] = useState<'name' | 'progress' | 'lastActive'>('progress');
  const [clientSortDir, setClientSortDir] = useState<'asc' | 'desc'>('desc');
  const CLIENTS_PER_PAGE = 10;

  // Course Controls & 10-Row Pagination
  const [courseSearch, setCourseSearch] = useState('');
  const [courseCategoryFilter, setCourseCategoryFilter] = useState<string>('all');
  const [coursePage, setCoursePage] = useState(1);
  const [courseSortField, setCourseSortField] = useState<'title' | 'students' | 'rating'>('students');
  const [courseSortDir, setCourseSortDir] = useState<'asc' | 'desc'>('desc');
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
    setLoadError(null);

    try {
      const data = await api.getStaffDashboard(period);
      if (data) {
        setDashboardData(data);
      } else {
        setLoadError('Could not load dashboard metrics. Please try again.');
      }
    } catch (err) {
      console.error('Failed to load staff dashboard via single endpoint', err);
      setLoadError('Could not load dashboard metrics. Please try again.');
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

  // Dynamic client filter counts computed from API data
  const clientFilterCounts = useMemo(() => {
    return {
      all: clients.length,
      enterprise: clients.filter(c => c.clientType === 'Enterprise' || c.clientType === 'Corporate Team').length,
      individual: clients.filter(c => c.clientType === 'Individual').length,
      high_progress: (clients || []).filter(c => c && c.progress >= 70).length,
      attention: (clients || []).filter(c => c && c.progress < 30).length,
    };
  }, [clients]);

  // Filtered Clients list (derived from API response)
  const filteredClients = useMemo(() => {
    return (clients || []).filter(client => {
      if (!client) return false;
      const query = (clientSearch || '').toLowerCase();
      const matchesSearch = 
        (client.name || '').toLowerCase().includes(query) ||
        (client.email || '').toLowerCase().includes(query) ||
        (client.organization || '').toLowerCase().includes(query) ||
        (client.enrolledCourses || []).some(c => (c || '').toLowerCase().includes(query));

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

  // Sorting Handlers
  const handleClientSort = (field: 'name' | 'progress' | 'lastActive') => {
    if (clientSortField === field) {
      setClientSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setClientSortField(field);
      setClientSortDir(field === 'name' ? 'asc' : 'desc');
    }
  };

  const handleCourseSort = (field: 'title' | 'students' | 'rating') => {
    if (courseSortField === field) {
      setCourseSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setCourseSortField(field);
      setCourseSortDir(field === 'title' ? 'asc' : 'desc');
    }
  };

  // Sorted and Paginated Clients (10 Rows Max)
  const sortedClients = useMemo(() => {
    const list = [...filteredClients];
    list.sort((a, b) => {
      let comparison = 0;
      if (clientSortField === 'name') {
        comparison = a.name.localeCompare(b.name);
      } else if (clientSortField === 'progress') {
        comparison = a.progress - b.progress;
      } else if (clientSortField === 'lastActive') {
        comparison = a.lastActive.localeCompare(b.lastActive);
      }
      return clientSortDir === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filteredClients, clientSortField, clientSortDir]);

  const paginatedClients = useMemo(() => {
    const start = (clientPage - 1) * CLIENTS_PER_PAGE;
    return sortedClients.slice(start, start + CLIENTS_PER_PAGE);
  }, [sortedClients, clientPage]);

  const totalClientPages = useMemo(() => {
    return Math.max(1, Math.ceil(sortedClients.length / CLIENTS_PER_PAGE));
  }, [sortedClients]);

  // Sorted and Paginated Courses (10 Rows Max)
  const sortedCourses = useMemo(() => {
    const list = [...filteredCourses];
    list.sort((a, b) => {
      let comparison = 0;
      if (courseSortField === 'title') {
        comparison = a.title.localeCompare(b.title);
      } else if (courseSortField === 'students') {
        comparison = (a.students_count || 0) - (b.students_count || 0);
      } else if (courseSortField === 'rating') {
        comparison = Number(a.rating || 0) - Number(b.rating || 0);
      }
      return courseSortDir === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filteredCourses, courseSortField, courseSortDir]);

  const paginatedCourses = useMemo(() => {
    const start = (coursePage - 1) * COURSES_PER_PAGE;
    return sortedCourses.slice(start, start + COURSES_PER_PAGE);
  }, [sortedCourses, coursePage]);

  const totalCoursePages = useMemo(() => {
    return Math.max(1, Math.ceil(sortedCourses.length / COURSES_PER_PAGE));
  }, [sortedCourses]);

  // Chart Metric Calculations from Single API Endpoint
  const chartMetrics = useMemo(() => {
    if (monthlyData.length === 0) {
      return { maxVal: 10, minVal: 0, avgVal: 0, sumVal: 0, peakMonth: '—', values: [] };
    }

    const values = monthlyData.map(d => {
      if (selectedMetric === 'enrollments') return d.enrollments;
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
    <div className="space-y-8 pb-12 lms-fade-in">
      
      {/* Top Banner & Instructor Greeting */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 p-6 sm:p-8 text-white shadow-xl border border-teal-900/40">
        <div className="absolute -right-24 -top-24 w-96 h-96 bg-teal-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-600/20 border border-teal-400/30 text-teal-200 text-xs font-semibold backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-teal-300 animate-pulse" />
              <span>Unified Single Endpoint • /api/v1/staff/dashboard/</span>
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {greeting}, {user?.first_name || user?.username || 'Instructor'}!
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 font-normal leading-relaxed">
              Consolidated staff dashboard powered by a single aggregated API endpoint providing live course metrics, 
              monthly enrollment charts, and the client learner directory.
            </p>

            {/* Micro Status Bar */}
            <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-slate-300">
              <div className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-teal-400" />
                <span>{clientStats.enterpriseCount} Enterprise Clients</span>
              </div>
              <span className="text-slate-600">•</span>
              <div className="flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-teal-400" />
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
            {isAdmin && (
              <Link
                to="/admin/course-create"
                className="px-5 py-3 rounded-2xl bg-teal-700 hover:bg-teal-600 active:scale-95 text-white text-xs font-bold shadow-lg shadow-teal-900/30 flex items-center gap-2 transition-all cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create Course</span>
              </Link>
            )}

            <Link
              to="/staff/live-classes"
              className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 active:scale-95 text-white text-xs font-bold border border-white/15 backdrop-blur-md flex items-center gap-2 transition-all cursor-pointer"
            >
              <Video className="w-4 h-4 text-teal-400" />
              <span>Live Class</span>
            </Link>

            <button
              onClick={() => fetchDashboardData(selectedPeriod, true)}
              className="p-3 rounded-2xl bg-white/10 hover:bg-white/15 active:scale-95 text-white border border-white/15 backdrop-blur-md transition-all cursor-pointer"
              title="Refresh Single API Endpoint"
            >
              <RefreshCw className={`w-4 h-4 ${(loading || refreshing) ? 'animate-spin text-teal-400' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchDashboardData(selectedPeriod, true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Active Clients & Learners Card */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Client Learners</span>
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-800 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {(kpis?.totalStudents || courses.reduce((a, c) => a + (c.students_count || 0), 0)).toLocaleString()}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="inline-flex items-center text-[11px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md">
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
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {courses.length}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="text-[11px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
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
              {kpis?.avgRating || '0.0'} <span className="text-sm font-semibold text-slate-400">/ 5.0</span>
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
              <div className="p-2 rounded-xl bg-teal-50 text-teal-700">
                <BarChart3 className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-black text-slate-900 tracking-tight">
                Monthly Course Performance & Enrollment Trajectory
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Data delivered via single endpoint: <code className="bg-slate-100 px-1.5 py-0.5 rounded text-teal-800 font-mono text-[11px]">/api/v1/staff/dashboard/?period={selectedPeriod}</code>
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
                    ? 'bg-white text-teal-800 shadow-xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Enrollments
              </button>
              <button
                onClick={() => setSelectedMetric('completion')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  selectedMetric === 'completion'
                    ? 'bg-white text-teal-800 shadow-xs font-bold'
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
                    ? 'bg-teal-700 text-white shadow-xs font-bold'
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
                    ? 'bg-teal-700 text-white shadow-xs font-bold'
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
                    {selectedMetric === 'enrollments' ? 'Course Enrollments:' : 'Avg Progress:'}
                  </span>
                  <span className="font-black text-teal-400 text-sm">
                    {selectedMetric === 'enrollments' 
                      ? `${monthlyData[activeHoverIndex].enrollments.toLocaleString()} students`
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
                  <stop offset="0%" stopColor="#0d9488" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#0d9488" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {generateSvgCurve.areaPath && (
                <path d={generateSvgCurve.areaPath} fill="url(#areaGradientSingleEndpoint)" />
              )}
              {generateSvgCurve.path && (
                <path 
                  d={generateSvgCurve.path} 
                  fill="none" 
                  stroke="#0f766e" 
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
                      isHovered ? 'text-teal-700 scale-110 font-black' : 'text-slate-400 group-hover:text-slate-600'
                    }`}>
                      {currentVal}
                      {selectedMetric === 'completion' ? '%' : ''}
                    </span>

                    <div className="w-full max-w-[44px] bg-slate-100 rounded-t-xl overflow-hidden h-full flex items-end transition-all">
                      <div
                        style={{ height: `${barHeightPct}%` }}
                        className={`w-full rounded-t-xl transition-all duration-300 ${
                          isHovered
                            ? 'bg-gradient-to-t from-teal-700 to-teal-500 shadow-md shadow-teal-200'
                            : 'bg-gradient-to-t from-teal-600/80 to-teal-400/90 group-hover:from-teal-700 group-hover:to-teal-600'
                        }`}
                      />
                    </div>

                    <div className="mt-2 text-center">
                      <span className={`text-xs font-semibold block transition-colors ${
                        isHovered ? 'text-teal-700 font-bold' : 'text-slate-500'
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
            <span className="text-[10px] text-teal-700 font-semibold">Highest course volume</span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-medium text-slate-400 block">Monthly Average</span>
            <span className="text-sm font-bold text-slate-800 mt-0.5 block">
              {`${(monthlySummary?.avg_monthly_enrollments ?? chartMetrics.avgVal).toLocaleString()} enrollments`}
            </span>
            <span className="text-[10px] text-teal-700 font-semibold">Calculated in API</span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
            <span className="text-[11px] font-medium text-slate-400 block">Total Volume</span>
            <span className="text-sm font-bold text-slate-800 mt-0.5 block">
              {`${(monthlySummary?.total_enrollments ?? chartMetrics.sumVal).toLocaleString()} enrollments`}
            </span>
            <span className="text-[10px] text-teal-700 font-semibold">Over {selectedPeriod === '6m' ? '6' : '12'} months</span>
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
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-sm transition-all overflow-hidden">
        {/* Section Header */}
        <div className="p-6 sm:p-8 border-b border-slate-100 bg-gradient-to-b from-white to-slate-50/40">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-900 text-xs font-bold mb-2 ring-1 ring-inset ring-teal-700/20">
                <Building2 className="w-3.5 h-3.5 text-teal-700" />
                <span>Client & Enterprise Accounts</span>
                <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-pulse ml-0.5" />
              </div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">
                Client Accounts & Corporate Learner Roster
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage B2B corporate partnerships, team cohorts, and individual student dossiers from the single API.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Quick Telemetry Chips */}
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/90 text-[11px] font-semibold text-slate-600 border border-slate-200/60">
                <span className="text-slate-900 font-bold">{clientStats.total}</span> Clients
                <span className="text-slate-300">•</span>
                <span className="text-teal-800 font-bold">{clientStats.enterpriseCount}</span> Enterprise
                <span className="text-slate-300">•</span>
                <span className="text-teal-800 font-bold">{clientStats.avgProgress}%</span> Avg Progress
              </div>

              <Link
                to="/staff/students"
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
              >
                <span>Full Roster</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Client Filter & Search Toolbar */}
          <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-4 border-t border-slate-100">
            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setClientFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  clientFilter === 'all'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>All Clients</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${clientFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {clientStats.total}
                </span>
              </button>
              <button
                onClick={() => setClientFilter('enterprise')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  clientFilter === 'enterprise'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Enterprise & Teams</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${clientFilter === 'enterprise' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {clientStats.enterpriseCount}
                </span>
              </button>
              <button
                onClick={() => setClientFilter('individual')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  clientFilter === 'individual'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>Individual Clients</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${clientFilter === 'individual' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {clientFilterCounts.individual}
                </span>
              </button>
              <button
                onClick={() => setClientFilter('high_progress')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  clientFilter === 'high_progress'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200/70 hover:bg-emerald-100/70'
                }`}
              >
                <CheckCircle2 className={`w-3.5 h-3.5 ${clientFilter === 'high_progress' ? 'text-white' : 'text-emerald-600'}`} />
                <span>High Progress</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${clientFilter === 'high_progress' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
                  {clientFilterCounts.high_progress}
                </span>
              </button>
              <button
                onClick={() => setClientFilter('attention')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  clientFilter === 'attention'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-amber-50 text-amber-800 border border-amber-200/70 hover:bg-amber-100/70'
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                <span>Needs Follow-up</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${clientFilter === 'attention' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'}`}>
                  {clientFilterCounts.attention}
                </span>
              </button>
            </div>

            {/* Client Search Bar with Instant Clear */}
            <div className="w-full lg:w-80 relative">
              <input
                type="text"
                placeholder="Search clients, organization, courses..."
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none transition-all font-medium placeholder:text-slate-400"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              {clientSearch && (
                <button
                  onClick={() => setClientSearch('')}
                  className="absolute right-2.5 top-2.5 p-0.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Client Mobile Card Layout */}
        <div className="lg:hidden divide-y divide-slate-100">
          {filteredClients.length === 0 ? (
            <div className="px-6 py-16 text-center text-slate-400">
              <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center mx-auto mb-3 text-slate-400 shadow-2xs">
                <Building2 className="w-6 h-6" />
              </div>
              <p className="font-bold text-slate-700 text-sm">No client accounts found</p>
              <p className="text-xs text-slate-400 mt-1">No matching learners found with current filter or search criteria.</p>
              <button
                onClick={() => { setClientSearch(''); setClientFilter('all'); }}
                className="mt-3 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            paginatedClients.map((client) => {
              const isHigh = client.progress >= 70;
              const isLow = client.progress < 30;
              return (
                <div key={client.id} className="p-4 space-y-3 hover:bg-teal-50/25 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative shrink-0">
                        {client.avatar ? (
                          <img
                            src={client.avatar}
                            alt={client.name}
                            className="w-10 h-10 rounded-full object-cover ring-2 ring-teal-100 shadow-2xs"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-teal-700 to-teal-900 text-white font-black flex items-center justify-center text-xs shadow-2xs">
                            {client.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                          </div>
                        )}
                        {isHigh && (
                          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" title="Active Learner" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 text-sm flex items-center gap-1.5 truncate">
                          <span className="truncate">{client.name}</span>
                          {client.clientType === 'Enterprise' && (
                            <span className="inline-block shrink-0 px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-teal-100 text-teal-900 ring-1 ring-inset ring-teal-700/20">
                              B2B
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-400 font-mono truncate">{client.email}</p>
                      </div>
                    </div>

                    <span className={`inline-block shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      client.clientType === 'Enterprise'
                        ? 'bg-teal-50 text-teal-900 ring-1 ring-inset ring-teal-700/20'
                        : client.clientType === 'Corporate Team'
                          ? 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-600/20'
                          : 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200'
                    }`}>
                      {client.clientType}
                    </span>
                  </div>

                  <p className="font-semibold text-slate-700 text-xs flex items-center gap-1.5 truncate">
                    <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{client.organization}</span>
                  </p>

                  {client.enrolledCourses.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {client.enrolledCourses.slice(0, 2).map((c, i) => (
                        <span key={i} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] truncate max-w-[200px] border border-slate-200/50">
                          {c}
                        </span>
                      ))}
                      {client.enrolledCourses.length > 2 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-800 font-bold text-[10px] border border-teal-200/60">
                          +{client.enrolledCourses.length - 2} more
                        </span>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-black text-slate-900 text-xs">{client.progress}%</span>
                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold ${
                        isHigh
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20'
                          : isLow
                            ? 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20'
                            : 'bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-600/20'
                      }`}>
                        {isHigh ? (
                          <>
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            <span>Excelling</span>
                          </>
                        ) : isLow ? (
                          <>
                            <AlertCircle className="w-2.5 h-2.5" />
                            <span>Needs Nudge</span>
                          </>
                        ) : (
                          <>
                            <Activity className="w-2.5 h-2.5" />
                            <span>On Track</span>
                          </>
                        )}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden ring-1 ring-inset ring-slate-200/40">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isHigh
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                            : isLow
                              ? 'bg-gradient-to-r from-amber-500 to-amber-400'
                              : 'bg-gradient-to-r from-teal-700 to-teal-500'
                        }`}
                        style={{ width: `${Math.max(client.progress, 4)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                    <div className="inline-flex items-center gap-1.5 text-slate-500 text-[11px] font-medium">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{client.lastActive}</span>
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        to="/staff/messages"
                        className="p-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 transition-all"
                        title="Direct Message Client"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </Link>
                      {client.email && (
                        <a
                          href={`mailto:${client.email}`}
                          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all"
                          title="Send Email"
                        >
                          <Mail className="w-4 h-4" />
                        </a>
                      )}
                      <Link
                        to="/staff/students"
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] transition-all"
                      >
                        Dossier
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Client Table View */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/90 text-slate-600 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80 select-none">
              <tr>
                <th className="px-6 py-3.5">
                  <button 
                    onClick={() => handleClientSort('name')}
                    className="flex items-center gap-1.5 hover:text-slate-900 transition-colors cursor-pointer group"
                    title="Sort by Learner Name"
                  >
                    <span>Client / Learner</span>
                    {clientSortField === 'name' ? (
                      clientSortDir === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-teal-700" /> : <ArrowDown className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-60 group-hover:opacity-100" />
                    )}
                  </button>
                </th>
                <th className="px-6 py-3.5">Organization & Tier</th>
                <th className="px-6 py-3.5">Enrolled Curriculum</th>
                <th className="px-6 py-3.5">
                  <button 
                    onClick={() => handleClientSort('progress')}
                    className="flex items-center gap-1.5 hover:text-slate-900 transition-colors cursor-pointer group"
                    title="Sort by Progress"
                  >
                    <span>Completion Velocity</span>
                    {clientSortField === 'progress' ? (
                      clientSortDir === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-teal-700" /> : <ArrowDown className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-60 group-hover:opacity-100" />
                    )}
                  </button>
                </th>
                <th className="px-6 py-3.5">
                  <button 
                    onClick={() => handleClientSort('lastActive')}
                    className="flex items-center gap-1.5 hover:text-slate-900 transition-colors cursor-pointer group"
                    title="Sort by Last Activity"
                  >
                    <span>Last Activity</span>
                    {clientSortField === 'lastActive' ? (
                      clientSortDir === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-teal-700" /> : <ArrowDown className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-60 group-hover:opacity-100" />
                    )}
                  </button>
                </th>
                <th className="px-6 py-3.5 text-right">Quick Operations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-slate-400">
                    <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center mx-auto mb-3 text-slate-400 shadow-2xs">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <p className="font-bold text-slate-700 text-sm">No client accounts found</p>
                    <p className="text-xs text-slate-400 mt-1">No matching learners found with current filter or search criteria.</p>
                    <button
                      onClick={() => { setClientSearch(''); setClientFilter('all'); }}
                      className="mt-3 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </td>
                </tr>
              ) : (
                paginatedClients.map((client) => {
                  const isHigh = client.progress >= 70;
                  const isLow = client.progress < 30;

                  return (
                    <tr key={client.id} className="hover:bg-teal-50/25 transition-colors group">
                      {/* Client Info */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="relative shrink-0">
                            {client.avatar ? (
                              <img
                                src={client.avatar}
                                alt={client.name}
                                className="w-10 h-10 rounded-full object-cover ring-2 ring-teal-100 shadow-2xs"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-teal-700 to-teal-900 text-white font-black flex items-center justify-center text-xs shadow-2xs">
                                {client.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                              </div>
                            )}
                            {isHigh && (
                              <span 
                                className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" 
                                title="Active Learner"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 group-hover:text-teal-800 transition-colors flex items-center gap-1.5 truncate">
                              <span>{client.name}</span>
                              {client.clientType === 'Enterprise' && (
                                <span className="inline-block px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider bg-teal-100 text-teal-900 ring-1 ring-inset ring-teal-700/20">
                                  B2B
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-400 font-mono truncate">{client.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* Organization & Tier */}
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <p className="font-semibold text-slate-900 flex items-center gap-1.5 truncate">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{client.organization}</span>
                          </p>
                          <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            client.clientType === 'Enterprise'
                              ? 'bg-teal-50 text-teal-900 ring-1 ring-inset ring-teal-700/20'
                              : client.clientType === 'Corporate Team'
                                ? 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-600/20'
                                : 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200'
                          }`}>
                            {client.clientType}
                          </span>
                        </div>
                      </td>

                      {/* Enrolled Courses */}
                      <td className="px-6 py-4 max-w-xs">
                        <div className="flex flex-wrap items-center gap-1">
                          {client.enrolledCourses.slice(0, 2).map((c, i) => (
                            <span 
                              key={i} 
                              className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] truncate max-w-[180px] border border-slate-200/50"
                              title={c}
                            >
                              {c}
                            </span>
                          ))}
                          {client.enrolledCourses.length > 2 && (
                            <span 
                              className="px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-800 font-bold text-[10px] border border-teal-200/60"
                              title={client.enrolledCourses.slice(2).join(', ')}
                            >
                              +{client.enrolledCourses.length - 2} more
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Progress Bar & Velocity */}
                      <td className="px-6 py-4 min-w-[170px]">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-black text-slate-900 text-xs">
                              {client.progress}%
                            </span>
                            <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              isHigh 
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20' 
                                : isLow 
                                  ? 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20' 
                                  : 'bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-600/20'
                            }`}>
                              {isHigh ? (
                                <>
                                  <CheckCircle2 className="w-2.5 h-2.5" />
                                  <span>Excelling</span>
                                </>
                              ) : isLow ? (
                                <>
                                  <AlertCircle className="w-2.5 h-2.5" />
                                  <span>Needs Nudge</span>
                                </>
                              ) : (
                                <>
                                  <Activity className="w-2.5 h-2.5" />
                                  <span>On Track</span>
                                </>
                              )}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden ring-1 ring-inset ring-slate-200/40">
                            <div 
                              className={`h-full rounded-full transition-all duration-500 ${
                                isHigh 
                                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400' 
                                  : isLow 
                                    ? 'bg-gradient-to-r from-amber-500 to-amber-400' 
                                    : 'bg-gradient-to-r from-teal-700 to-teal-500'
                              }`}
                              style={{ width: `${Math.max(client.progress, 4)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Last Activity */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-100 text-slate-600 text-[11px] font-medium">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{client.lastActive}</span>
                        </div>
                      </td>

                      {/* Direct Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to="/staff/messages"
                            className="p-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 transition-all hover:scale-105 shadow-2xs"
                            title="Direct Message Client"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </Link>
                          {client.email && (
                            <a
                              href={`mailto:${client.email}`}
                              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all hover:scale-105"
                              title="Send Email"
                            >
                              <Mail className="w-4 h-4" />
                            </a>
                          )}
                          <Link
                            to="/staff/students"
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] transition-all hover:scale-102 shadow-2xs"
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
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-500 flex items-center gap-2">
            <span>
              Showing <span className="font-bold text-slate-900">{filteredClients.length > 0 ? (clientPage - 1) * CLIENTS_PER_PAGE + 1 : 0}</span> to <span className="font-bold text-slate-900">{Math.min(clientPage * CLIENTS_PER_PAGE, filteredClients.length)}</span> of <span className="font-bold text-slate-900">{filteredClients.length}</span> clients
            </span>
            <span className="inline-block px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700 font-bold text-[10px]">
              {CLIENTS_PER_PAGE} max / page
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setClientPage(p => Math.max(p - 1, 1))}
              disabled={clientPage <= 1}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            {/* Page Number Pills */}
            <div className="flex items-center gap-1">
              {Array.from({ length: totalClientPages }, (_, idx) => idx + 1).map((num) => (
                <button
                  key={num}
                  onClick={() => setClientPage(num)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    clientPage === num
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>

            <button
              onClick={() => setClientPage(p => Math.min(p + 1, totalClientPages))}
              disabled={clientPage >= totalClientPages}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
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
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-sm transition-all overflow-hidden">
        {/* Table Header */}
        <div className="p-6 sm:p-8 border-b border-slate-100 bg-gradient-to-b from-white to-slate-50/40 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-900 text-xs font-bold mb-2 ring-1 ring-inset ring-teal-700/20">
                <BookOpen className="w-3.5 h-3.5 text-teal-700" />
                <span>Published Catalog & Programs</span>
                <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-pulse ml-0.5" />
              </div>
              <h3 className="text-xl font-black text-slate-900 tracking-tight">
                Course Portfolio & Enrollment Ledger
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect enrollment velocity, student satisfaction stars, and curriculum modules across published programs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Quick Telemetry Chips */}
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/90 text-[11px] font-semibold text-slate-600 border border-slate-200/60">
                <span className="text-slate-900 font-bold">{courses.length}</span> Courses
                <span className="text-slate-300">•</span>
                <span className="text-teal-800 font-bold">
                  {(courses.reduce((a, c) => a + (c.students_count || 0), 0)).toLocaleString()}
                </span> Active Learners
              </div>

              {isAdmin && (
                <Link
                  to="/admin/course-create"
                  className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 active:scale-95 text-white text-xs font-bold shadow-xs flex items-center gap-2 transition-all cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>New Course</span>
                </Link>
              )}
              <Link
                to="/staff/my-courses"
                className="text-xs font-bold text-teal-800 hover:text-teal-900 px-2 py-1"
              >
                View All
              </Link>
            </div>
          </div>

          {/* Search & Category Filter Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <button
                onClick={() => setCourseCategoryFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  courseCategoryFilter === 'all'
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>All Categories</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${courseCategoryFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {courses.length}
                </span>
              </button>
              {categoriesList.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCourseCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    courseCategoryFilter.toLowerCase() === cat.toLowerCase()
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="w-full lg:w-80 relative">
              <input
                type="text"
                placeholder="Search course title, category..."
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none transition-all font-medium placeholder:text-slate-400"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              {courseSearch && (
                <button
                  onClick={() => setCourseSearch('')}
                  className="absolute right-2.5 top-2.5 p-0.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Courses Mobile Card Layout */}
        <div className="lg:hidden divide-y divide-slate-100">
          {filteredCourses.length === 0 ? (
            <div className="px-6 py-16 text-center text-slate-400">
              <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center mx-auto mb-3 text-slate-400 shadow-2xs">
                <BookOpen className="w-6 h-6" />
              </div>
              <p className="font-bold text-slate-700 text-sm">No courses match your criteria</p>
              <p className="text-xs text-slate-400 mt-1">Try resetting the search query or category filter.</p>
              <button
                onClick={() => { setCourseSearch(''); setCourseCategoryFilter('all'); }}
                className="mt-3 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            paginatedCourses.map((course) => (
              <div key={course.id} className="p-4 space-y-3 hover:bg-teal-50/25 transition-colors">
                <div className="flex items-start gap-3">
                  {course.thumbnail ? (
                    <img
                      src={course.thumbnail}
                      alt={course.title}
                      className="w-16 h-11 rounded-xl object-cover shrink-0 shadow-2xs border border-slate-200/80"
                    />
                  ) : (
                    <div className="w-16 h-11 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200/80">
                      <BookOpen className="w-4 h-4 text-slate-400" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 text-sm line-clamp-2">{course.title}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold border border-slate-200/50">
                        {course.category?.name || 'General'}
                      </span>
                      <span className="text-slate-400">{course.sections?.length || 0} modules</span>
                      <span className="capitalize px-1.5 py-0.2 rounded text-[10px] font-bold bg-teal-50 text-teal-800">
                        {course.course_level || 'All levels'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                      <Users className="w-3.5 h-3.5 text-teal-700" />
                      {(course.students_count || 0).toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {Number(course.rating || 0).toFixed(1)}
                      <span className="text-slate-400 font-normal text-[10px]">({course.reviews_count || 0})</span>
                    </span>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    course.status === 'published'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20'
                      : course.status === 'draft'
                        ? 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20'
                        : 'bg-slate-100 text-slate-600'
                  }`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${course.status === 'published' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                    <span>{course.status || 'published'}</span>
                  </span>
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
                  <Link
                    to={isAdmin ? `/admin/course-edit/${course.id}` : `/staff/course-edit/${course.id}`}
                    className="px-3 py-1.5 rounded-xl bg-teal-50 text-teal-800 font-bold hover:bg-teal-100 text-xs transition-all"
                  >
                    {isAdmin ? 'Edit' : 'View'}
                  </Link>
                  <Link
                    to={`/courses/${course.id}`}
                    className="p-1.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all"
                    title="View Public Course Page"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Courses Table */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50/90 text-slate-600 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200/80 select-none">
              <tr>
                <th className="px-6 py-3.5">
                  <button 
                    onClick={() => handleCourseSort('title')}
                    className="flex items-center gap-1.5 hover:text-slate-900 transition-colors cursor-pointer group"
                    title="Sort by Course Title"
                  >
                    <span>Course Curriculum</span>
                    {courseSortField === 'title' ? (
                      courseSortDir === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-teal-700" /> : <ArrowDown className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-60 group-hover:opacity-100" />
                    )}
                  </button>
                </th>
                <th className="px-6 py-3.5">Category</th>
                <th className="px-6 py-3.5">
                  <button 
                    onClick={() => handleCourseSort('students')}
                    className="flex items-center gap-1.5 hover:text-slate-900 transition-colors cursor-pointer group"
                    title="Sort by Enrolled Students"
                  >
                    <span>Enrolled Learners</span>
                    {courseSortField === 'students' ? (
                      courseSortDir === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-teal-700" /> : <ArrowDown className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-60 group-hover:opacity-100" />
                    )}
                  </button>
                </th>
                <th className="px-6 py-3.5">
                  <button 
                    onClick={() => handleCourseSort('rating')}
                    className="flex items-center gap-1.5 hover:text-slate-900 transition-colors cursor-pointer group"
                    title="Sort by Rating"
                  >
                    <span>Rating</span>
                    {courseSortField === 'rating' ? (
                      courseSortDir === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-teal-700" /> : <ArrowDown className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-60 group-hover:opacity-100" />
                    )}
                  </button>
                </th>
                <th className="px-6 py-3.5">Publish Status</th>
                <th className="px-6 py-3.5 text-right">Quick Management</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-slate-400">
                    <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center mx-auto mb-3 text-slate-400 shadow-2xs">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <p className="font-bold text-slate-700 text-sm">No courses match your criteria</p>
                    <p className="text-xs text-slate-400 mt-1">Try resetting the search query or category filter.</p>
                    <button
                      onClick={() => { setCourseSearch(''); setCourseCategoryFilter('all'); }}
                      className="mt-3 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </td>
                </tr>
              ) : (
                paginatedCourses.map((course) => {
                  return (
                    <tr key={course.id} className="hover:bg-teal-50/25 transition-colors group">
                      {/* Course Curriculum & Media */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          {course.thumbnail ? (
                            <img
                              src={course.thumbnail}
                              alt={course.title}
                              className="w-16 h-10 rounded-xl object-cover shrink-0 shadow-2xs border border-slate-200/80 ring-1 ring-slate-100 group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <div className="w-16 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200/80">
                              <BookOpen className="w-4 h-4 text-slate-400" />
                            </div>
                          )}
                          <div className="min-w-0 max-w-sm">
                            <p className="font-bold text-slate-900 group-hover:text-teal-800 transition-colors truncate">
                              {course.title}
                            </p>
                            <p className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                              <span className="font-medium text-slate-500">{course.sections?.length || 0} modules</span>
                              <span>•</span>
                              <span className={`capitalize px-1.5 py-0.2 rounded text-[10px] font-bold ${
                                course.course_level === 'beginner' 
                                  ? 'bg-teal-50 text-teal-800' 
                                  : course.course_level === 'intermediate'
                                    ? 'bg-teal-50 text-teal-700'
                                    : 'bg-slate-100 text-slate-600'
                              }`}>
                                {course.course_level || 'All levels'}
                              </span>
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[11px] border border-slate-200/50">
                          {course.category?.name || 'General Curriculum'}
                        </span>
                      </td>

                      {/* Enrolled Learners */}
                      <td className="px-6 py-4">
                        <div className="space-y-0.5">
                          <span className="font-black text-slate-900 text-sm">
                            {(course.students_count || 0).toLocaleString()}
                          </span>
                          <span className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Users className="w-3 h-3 text-teal-700" />
                            <span>Active Learners</span>
                          </span>
                        </div>
                      </td>

                      {/* Rating */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1 font-bold text-amber-500">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span className="text-slate-900 font-black">{Number(course.rating || 0).toFixed(1)}</span>
                          <span className="text-slate-400 font-normal text-[10px]">
                            ({course.reviews_count || 0})
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          course.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20'
                            : course.status === 'draft'
                              ? 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20'
                              : 'bg-slate-100 text-slate-600'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${course.status === 'published' ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
                          <span>{course.status || 'published'}</span>
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={isAdmin ? `/admin/course-edit/${course.id}` : `/staff/course-edit/${course.id}`}
                            className="px-3 py-1.5 rounded-xl bg-teal-50 text-teal-800 font-bold hover:bg-teal-100 text-xs transition-all hover:scale-102 shadow-2xs"
                          >
                            {isAdmin ? 'Edit' : 'View'}
                          </Link>
                          <Link
                            to={`/courses/${course.id}`}
                            className="p-1.5 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all hover:scale-105"
                            title="View Public Course Page"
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
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-500 flex items-center gap-2">
            <span>
              Showing <span className="font-bold text-slate-900">{filteredCourses.length > 0 ? (coursePage - 1) * COURSES_PER_PAGE + 1 : 0}</span> to <span className="font-bold text-slate-900">{Math.min(coursePage * COURSES_PER_PAGE, filteredCourses.length)}</span> of <span className="font-bold text-slate-900">{filteredCourses.length}</span> courses
            </span>
            <span className="inline-block px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700 font-bold text-[10px]">
              {COURSES_PER_PAGE} max / page
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCoursePage(p => Math.max(p - 1, 1))}
              disabled={coursePage <= 1}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            {/* Page Number Pills */}
            <div className="flex items-center gap-1">
              {Array.from({ length: totalCoursePages }, (_, idx) => idx + 1).map((num) => (
                <button
                  key={num}
                  onClick={() => setCoursePage(num)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    coursePage === num
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>

            <button
              onClick={() => setCoursePage(p => Math.min(p + 1, totalCoursePages))}
              disabled={coursePage >= totalCoursePages}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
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
            className="p-5 rounded-3xl bg-white border border-slate-200 hover:border-teal-400 hover:shadow-md transition-all space-y-3 group"
          >
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-sm">Curriculum & Modules</h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                {isAdmin
                  ? 'Add video lectures, downloadable assets, and organize course sections.'
                  : 'Inspect course modules, watch lecture videos, and view downloadable assets.'}
              </p>
            </div>
            <div className="text-xs font-bold text-teal-700 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
              <span>{isAdmin ? 'Manage Lessons' : 'View Lessons'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>

          <Link
            to="/staff/assignments"
            className="p-5 rounded-3xl bg-white border border-slate-200 hover:border-teal-400 hover:shadow-md transition-all space-y-3 group"
          >
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-sm">Gradebook Submissions</h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Review code repos, capstone submissions, enter marks, and send critique.
              </p>
            </div>
            <div className="text-xs font-bold text-teal-700 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
              <span>Grade Homework</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>

          <Link
            to="/staff/reports"
            className="p-5 rounded-3xl bg-white border border-slate-200 hover:border-teal-400 hover:shadow-md transition-all space-y-3 group"
          >
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center group-hover:scale-105 transition-transform shadow-xs">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-slate-900 text-sm">Enrollment Telemetry</h4>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Examine detailed course enrollment activity, module counts, and export CSVs.
              </p>
            </div>
            <div className="text-xs font-bold text-teal-700 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
              <span>View Reports</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>
        </div>

        {/* Live Classes Widget */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-teal-50 text-teal-700">
                <Video className="w-4 h-4" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">Upcoming Live Webinars</h4>
            </div>
            <Link
              to="/staff/live-classes"
              className="text-xs font-bold text-teal-700 hover:text-teal-900"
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
                  className="inline-block px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs"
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
                    className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-[11px] shrink-0"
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
