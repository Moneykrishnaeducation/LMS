import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { 
  TrendingUp, 
  Award, 
  Clock, 
  CheckCircle2, 
  Flame, 
  Target, 
  BookOpen, 
  ArrowRight, 
  Play, 
  RefreshCw, 
  Sparkles, 
  Lock, 
  Search, 
  Calendar, 
  Layers, 
  BarChart3, 
  ChevronRight, 
  Zap, 
  GraduationCap, 
  X,
  Filter,
  Check,
  AlertCircle
} from 'lucide-react';
import { api } from '../../services/api';
import { StudentProgressData, StudentCourseProgressItem } from '../../types';

export const MyProgress: React.FC = () => {
  const [data, setData] = useState<StudentProgressData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);

  const fetchProgress = async () => {
    try {
      setLoadError(null);
      const res = await api.getStudentProgress({ throwOnError: true });
      setData(res);
    } catch (err: any) {
      setLoadError(
        err?.response?.data?.detail ||
          "We couldn't load your learning progress. Please check your connection and try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchProgress();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchProgress();
  };

  const stats = data?.stats || {
    total_enrolled: 0,
    in_progress: 0,
    completed: 0,
    average_progress: 0,
    completed_lessons_count: 0,
    study_hours: 0,
    streak_days: 0,
    weekly_study_hours: 0,
  };

  const weeklyActivity = data?.weekly_activity || [
    { day: 'Mon', hours: 0, height: '4%' },
    { day: 'Tue', hours: 0, height: '4%' },
    { day: 'Wed', hours: 0, height: '4%' },
    { day: 'Thu', hours: 0, height: '4%' },
    { day: 'Fri', hours: 0, height: '4%' },
    { day: 'Sat', hours: 0, height: '4%' },
    { day: 'Sun', hours: 0, height: '4%' },
  ];

  const allCourses = data?.course_progress || [];

  // Filtered courses based on status tabs & search query
  const filteredCourses = useMemo(() => {
    return allCourses.filter((course) => {
      const isCompleted = course.progress_percentage >= 100 || course.status === 'completed';
      
      if (statusFilter === 'in_progress' && isCompleted) return false;
      if (statusFilter === 'completed' && !isCompleted) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = (course.course_title || '').toLowerCase().includes(query);
        const matchesCategory = (course.category_name || '').toLowerCase().includes(query);
        return matchesTitle || matchesCategory;
      }

      return true;
    });
  }, [allCourses, statusFilter, searchQuery]);

  const inProgressCount = useMemo(() => {
    return allCourses.filter(c => c.progress_percentage < 100 && c.status !== 'completed').length;
  }, [allCourses]);

  const completedCount = useMemo(() => {
    return allCourses.filter(c => c.progress_percentage >= 100 || c.status === 'completed').length;
  }, [allCourses]);

  // Today's date string for highlight comparison
  const todayDateStr = useMemo(() => { const now = new Date(); const year = now.getFullYear(); const month = String(now.getMonth() + 1).padStart(2, '0'); const day = String(now.getDate()).padStart(2, '0'); return `${year}-${month}-${day}`; }, []);

  // Compute active days this week
  const activeDaysThisWeek = useMemo(() => {
    return weeklyActivity.filter(d => d.hours > 0 || (d.lessons_completed || 0) > 0).length;
  }, [weeklyActivity]);

  // Daily average hours
  const dailyAverageHours = useMemo(() => {
    return ((Number(stats.weekly_study_hours) || 0) / 7).toFixed(1);
  }, [stats.weekly_study_hours]);

  return (
    <div className="w-full max-w-[1440px] mx-auto space-y-5 sm:space-y-6 pb-10 font-sans min-w-0">
      
      {/* 1. Modern Enterprise Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-[28px] bg-gradient-to-br from-slate-950 via-teal-950 to-teal-900 text-white p-5 sm:p-7 lg:p-8 border border-slate-800 shadow-lg shadow-slate-900/10">
        {/* Ambient Glows */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-teal-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 sm:gap-6">
          <div className="space-y-3 max-w-2xl min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-600/20 border border-teal-400/30 text-teal-300 text-[11px] sm:text-xs font-semibold backdrop-blur-md">
              <Zap className="w-3.5 h-3.5 text-teal-400 fill-teal-400 shrink-0" />
              <span className="truncate">Your learning at a glance</span>
            </div>
            
            <h1 className="text-2xl sm:text-3xl lg:text-[2rem] font-bold tracking-tight text-white leading-tight">
              My learning progress
            </h1>
            
            <p className="text-sm text-slate-300 font-normal leading-relaxed max-w-xl">
              See your study activity, course completion, and weekly learning habits in one place.
            </p>
          </div>

          {/* Quick Actions & Sync status */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0 w-full lg:w-auto">
            <button
              onClick={handleRefresh}
              disabled={refreshing || loading}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-200 bg-white/10 hover:bg-white/15 border border-white/10 transition-all backdrop-blur shadow-sm disabled:opacity-50 cursor-pointer active:scale-95 whitespace-nowrap"
              title="Refresh your learning progress"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-teal-300 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Syncing...' : 'Refresh progress'}</span>
            </button>

            <Link
              to="/student/my-courses"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-teal-700 hover:bg-teal-600 transition-all shadow-lg shadow-teal-700/30 active:scale-95 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>View My Courses</span>
              <ArrowRight className="w-3.5 h-3.5 ml-0.5 shrink-0" />
            </Link>
          </div>
        </div>

        {/* Milestone Badges Ribbon */}
        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 pt-4 sm:pt-5 mt-4 sm:mt-5 border-t border-white/10 text-[11px] sm:text-xs text-slate-300">
          <div className="flex items-center gap-2 bg-white/5 px-3 py-2 rounded-xl border border-white/5 min-w-0">
            <div className="w-2 h-2 rounded-full bg-teal-400 animate-pulse shrink-0" />
            <span className="font-semibold text-white truncate">Learning overview</span>
          </div>
          <div className="flex items-center gap-2 bg-white/5 px-3 py-2 rounded-xl border border-white/5 min-w-0">
            <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
            <span className="truncate">{stats.streak_days > 0 ? `${stats.streak_days}-Day Streak` : '0-Day Streak'}</span>
          </div>
          <div className="flex items-center gap-2 bg-white/5 px-3 py-2 rounded-xl border border-white/5 min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{stats.completed_lessons_count} Lessons Completed</span>
          </div>
          <div className="flex items-center gap-2 bg-white/5 px-3 py-2 rounded-xl border border-white/5 min-w-0">
            <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{stats.completed} Courses Completed</span>
          </div>
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="min-w-0">
              <p className="font-semibold">Unable to load your progress</p>
              <p className="mt-0.5 text-xs text-rose-700">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing || loading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold shrink-0 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 2. Primary KPI Metrics Grid */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        
        {/* Metric 1: Streak */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md hover:border-slate-300 transition-all group relative overflow-hidden min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider truncate">Study Streak</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-50 to-orange-100/70 border border-amber-200/60 text-amber-600 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
              <Flame className="w-4 h-4 sm:w-5 sm:h-5 fill-amber-500" />
            </div>
          </div>
          
          {loading ? (
            <div className="h-9 w-24 bg-slate-100 rounded-lg animate-pulse mt-3" />
          ) : (
            <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {stats.streak_days}
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase">
                {stats.streak_days === 1 ? 'Day' : 'Days'}
              </span>
            </div>
          )}

          <div className="mt-2 flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold text-teal-700">
            {stats.streak_days > 0 ? (
              <>
                <Sparkles className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                <span className="truncate">Active consecutive learning</span>
              </>
            ) : (
              <span className="text-slate-400 font-normal">Study today to start your streak</span>
            )}
          </div>
        </div>

        {/* Metric 2: Total Study Time */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md hover:border-slate-300 transition-all group relative overflow-hidden min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider truncate">Total Study Time</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-teal-50 to-teal-100/70 border border-teal-200/60 text-teal-700 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
              <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          
          {loading ? (
            <div className="h-9 w-24 bg-slate-100 rounded-lg animate-pulse mt-3" />
          ) : (
            <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {stats.study_hours}
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase">Hours</span>
            </div>
          )}

          <div className="mt-2 text-[10px] sm:text-[11px] text-slate-500 font-medium">
            Across <strong className="text-slate-800 font-bold">{stats.completed_lessons_count}</strong> completed lessons
          </div>
        </div>

        {/* Metric 3: Average Completion */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md hover:border-slate-300 transition-all group relative overflow-hidden min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider truncate">Avg Completion</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-teal-50 to-teal-100/70 border border-teal-200/60 text-teal-700 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
              <Target className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          
          {loading ? (
            <div className="h-9 w-24 bg-slate-100 rounded-lg animate-pulse mt-3" />
          ) : (
            <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {stats.average_progress}%
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase">Overall</span>
            </div>
          )}

          <div className="mt-2 text-[10px] sm:text-[11px] text-slate-500 font-medium">
            Across <strong className="text-slate-800 font-bold">{stats.total_enrolled}</strong> enrolled curriculums
          </div>
        </div>

        {/* Metric 4: Completed Programs */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md hover:border-slate-300 transition-all group relative overflow-hidden min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider truncate">Completed Courses</span>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-teal-50 to-teal-100/70 border border-teal-200/60 text-teal-600 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform shrink-0">
              <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          
          {loading ? (
            <div className="h-9 w-24 bg-slate-100 rounded-lg animate-pulse mt-3" />
          ) : (
            <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {stats.completed}
              </span>
              <span className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase">
                {stats.completed === 1 ? 'Course' : 'Courses'}
              </span>
            </div>
          )}

          <div className="mt-2 text-[10px] sm:text-[11px] text-slate-500 font-medium">
            <strong className="text-slate-800 font-bold">{stats.in_progress}</strong> courses actively in progress
          </div>
        </div>
      </div>

      {/* 3. Professional Your weekly study activity Analytics Component */}
      <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/90 shadow-sm space-y-4 sm:space-y-5">
        
        {/* Telemetry Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-teal-700 shrink-0" />
              <h3 className="text-base sm:text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Your weekly study activity
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              A day-by-day view of your study time this week.
            </p>
          </div>

          {/* Quick Telemetry Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-100/80 text-teal-900 text-xs font-bold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-teal-700" />
              <span>{stats.weekly_study_hours} hrs this week</span>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200/80 text-slate-700 text-xs font-semibold flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-slate-500" />
              <span>{dailyAverageHours}h/day avg</span>
            </div>
          </div>
        </div>

        {/* Modern Bar Chart Container */}
        <div className="bg-slate-50/70 rounded-xl p-3 sm:p-5 border border-slate-100 relative">
          
          {/* Subtle Horizontal Reference Guidelines */}
          <div className="absolute inset-x-4 sm:inset-x-6 top-10 bottom-16 flex flex-col justify-between pointer-events-none opacity-40">
            <div className="border-b border-dashed border-slate-200 w-full" />
            <div className="border-b border-dashed border-slate-200 w-full" />
            <div className="border-b border-dashed border-slate-200 w-full" />
          </div>

          {/* Bars Row */}
          <div className="relative z-10 flex items-end justify-between h-48 sm:h-56 pt-6 px-0.5 sm:px-6 gap-1.5 sm:gap-6 border-b border-slate-200/80">
            {weeklyActivity.map((day, idx) => {
              const isToday = day.date === todayDateStr;
              const lessonsDone = Number(day.lessons_completed) || 0;
              const hasActivity = day.hours > 0 || lessonsDone > 0;
              const formattedDate = day.date 
                ? new Date(day.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) 
                : '';
              const isHovered = hoveredBarIndex === idx;

              return (
                <div 
                  key={day.day} 
                  onMouseEnter={() => setHoveredBarIndex(idx)}
                  onMouseLeave={() => setHoveredBarIndex(null)}
                  className="flex-1 flex flex-col items-center gap-1.5 sm:gap-2 h-full justify-end group cursor-pointer relative min-w-0"
                >
                  {/* Floating Tooltip upon Hover */}
                  {isHovered && (
                    <div className="hidden sm:block absolute -top-10 left-1/2 -translate-x-1/2 z-30 bg-slate-900 text-white text-[11px] font-semibold py-1 px-2.5 rounded-xl shadow-xl whitespace-nowrap lms-scale-in pointer-events-none">
                      <span>{day.day} {formattedDate}: </span>
                      <strong className="text-teal-300 font-bold">
                        {hasActivity
                          ? `${day.hours}h (${Math.round(day.hours * 60)}m)${lessonsDone > 0 ? ` · ${lessonsDone} lesson${lessonsDone > 1 ? 's' : ''}` : ''}`
                          : 'No sessions'}
                      </strong>
                    </div>
                  )}

                  {/* Value badge above bar */}
                  <div className={`text-[9px] sm:text-[10px] font-bold px-1 sm:px-1.5 py-0.5 rounded transition-all ${
                    hasActivity 
                      ? 'text-teal-900 bg-teal-50 border border-teal-100 font-black shadow-2xs' 
                      : 'text-slate-400 group-hover:text-slate-600'
                  }`}>
                    {hasActivity ? `${day.hours}h` : '0h'}
                  </div>

                  {/* Visual Bar Track */}
                  <div className="w-full max-w-[36px] sm:max-w-[50px] bg-slate-200/60 rounded-t-xl overflow-hidden h-full flex items-end">
                    <div
                      className={`w-full transition-all duration-500 rounded-t-xl ${
                        hasActivity
                          ? 'bg-gradient-to-t from-teal-700 via-teal-600 to-teal-400 group-hover:from-teal-600 group-hover:to-teal-300 shadow-sm'
                          : 'bg-slate-200/80'
                      } ${isToday ? 'ring-2 ring-teal-400/50' : ''}`}
                      style={{ height: day.height }}
                    />
                  </div>

                  {/* Day Label with Today badge */}
                  <div className="text-center mt-1">
                    <span className={`text-[11px] sm:text-xs block ${isToday ? 'font-black text-teal-800' : 'font-semibold text-slate-700'}`}>
                      {day.day}
                    </span>
                    {isToday ? (
                      <span className="inline-block text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-teal-800 bg-teal-100 px-1.5 py-0.2 rounded-full mt-0.5">
                        Today
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400 block font-normal">
                        {day.date ? new Date(day.date).getDate() : ''}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Telemetry Summary Strip */}
          <div className="mt-4 pt-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-3 sm:gap-5">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-teal-700 shadow-2xs" />
                <span className="font-semibold text-slate-800">Study activity</span>
              </span>
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                <span className="text-slate-500">No study time recorded</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-slate-500 text-[11px]">
              <span>Active this week: <strong className="text-slate-800 font-bold">{activeDaysThisWeek} of 7 days</strong></span>
              <span className="h-3 w-px bg-slate-200 hidden sm:block" />
              <span>Streak: <strong className="text-amber-600 font-bold">{stats.streak_days} days</strong></span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Professional Your courses Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        
        {/* Table Header & Toolbar */}
        <div className="p-4 sm:p-7 border-b border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-teal-700 shrink-0" />
              <h3 className="text-base sm:text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Your courses
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Check each course, see how far you've progressed, and continue learning.
            </p>
          </div>

          {/* Filter Tabs & Search Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
            
            {/* Search Input with Clear Button */}
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                aria-label="Search enrolled courses by title or category"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search courses or categories..."
                className="w-full pl-9 pr-8 py-2 bg-slate-50 border border-slate-200/90 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/10 transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 p-0.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="flex w-full sm:w-auto overflow-x-auto p-1 bg-slate-100/80 rounded-xl text-[11px] sm:text-xs font-semibold border border-slate-200/60">
              <button
                onClick={() => setStatusFilter('all')}
                className={`flex-1 sm:flex-initial px-2.5 sm:px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-white text-teal-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({allCourses.length})
              </button>
              <button
                onClick={() => setStatusFilter('in_progress')}
                className={`flex-1 sm:flex-initial px-2.5 sm:px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === 'in_progress'
                    ? 'bg-white text-teal-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                In Progress ({inProgressCount})
              </button>
              <button
                onClick={() => setStatusFilter('completed')}
                className={`flex-1 sm:flex-initial px-2.5 sm:px-3.5 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === 'completed'
                    ? 'bg-white text-teal-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Completed ({completedCount})
              </button>
            </div>
          </div>
        </div>

        {/* Loading Skeleton */}
        {loading ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-12 bg-slate-200 rounded-xl" />
                  <div className="space-y-2">
                    <div className="w-48 h-4 bg-slate-200 rounded" />
                    <div className="w-24 h-3 bg-slate-200 rounded" />
                  </div>
                </div>
                <div className="w-36 h-3 bg-slate-200 rounded" />
                <div className="w-20 h-6 bg-slate-200 rounded-full" />
                <div className="w-24 h-8 bg-slate-200 rounded-xl" />
              </div>
            ))}
          </div>
        ) : allCourses.length === 0 ? (
          /* Empty: No active courses */
          <div className="py-10 sm:py-12 px-5 text-center">
            <div className="w-14 h-14 bg-teal-50 text-teal-700 rounded-2xl flex items-center justify-center mx-auto mb-4 border border-teal-100 shadow-sm">
              <BookOpen className="w-8 h-8" />
            </div>
            <h4 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">No active course enrollments</h4>
            <p className="text-sm text-slate-500 max-w-md mx-auto mt-1.5 mb-5 leading-relaxed">
              You haven't enrolled in any learning programs yet. Browse our comprehensive curriculum to start learning and unlocking certificates.
            </p>
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-600 transition-all shadow-md shadow-teal-700/30"
            >
              <span>Explore Course Catalog</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : filteredCourses.length === 0 ? (
          /* Empty: Search filter */
          <div className="py-14 px-6 text-center">
            <div className="w-14 h-14 bg-slate-100 text-slate-400 rounded-2xl flex items-center justify-center mx-auto mb-3">
              <Search className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-800">No matching programs found</h4>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              No enrolled courses matched your search criteria.
            </p>
            <button
              onClick={() => {
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-xl transition-colors cursor-pointer"
            >
              Clear Search & Filters
            </button>
          </div>
        ) : (
          /* Responsive Course Progress: Mobile Cards + Desktop Data Table */
          <div>
            {/* Mobile & Tablet Card Layout */}
            <div className="lg:hidden divide-y divide-slate-100">
              {filteredCourses.map((course: StudentCourseProgressItem) => {
                const isCompleted = course.progress_percentage >= 100 || course.status === 'completed';
                const progressVal = isCompleted ? 100 : Math.min(100, Math.round(Number(course.progress_percentage) || 0));
                const continueUrl = course.first_lesson_id
                  ? `/learn/${course.course_id}/lesson/${course.first_lesson_id}`
                  : `/student/course/${course.course_id}`;
                const enrolledDateStr = course.enrolled_at
                  ? new Date(course.enrolled_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                  : 'Active';

                return (
                  <div key={course.enrollment_id} className="p-4 sm:p-5 space-y-3.5 hover:bg-teal-50/20 transition-colors">
                    <div className="flex items-start gap-3">
                      {course.course_thumbnail ? (
                        <img
                          src={course.course_thumbnail}
                          alt={course.course_title}
                          className="w-16 h-12 rounded-xl object-cover shrink-0 border border-slate-200/80 shadow-2xs"
                        />
                      ) : (
                        <div className="w-16 h-12 rounded-xl bg-teal-50 border border-teal-100/80 flex items-center justify-center shrink-0 text-teal-700">
                          <BookOpen className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                          <span className="text-[10px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-100/80 truncate max-w-[160px]">
                            {course.category_name}
                          </span>
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                              <span>Completed</span>
                            </span>
                          ) : course.progress_percentage > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                              <span>In Progress</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/80">
                              Not Started
                            </span>
                          )}
                        </div>
                        <Link
                          to={`/student/course/${course.course_id}`}
                          className="font-bold text-slate-900 text-sm hover:text-teal-700 transition-colors line-clamp-2 leading-snug block"
                        >
                          {course.course_title}
                        </Link>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>Enrolled {enrolledDateStr}</span>
                          </span>
                          <span className="font-semibold text-slate-700">
                            <span className={course.completed_lessons > 0 ? 'text-teal-800 font-bold' : 'text-slate-600'}>
                              {course.completed_lessons}
                            </span>
                            <span className="text-slate-400 font-normal"> / {course.total_lessons} lectures</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 font-medium">Completion Progress</span>
                        <span
                          className={
                            isCompleted
                              ? 'text-emerald-700 font-black'
                              : progressVal > 0
                              ? 'text-amber-600 font-black'
                              : 'text-slate-500 font-bold'
                          }
                        >
                          {progressVal}%
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60 shadow-inner">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isCompleted
                              ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                              : progressVal > 0
                              ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500'
                              : 'bg-slate-300'
                          }`}
                          style={{ width: `${progressVal}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {course.has_certificate || isCompleted ? (
                        <Link
                          to="/student/certificates"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/90 transition-all shadow-2xs"
                        >
                          <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Certificate</span>
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium text-slate-400 bg-slate-50 border border-slate-200/60">
                          <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>Certificate Locked</span>
                        </span>
                      )}

                      <div className="flex items-center gap-2">
                        <Link
                          to={continueUrl}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all shadow-sm active:scale-95 ${
                            isCompleted
                              ? 'bg-teal-700 hover:bg-teal-800 shadow-teal-700/20'
                              : progressVal > 0
                              ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/25'
                              : 'bg-slate-800 hover:bg-slate-900 shadow-slate-800/20'
                          }`}
                        >
                          <Play className="w-3 h-3 fill-white" />
                          <span>{isCompleted ? 'Review' : progressVal > 0 ? 'Continue' : 'Start'}</span>
                        </Link>
                        <Link
                          to={`/student/course/${course.course_id}`}
                          className="inline-flex items-center px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                        >
                          <span>Details</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Data Table */}
            <div className="hidden lg:block w-full overflow-x-auto">
              <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200/90 bg-slate-50/80 text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider select-none whitespace-nowrap">
                  <th scope="col" className="py-3 pl-4 pr-3 sm:py-4 sm:pl-6 sm:pr-4 text-left font-bold">
                    Course / Program
                  </th>
                  <th scope="col" className="py-3 px-3 sm:py-4 sm:px-4 text-center font-bold">
                    Lectures
                  </th>
                  <th scope="col" className="py-3 px-3 sm:py-4 sm:px-4 text-left min-w-[160px] sm:min-w-[210px] font-bold">
                    Completion Progress
                  </th>
                  <th scope="col" className="py-3 px-3 sm:py-4 sm:px-4 text-center font-bold">
                    Status
                  </th>
                  <th scope="col" className="py-3 px-3 sm:py-4 sm:px-4 text-center font-bold">
                    Milestone Certificate
                  </th>
                  <th scope="col" className="py-3 pl-3 pr-4 sm:py-4 sm:pl-4 sm:pr-6 text-right font-bold">
                    Classroom Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCourses.map((course: StudentCourseProgressItem) => {
                  const isCompleted = course.progress_percentage >= 100 || course.status === 'completed';
                  const progressVal = isCompleted ? 100 : Math.min(100, Math.round(Number(course.progress_percentage) || 0));
                  const continueUrl = course.first_lesson_id 
                    ? `/learn/${course.course_id}/lesson/${course.first_lesson_id}` 
                    : `/student/course/${course.course_id}`;
                  const enrolledDateStr = course.enrolled_at 
                    ? new Date(course.enrolled_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                    : 'Active';

                  return (
                    <tr 
                      key={course.enrollment_id}
                      className="hover:bg-teal-50/30 transition-colors group"
                    >
                      {/* Column 1: Course Info */}
                      <td className="py-3 pl-4 pr-3 sm:py-4 sm:pl-6 sm:pr-4 align-middle">
                        <div className="flex items-center gap-3 sm:gap-3.5 min-w-[200px] sm:min-w-[240px] max-w-sm">
                          {course.course_thumbnail ? (
                            <img
                              src={course.course_thumbnail}
                              alt={course.course_title}
                              className="w-14 h-10 sm:w-16 sm:h-12 rounded-xl object-cover shrink-0 border border-slate-200/80 shadow-2xs group-hover:border-teal-300 transition-colors"
                            />
                          ) : (
                            <div className="w-14 h-10 sm:w-16 sm:h-12 rounded-xl bg-teal-50 border border-teal-100/80 flex items-center justify-center shrink-0 text-teal-700">
                              <BookOpen className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-bold text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-100/80">
                                {course.category_name}
                              </span>
                            </div>
                            <Link 
                              to={`/student/course/${course.course_id}`}
                              className="font-bold text-slate-900 text-xs hover:text-teal-700 transition-colors line-clamp-1 block"
                              title={course.course_title}
                            >
                              {course.course_title}
                            </Link>
                            <span className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>Enrolled {enrolledDateStr}</span>
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Column 2: Completed Lectures */}
                      <td className="py-3 px-3 sm:py-4 sm:px-4 text-center align-middle whitespace-nowrap">
                        <div className="inline-flex flex-col items-center">
                          <div className="text-xs font-bold text-slate-800">
                            <span className={course.completed_lessons > 0 ? 'text-teal-800 font-black' : 'text-slate-600'}>
                              {course.completed_lessons}
                            </span>
                            <span className="text-slate-400 font-normal"> / {course.total_lessons}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 mt-0.5 font-medium">completed</span>
                        </div>
                      </td>

                      {/* Column 3: Completion Progress */}
                      <td className="py-3 px-3 sm:py-4 sm:px-4 align-middle">
                        <div className="w-36 sm:w-56 space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-500 font-medium">Progress</span>
                            <span
                              className={
                                isCompleted
                                  ? 'text-emerald-700 font-black'
                                  : progressVal > 0
                                  ? 'text-amber-600 font-black'
                                  : 'text-slate-500 font-bold'
                              }
                            >
                              {progressVal}%
                            </span>
                          </div>
                          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60 shadow-inner">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                isCompleted
                                  ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                                  : progressVal > 0
                                  ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500'
                                  : 'bg-slate-300'
                              }`}
                              style={{ width: `${progressVal}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Column 4: Status */}
                      <td className="py-3 px-3 sm:py-4 sm:px-4 text-center align-middle whitespace-nowrap">
                        {isCompleted ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>Completed</span>
                          </span>
                        ) : course.progress_percentage > 0 ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 shadow-2xs">
                            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>In Progress</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/80">
                            <span>Not Started</span>
                          </span>
                        )}
                      </td>

                      {/* Column 5: Milestone Certificate */}
                      <td className="py-3 px-3 sm:py-4 sm:px-4 text-center align-middle whitespace-nowrap">
                        {course.has_certificate || isCompleted ? (
                          <Link
                            to="/student/certificates"
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[11px] font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200/90 transition-all shadow-2xs hover:scale-105 active:scale-95"
                            title="Program complete! Claim or view your accredited certificate"
                          >
                            <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>Certificate</span>
                          </Link>
                        ) : (
                          <span 
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium text-slate-400 bg-slate-50 border border-slate-200/60"
                            title="Complete 100% of curriculum lectures to unlock certificate"
                          >
                            <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>Locked</span>
                          </span>
                        )}
                      </td>

                      {/* Column 6: Classroom Actions */}
                      <td className="py-3 pl-3 pr-4 sm:py-4 sm:pl-4 sm:pr-6 text-right align-middle whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <Link
                            to={continueUrl}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white transition-all shadow-sm active:scale-95 cursor-pointer ${
                              isCompleted
                                ? 'bg-teal-700 hover:bg-teal-800 shadow-teal-700/20'
                                : progressVal > 0
                                ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/25'
                                : 'bg-slate-800 hover:bg-slate-900 shadow-slate-800/20'
                            }`}
                          >
                            <Play className="w-3 h-3 fill-white" />
                            <span>{isCompleted ? 'Review' : progressVal > 0 ? 'Continue' : 'Start'}</span>
                          </Link>
                          <Link
                            to={`/student/course/${course.course_id}`}
                            className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                            title="View course syllabus"
                          >
                            <span>Details</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Table Footer Summary Strip */}
        {filteredCourses.length > 0 && (
          <div className="p-4 sm:p-5 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 text-xs text-slate-500">
            <span className="font-medium text-center sm:text-left">
              Showing <strong className="text-slate-800 font-bold">{filteredCourses.length}</strong> of <strong className="text-slate-800 font-bold">{allCourses.length}</strong> enrolled learning programs
            </span>
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 sm:gap-4 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Green indicates completed & certified</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>Amber indicates active coursework</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-slate-300" />
                <span>Gray indicates not started</span>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyProgress;
