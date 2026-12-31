import React, { useEffect, useState, useMemo } from 'react';
import { studentLearningPath } from '../../utils/studentLearningPath';
import { Link } from 'react-router-dom';
import { 
  BookOpen, 
  Search, 
  ArrowRight, 
  Clock, 
  CheckCircle2, 
  PlayCircle,
  Sparkles,
  Award,
  TrendingUp,
  LayoutGrid,
  List,
  Filter,
  GraduationCap,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
  Flame,
  Check,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { api } from '../../services/api';
import { Enrollment } from '../../types';

export const MyCourses: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'in_progress' | 'completed'>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'progress' | 'title'>('recent');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [tabCounts, setTabCounts] = useState<{ all: number; in_progress: number; completed: number }>({
    all: 0,
    in_progress: 0,
    completed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Active-tab-based API call: triggers whenever filter (active tab), search, or retry changes
  useEffect(() => {
    let isMounted = true;
    const fetchCoursesByTab = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        const [courseList, summary] = await Promise.all([
          api.getEnrollments({
            tab: filter,
            search: search.trim() ? search.trim() : undefined,
          }, { throwOnError: true }),
          api.getEnrollmentTabSummary(),
        ]);

        if (isMounted) {
          setEnrollments(courseList);
          setTabCounts(summary);
        }
      } catch (err: any) {
        if (isMounted) {
          setLoadError(
            err?.response?.data?.detail ||
              'Failed to load your enrolled courses. Please check your connection and try again.'
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchCoursesByTab();

    return () => {
      isMounted = false;
    };
  }, [filter, search, reloadKey]);

  const handleRetry = () => {
    setReloadKey((k) => k + 1);
  };

  const validEnrollments = useMemo(() => {
    return enrollments.filter((e) => Boolean(e && e.course));
  }, [enrollments]);

  // Sort enrollments according to user preference
  const sortedEnrollments = useMemo(() => {
    const list = [...validEnrollments];
    if (sortBy === 'progress') {
      return list.sort((a, b) => {
        const progA = a.status === 'completed' || (Number(a.progress_percentage) || 0) >= 100 ? 100 : (Number(a.progress_percentage) || 0);
        const progB = b.status === 'completed' || (Number(b.progress_percentage) || 0) >= 100 ? 100 : (Number(b.progress_percentage) || 0);
        return progB - progA;
      });
    }
    if (sortBy === 'title') {
      return list.sort((a, b) => (a.course?.title || '').localeCompare(b.course?.title || ''));
    }
    // Default 'recent'
    return list.sort((a, b) => new Date(b.enrolled_at || 0).getTime() - new Date(a.enrolled_at || 0).getTime());
  }, [validEnrollments, sortBy]);

  // Telemetry Calculations
  const averageProgress = useMemo(() => {
    if (validEnrollments.length === 0) return 0;
    const sum = validEnrollments.reduce((acc, e) => {
      const p = e.status === 'completed' || (Number(e.progress_percentage) || 0) >= 100
        ? 100
        : Math.min(100, Math.round(Number(e.progress_percentage) || 0));
      return acc + p;
    }, 0);
    return Math.round(sum / validEnrollments.length);
  }, [validEnrollments]);

  // Identify most recent in-progress course to feature as "Quick Resume"
  const quickResumeCourse = useMemo(() => {
    const inProgressList = validEnrollments.filter(e => {
      const isComp = e.status === 'completed' || (Number(e.progress_percentage) || 0) >= 100;
      const p = Number(e.progress_percentage) || 0;
      return !isComp && p > 0;
    });
    return inProgressList.length > 0 ? inProgressList[0] : (validEnrollments.length > 0 ? validEnrollments[0] : null);
  }, [validEnrollments]);

  return (
    <div className="w-full max-w-[1440px] mx-auto space-y-5 sm:space-y-6 pb-10 font-sans min-w-0">
      
      {/* ============================================================== */}
      {/* 1. EXECUTIVE LEARNING COMMAND BANNER                           */}
      {/* ============================================================== */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-[28px] bg-gradient-to-br from-slate-950 via-teal-950 to-teal-900 border border-slate-800/80 shadow-lg shadow-slate-900/10 p-5 sm:px-8 sm:py-7 text-white">
        {/* Ambient atmospheric lighting */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-teal-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-80 h-80 bg-teal-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
          <div className="space-y-3 max-w-2xl min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-600/20 text-teal-300 border border-teal-600/30 text-xs font-semibold backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <span>Learner Command Center</span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-[2rem] font-bold tracking-tight text-white leading-tight">
                My Enrolled Programs &amp; Library
              </h1>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed max-w-xl">
                Track your syllabus milestones, continue active video bootcamps, and claim accredited certificates of mastery.
              </p>
            </div>

            {/* Quick Resume CTA Banner */}
            {quickResumeCourse?.course && (
              <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                <Link
                  to={studentLearningPath(quickResumeCourse.course, quickResumeCourse.last_lesson_id, quickResumeCourse.progress_percentage, quickResumeCourse.status === 'completed')}
                  className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-2xl bg-teal-700 hover:bg-teal-600 text-white text-xs font-bold shadow-lg shadow-teal-700/30 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer max-w-full min-w-0"
                >
                  <PlayCircle className="w-4 h-4 fill-white text-teal-700 shrink-0" />
                  <span className="truncate">Resume: {quickResumeCourse.course.title}</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </Link>
                <Link
                  to="/student/my-progress"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 text-xs font-bold transition-all cursor-pointer"
                >
                  <TrendingUp className="w-4 h-4 text-teal-400 shrink-0" />
                  <span>View Telemetry</span>
                </Link>
              </div>
            )}
          </div>

          {/* Quick Metrics Pillar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2 sm:gap-2.5 shrink-0 lg:w-[300px]">
            <div className="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-3 sm:p-3.5 rounded-xl min-w-0">
              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 uppercase tracking-wider block truncate">Total Programs</span>
              <p className="text-xl sm:text-2xl font-black text-white mt-1">{tabCounts.all}</p>
              <span className="text-[10px] text-teal-300 font-medium">Enrolled tracks</span>
            </div>

            <div className="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-3 sm:p-3.5 rounded-xl min-w-0">
              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 uppercase tracking-wider block truncate">In Progress</span>
              <p className="text-xl sm:text-2xl font-black text-amber-400 mt-1">{tabCounts.in_progress}</p>
              <span className="text-[10px] text-slate-400 font-medium">Active bootcamps</span>
            </div>

            <div className="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-3 sm:p-3.5 rounded-xl min-w-0">
              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 uppercase tracking-wider block truncate">Completed</span>
              <p className="text-xl sm:text-2xl font-black text-emerald-400 mt-1">{tabCounts.completed}</p>
              <span className="text-[10px] text-slate-400 font-medium">100% finished</span>
            </div>

            <div className="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-3 sm:p-3.5 rounded-xl min-w-0">
              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 uppercase tracking-wider block truncate">Avg. Progress</span>
              <p className="text-xl sm:text-2xl font-black text-teal-400 mt-1">{averageProgress}%</p>
              <span className="text-[10px] text-slate-400 font-medium">Curriculum pace</span>
            </div>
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
              <p className="font-semibold">Unable to load courses</p>
              <p className="mt-0.5 text-xs text-rose-700">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold shrink-0 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. FILTER, SEARCH & VIEW TOOLBAR                               */}
      {/* ============================================================== */}
      <div className="bg-white rounded-2xl p-3 sm:p-4 border border-slate-200/90 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
        
        {/* Segmented Filter Tab Pills */}
        <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-2xl w-full lg:w-auto overflow-x-auto">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 flex-1 sm:flex-initial cursor-pointer ${
              filter === 'all'
                ? 'bg-white text-teal-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <span>All Courses</span>
            <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-bold ${
              filter === 'all' ? 'bg-teal-50 text-teal-800' : 'bg-slate-200 text-slate-600'
            }`}>
              {tabCounts.all}
            </span>
          </button>

          <button
            onClick={() => setFilter('in_progress')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 flex-1 sm:flex-initial cursor-pointer ${
              filter === 'in_progress'
                ? 'bg-white text-amber-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <span>In Progress</span>
            <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-bold ${
              filter === 'in_progress' ? 'bg-amber-50 text-amber-700' : 'bg-slate-200 text-slate-600'
            }`}>
              {tabCounts.in_progress}
            </span>
          </button>

          <button
            onClick={() => setFilter('completed')}
            className={`px-3 sm:px-4 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 flex-1 sm:flex-initial cursor-pointer ${
              filter === 'completed'
                ? 'bg-white text-teal-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <span>Completed</span>
            <span className={`px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-bold ${
              filter === 'completed' ? 'bg-teal-50 text-teal-800' : 'bg-slate-200 text-slate-600'
            }`}>
              {tabCounts.completed}
            </span>
          </button>
        </div>

        {/* Search, Sort and Layout View Switcher */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto justify-end">
          
          {/* Live Search Input */}
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Search your courses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-100 outline-none transition-all font-medium text-slate-800"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-xs font-bold p-0.5 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Sort Dropdown */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs flex-1 sm:flex-initial">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent font-bold text-slate-700 outline-none cursor-pointer w-full sm:w-auto"
              >
                <option value="recent">Recently Enrolled</option>
                <option value="progress">Highest Progress</option>
                <option value="title">Course Title (A-Z)</option>
              </select>
            </div>

            {/* Grid vs List View Toggle */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'grid' ? 'bg-white text-teal-700 shadow-2xs font-bold' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'list' ? 'bg-white text-teal-700 shadow-2xs font-bold' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="List View"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. COURSES CONTENT AREA                                        */}
      {/* ============================================================== */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 bg-white border border-slate-200 rounded-2xl p-5 animate-pulse space-y-4">
              <div className="h-40 bg-slate-200 rounded-2xl" />
              <div className="h-4 bg-slate-200 rounded w-3/4" />
              <div className="h-3 bg-slate-200 rounded w-1/2" />
              <div className="h-8 bg-slate-200 rounded-xl mt-4" />
            </div>
          ))}
        </div>
      ) : sortedEnrollments.length === 0 ? (
        <div className="bg-white rounded-2xl p-7 sm:p-9 text-center border border-slate-200 shadow-sm space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-800 flex items-center justify-center mx-auto">
            <BookOpen className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {search
                ? `No courses matching "${search}"`
                : filter === 'completed'
                ? 'No completed courses yet'
                : filter === 'in_progress'
                ? 'No active courses in progress'
                : 'No course enrollments found'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto leading-6">
              {search
                ? 'Try searching with different keywords or clear your current filter.'
                : filter === 'completed'
                ? 'Complete all lectures and quizzes in your enrolled courses to earn verifiable certificates.'
                : filter === 'in_progress'
                ? 'Start learning from your enrolled catalog or browse new courses to begin.'
                : 'You have not enrolled in any bootcamps yet. Explore our course catalog to kickstart your journey!'}
            </p>
          </div>
          <div className="pt-2">
            <Link
              to="/courses"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-200 transition-all cursor-pointer"
            >
              <span>Explore Course Catalog</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {sortedEnrollments.map((enr) => {
            const course = enr.course!;
            const isCompleted = enr.status === 'completed' || (Number(enr.progress_percentage) || 0) >= 100;
            const progress = isCompleted ? 100 : Math.min(100, Math.round(Number(enr.progress_percentage) || 0));
            const learningPath = studentLearningPath(course, enr.last_lesson_id, progress, isCompleted);
            const totalLectures = course.sections?.reduce((sum, s) => sum + (s.lessons?.length || 0), 0) || 0;

            return (
              <div
                key={enr.id}
                className="group bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-lg hover:border-teal-300 transition-all duration-300 flex flex-col justify-between overflow-hidden"
              >
                <div>
                  {/* Course Thumbnail Container */}
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                    {course.thumbnail ? (
                      <img
                        src={course.thumbnail}
                        alt={course.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-teal-950 via-slate-900 to-teal-800 flex items-center justify-center text-white">
                        <BookOpen className="w-12 h-12 opacity-40 group-hover:scale-110 transition-transform" />
                      </div>
                    )}

                    {/* Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent opacity-90" />

                    {/* Category Badge */}
                    <div className="absolute top-3 left-3">
                      <span className="px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md text-white text-[10px] font-bold tracking-wider uppercase border border-white/10">
                        {course.category?.name || 'Program'}
                      </span>
                    </div>

                    {/* Status Pill Badge */}
                    <div className="absolute top-3 right-3">
                      {isCompleted ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/90 backdrop-blur-md text-white text-[10px] font-bold flex items-center gap-1 shadow-sm">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>100% Completed</span>
                        </span>
                      ) : progress > 0 ? (
                        <span className="px-2.5 py-1 rounded-full bg-amber-500/90 backdrop-blur-md text-white text-[10px] font-bold flex items-center gap-1 shadow-sm">
                          <Clock className="w-3 h-3" />
                          <span>{progress}% Finished</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-teal-600/90 backdrop-blur-md text-white text-[10px] font-bold shadow-sm">
                          Not Started
                        </span>
                      )}
                    </div>

                    {/* Bottom Thumbnail Overlay info */}
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs font-semibold">
                      {course.instructor_name && !['instructor', 'staff instructor'].includes(course.instructor_name.trim().toLowerCase()) ? (
                        <span className="text-[11px] text-slate-200 drop-shadow">
                          {course.instructor_name}
                        </span>
                      ) : (
                        <span />
                      )}
                      {totalLectures > 0 && (
                        <span className="text-[10px] text-slate-300 bg-black/40 px-2 py-0.5 rounded-md backdrop-blur-xs">
                          {totalLectures} {totalLectures === 1 ? 'Lesson' : 'Lessons'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body Info */}
                  <div className="p-5 sm:p-6 space-y-4">
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-teal-700 transition-colors line-clamp-2 leading-snug">
                      {course.title}
                    </h3>

                    {/* Progress Bar & Counter */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-slate-500 font-medium">Curriculum Progress</span>
                        <span
                          className={
                            isCompleted
                              ? 'text-emerald-700 font-black'
                              : progress > 0
                              ? 'text-amber-600 font-black'
                              : 'text-slate-500 font-bold'
                          }
                        >
                          {progress}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isCompleted
                              ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                              : progress > 0
                              ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500'
                              : 'bg-slate-300'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="p-5 sm:p-6 pt-0 border-t border-slate-100/80 mt-2 flex items-center justify-between gap-3">
                  {isCompleted ? (
                    <>
                      <Link
                        to="/student/certificates"
                        className="flex-1 py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Award className="w-4 h-4 text-amber-600" />
                        <span>Certificate</span>
                      </Link>
                      <Link
                        to={learningPath}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Rewatch</span>
                      </Link>
                    </>
                  ) : (
                    <Link
                      to={learningPath}
                      className="w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-200 flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                    >
                      <PlayCircle className="w-4 h-4" />
                      <span>{progress > 0 ? 'Resume Course' : 'Get Started'}</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* LIST VIEW */
        <div className="space-y-4">
          {sortedEnrollments.map((enr) => {
            const course = enr.course!;
            const isCompleted = enr.status === 'completed' || (Number(enr.progress_percentage) || 0) >= 100;
            const progress = isCompleted ? 100 : Math.min(100, Math.round(Number(enr.progress_percentage) || 0));
            const learningPath = studentLearningPath(course, enr.last_lesson_id, progress, isCompleted);
            const totalLectures = course.sections?.reduce((sum, s) => sum + (s.lessons?.length || 0), 0) || 0;

            return (
              <div
                key={enr.id}
                className="group bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-lg hover:border-teal-300 transition-all p-4 sm:p-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 sm:gap-6"
              >
                <div className="flex items-center gap-3.5 sm:gap-5 w-full md:w-auto min-w-0">
                  {/* Thumbnail */}
                  <div className="w-20 h-14 sm:w-32 sm:h-20 rounded-xl sm:rounded-2xl overflow-hidden bg-slate-900 shrink-0 relative">
                    {course.thumbnail ? (
                      <img src={course.thumbnail} alt={course.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-teal-800 to-teal-950 flex items-center justify-center text-white">
                        <BookOpen className="w-6 h-6 opacity-40" />
                      </div>
                    )}
                  </div>

                  {/* Title & Category */}
                  <div className="space-y-1 min-w-0 flex-1">
                    <span className="inline-block px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold uppercase tracking-wider">
                      {course.category?.name || 'Curriculum'}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 group-hover:text-teal-700 transition-colors line-clamp-1">
                      {course.title}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                      {course.instructor_name && !['instructor', 'staff instructor'].includes(course.instructor_name.trim().toLowerCase())
                        ? `Taught by ${course.instructor_name} • `
                        : ''}
                      {totalLectures} {totalLectures === 1 ? 'lesson' : 'lessons'}
                    </p>
                  </div>
                </div>

                {/* Progress Meter */}
                <div className="w-full md:w-56 space-y-1.5 shrink-0">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-500 font-medium">Progress</span>
                    <span
                      className={
                        isCompleted
                          ? 'text-emerald-700 font-black'
                          : progress > 0
                          ? 'text-amber-600 font-black'
                          : 'text-slate-500 font-bold'
                      }
                    >
                      {progress}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isCompleted
                          ? 'bg-gradient-to-r from-emerald-500 to-emerald-600'
                          : progress > 0
                          ? 'bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500'
                          : 'bg-slate-300'
                      }`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                {/* Action CTA */}
                <div className="w-full md:w-auto flex items-center gap-2 justify-end shrink-0">
                  {isCompleted ? (
                    <>
                      <Link
                        to="/student/certificates"
                        className="flex-1 md:flex-initial py-2.5 px-4 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Award className="w-4 h-4 text-amber-600" />
                        <span>Certificate</span>
                      </Link>
                      <Link
                        to={learningPath}
                        className="flex-1 md:flex-initial py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Rewatch</span>
                      </Link>
                    </>
                  ) : (
                    <Link
                      to={learningPath}
                      className="w-full md:w-auto py-2.5 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-200 flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <PlayCircle className="w-4 h-4" />
                      <span>{progress > 0 ? 'Resume Course' : 'Get Started'}</span>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
