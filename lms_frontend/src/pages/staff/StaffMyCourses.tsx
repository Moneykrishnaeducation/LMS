import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { 
  PlusCircle, 
  Search, 
  Edit2, 
  Trash2, 
  Eye, 
  BookOpen, 
  Layers,
  Users,
  DollarSign,
  TrendingUp,
  Star,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LayoutGrid,
  List,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Sparkles,
  ExternalLink,
  GraduationCap,
  SlidersHorizontal,
  Clock,
  Check,
  Video,
  Play,
  FileText,
  Tag,
  Globe,
  Award,
  Loader2,
  ArrowRight
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseCategory, CourseLevel, CourseStatus } from '../../types';

type SortOption = 'students' | 'revenue' | 'title' | 'rating' | 'newest';
type ViewMode = 'table' | 'grid';

export const StaffMyCourses: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [categories, setCategories] = useState<CourseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // Filtering & Search
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  
  // Sorting & View
  const [sortBy, setSortBy] = useState<SortOption>('students');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  
  // 10 Items per page pagination
  const [page, setPage] = useState(1);
  const COURSES_PER_PAGE = 10;

  // -------------------------------------------------------------
  // MODAL STATES FOR THE 4 ACTION BUTTONS
  // -------------------------------------------------------------
  // 1. Preview Modal State
  const [previewModalCourse, setPreviewModalCourse] = useState<Course | null>(null);
  const [loadingPreviewCourse, setLoadingPreviewCourse] = useState(false);
  const [previewDetailedCourse, setPreviewDetailedCourse] = useState<Course | null>(null);

  // 2. Curriculum & Modules Modal State
  const [curriculumModalCourse, setCurriculumModalCourse] = useState<Course | null>(null);
  const [loadingCurriculum, setLoadingCurriculum] = useState(false);
  const [curriculumCourse, setCurriculumCourse] = useState<Course | null>(null);

  // 3. Quick Edit Modal State
  const [quickEditCourse, setQuickEditCourse] = useState<Course | null>(null);
  const [savingQuickEdit, setSavingQuickEdit] = useState(false);
  const [quickEditForm, setQuickEditForm] = useState({
    title: '',
    subtitle: '',
    categoryId: undefined as number | undefined,
    level: 'beginner' as CourseLevel,
    price: 0,
    discountPrice: undefined as number | undefined,
    status: 'published' as CourseStatus,
  });

  // 4. Deletion Modal State
  const [deleteModalCourse, setDeleteModalCourse] = useState<Course | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Load courses & categories
  const loadCourses = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [coursesData, categoriesData] = await Promise.all([
        api.getCourses(),
        api.getCategories().catch(() => [] as CourseCategory[])
      ]);
      setCourses(coursesData);
      setCategories(categoriesData);
    } catch (err) {
      console.error('Failed to load courses', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  // Synchronize Detailed Course for Preview Modal
  useEffect(() => {
    if (!previewModalCourse) {
      setPreviewDetailedCourse(null);
      return;
    }
    setPreviewDetailedCourse(previewModalCourse);
    if (!previewModalCourse.sections || previewModalCourse.sections.length === 0) {
      setLoadingPreviewCourse(true);
      api.getCourseById(previewModalCourse.id)
        .then(detailed => {
          if (detailed) setPreviewDetailedCourse(detailed);
        })
        .catch(console.error)
        .finally(() => setLoadingPreviewCourse(false));
    }
  }, [previewModalCourse]);

  // Synchronize Detailed Course for Curriculum Modal
  useEffect(() => {
    if (!curriculumModalCourse) {
      setCurriculumCourse(null);
      return;
    }
    setCurriculumCourse(curriculumModalCourse);
    if (!curriculumModalCourse.sections || curriculumModalCourse.sections.length === 0) {
      setLoadingCurriculum(true);
      api.getCourseById(curriculumModalCourse.id)
        .then(detailed => {
          if (detailed) setCurriculumCourse(detailed);
        })
        .catch(console.error)
        .finally(() => setLoadingCurriculum(false));
    }
  }, [curriculumModalCourse]);

  // Handle Quick Edit Open
  const openQuickEdit = (course: Course) => {
    setQuickEditCourse(course);
    setQuickEditForm({
      title: course.title || '',
      subtitle: course.subtitle || '',
      categoryId: course.category_id || course.category?.id,
      level: course.course_level || 'beginner',
      price: course.price || 0,
      discountPrice: course.discount_price,
      status: course.status || 'published',
    });
  };

  // Handle Quick Edit Save
  const handleSaveQuickEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickEditCourse) return;
    if (!quickEditForm.title.trim()) {
      alert('Please enter a course program title.');
      return;
    }

    setSavingQuickEdit(true);
    try {
      const payload: Partial<Course> = {
        title: quickEditForm.title.trim(),
        subtitle: quickEditForm.subtitle.trim(),
        category_id: quickEditForm.categoryId,
        course_level: quickEditForm.level,
        price: Number(quickEditForm.price) || 0,
        discount_price: quickEditForm.discountPrice !== undefined && quickEditForm.discountPrice !== null && !isNaN(Number(quickEditForm.discountPrice))
          ? Number(quickEditForm.discountPrice)
          : undefined,
        status: quickEditForm.status,
      };

      const updated = await api.updateCourse(quickEditCourse.id, payload);

      setCourses(prev => prev.map(c => {
        if (c.id === quickEditCourse.id) {
          return {
            ...c,
            ...updated,
            title: payload.title || c.title,
            subtitle: payload.subtitle,
            course_level: payload.course_level || c.course_level,
            price: payload.price !== undefined ? payload.price : c.price,
            discount_price: payload.discount_price,
            status: payload.status || c.status,
            category: categories.find(cat => cat.id === payload.category_id) || c.category,
          };
        }
        return c;
      }));
      setQuickEditCourse(null);
    } catch (err) {
      console.error('Failed to update course:', err);
      alert('Failed to save course changes. Please check network and try again.');
    } finally {
      setSavingQuickEdit(false);
    }
  };

  // Handle Course Deletion
  const confirmDelete = async () => {
    if (!deleteModalCourse) return;
    setDeletingId(deleteModalCourse.id);
    try {
      const ok = await api.deleteCourse(deleteModalCourse.id);
      if (ok) {
        setCourses(prev => prev.filter(c => c.id !== deleteModalCourse.id));
        setDeleteModalCourse(null);
      }
    } catch (err) {
      console.error('Failed to delete course', err);
    } finally {
      setDeletingId(null);
    }
  };

  // Duration Formatter Helper
  const formatDuration = (seconds?: number, minutes?: number) => {
    if (minutes && minutes > 0) {
      const hrs = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return hrs > 0 ? `${hrs}h ${mins}m` : `${mins} min`;
    }
    if (seconds && seconds > 0) {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${mins}m ${secs > 0 ? `${secs}s` : ''}`;
    }
    return 'Self-paced';
  };

  // Derive Unique Categories
  const categoriesList = useMemo(() => {
    const set = new Set<string>();
    courses.forEach(c => {
      if (c.category?.name) set.add(c.category.name);
    });
    return Array.from(set);
  }, [courses]);

  // Telemetry Aggregates for Top KPI Cards
  const stats = useMemo(() => {
    const total = courses.length;
    const published = courses.filter(c => c.status === 'published').length;
    const drafts = courses.filter(c => c.status === 'draft').length;
    const totalStudents = courses.reduce((acc, c) => acc + (c.students_count || 0), 0);
    const totalRevenue = courses.reduce((acc, c) => {
      const price = c.discount_price || c.price || 0;
      return acc + (c.students_count || 0) * price;
    }, 0);
    const avgRating = courses.length > 0 
      ? (courses.reduce((acc, c) => acc + Number(c.rating || 5), 0) / courses.length).toFixed(1)
      : '5.0';

    return { total, published, drafts, totalStudents, totalRevenue, avgRating };
  }, [courses]);

  // Filtered Courses
  const filtered = useMemo(() => {
    return courses.filter(course => {
      const query = search.toLowerCase();
      const matchesSearch = 
        (course.title || '').toLowerCase().includes(query) ||
        (course.category?.name || '').toLowerCase().includes(query) ||
        (course.description || '').toLowerCase().includes(query);

      if (!matchesSearch) return false;

      if (statusFilter !== 'all') {
        if (statusFilter === 'published' && course.status !== 'published') return false;
        if (statusFilter === 'draft' && course.status !== 'draft') return false;
      }

      if (categoryFilter !== 'all') {
        if ((course.category?.name || '').toLowerCase() !== categoryFilter.toLowerCase()) return false;
      }

      if (levelFilter !== 'all') {
        if ((course.course_level || '').toLowerCase() !== levelFilter.toLowerCase()) return false;
      }

      return true;
    });
  }, [courses, search, statusFilter, categoryFilter, levelFilter]);

  // Sorted Courses
  const sortedCourses = useMemo(() => {
    const list = [...filtered];
    list.sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'title') {
        comparison = (a.title || '').localeCompare(b.title || '');
      } else if (sortBy === 'students') {
        comparison = (a.students_count || 0) - (b.students_count || 0);
      } else if (sortBy === 'revenue') {
        const revA = (a.students_count || 0) * (a.discount_price || a.price || 0);
        const revB = (b.students_count || 0) * (b.discount_price || b.price || 0);
        comparison = revA - revB;
      } else if (sortBy === 'rating') {
        comparison = Number(a.rating || 0) - Number(b.rating || 0);
      } else if (sortBy === 'newest') {
        comparison = a.id - b.id;
      }
      return sortDir === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filtered, sortBy, sortDir]);

  // Reset page when filter or search changes
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, categoryFilter, levelFilter, sortBy, sortDir]);

  // 10 Items Pagination
  const paginatedCourses = useMemo(() => {
    const start = (page - 1) * COURSES_PER_PAGE;
    return sortedCourses.slice(start, start + COURSES_PER_PAGE);
  }, [sortedCourses, page]);

  const totalPages = useMemo(() => {
    return Math.max(1, Math.ceil(sortedCourses.length / COURSES_PER_PAGE));
  }, [sortedCourses]);

  // Sort click helper for table headers
  const handleSortClick = (field: SortOption) => {
    if (sortBy === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortDir(field === 'title' ? 'asc' : 'desc');
    }
  };

  // Helper stats for detailed preview & curriculum
  const curriculumSections = curriculumCourse?.sections || [];
  const curriculumTotalLessons = curriculumSections.reduce((acc, s) => acc + (s.lessons?.length || 0), 0);
  const curriculumTotalDuration = curriculumSections.reduce((acc, s) => {
    return acc + (s.lessons || []).reduce((lAcc, l) => lAcc + (l.duration_seconds || 0), 0);
  }, 0);

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-300">
      
      {/* Top Banner / Studio Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 p-6 sm:p-8 text-white shadow-xl border border-emerald-900/40">
        <div className="absolute -right-24 -top-24 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-emerald-300 animate-pulse" />
              <span>Curriculum Management & Publishing Studio</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white">
              My Course Offerings
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 font-normal leading-relaxed">
              Design course structures, edit video lecture modules, set promotional discount pricing, 
              and inspect real-time student enrollment velocity.
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-3 self-start lg:self-center">
            <Link
              to="/staff/course-create"
              className="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold shadow-lg shadow-emerald-900/30 flex items-center gap-2 transition-all cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create New Course</span>
            </Link>

            <Link
              to="/staff/lessons"
              className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 active:scale-95 text-white text-xs font-bold border border-white/15 backdrop-blur-md flex items-center gap-2 transition-all cursor-pointer"
            >
              <Layers className="w-4 h-4 text-emerald-300" />
              <span>Lesson Builder</span>
            </Link>

            <button
              onClick={() => loadCourses(true)}
              className="p-3 rounded-2xl bg-white/10 hover:bg-white/15 active:scale-95 text-white border border-white/15 backdrop-blur-md transition-all cursor-pointer"
              title="Refresh Course Roster"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-emerald-400' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* 4 Telemetry KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Courses Card */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Curriculum</span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {stats.total}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="inline-flex items-center text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                <Check className="w-3 h-3 mr-1" />
                {stats.published} Published
              </span>
              <span className="text-[11px] text-slate-400">{stats.drafts} in draft</span>
            </div>
          </div>
        </div>

        {/* Total Active Learners */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Enrolled Learners</span>
            <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {stats.totalStudents.toLocaleString()}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="inline-flex items-center text-[11px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md">
                <TrendingUp className="w-3 h-3 mr-1" />
                Live cohort
              </span>
              <span className="text-[11px] text-slate-400">across catalog</span>
            </div>
          </div>
        </div>

        {/* Cumulative Revenue */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Curriculum Gross</span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              ${stats.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="inline-flex items-center text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                <Sparkles className="w-3 h-3 mr-1" />
                Enrollment revenue
              </span>
              <span className="text-[11px] text-slate-400">estimated</span>
            </div>
          </div>
        </div>

        {/* Catalog Average Rating */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Average Learner Rating</span>
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
              <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-baseline gap-1">
              <span>{stats.avgRating}</span>
              <span className="text-xs text-slate-400 font-normal">/ 5.0</span>
            </p>
            <div className="flex items-center gap-1.5 mt-1.5">
              <span className="inline-flex items-center text-[11px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md">
                ★ Top quality
              </span>
              <span className="text-[11px] text-slate-400">student verified</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Catalog Directory Container */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        
        {/* Toolbar & Filter Bar */}
        <div className="p-6 border-b border-slate-100 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>Course Program Catalog</span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                  {filtered.length} {filtered.length === 1 ? 'Program' : 'Programs'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage, audit, preview, and update all authored course programs from one consolidated hub.
              </p>
            </div>

            {/* View Mode Toggle & Sort Control */}
            <div className="flex items-center gap-3">
              {/* Sort Dropdown */}
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-200/80 rounded-2xl px-3 py-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-xs text-slate-500 font-medium">Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="bg-transparent text-xs font-bold text-slate-800 border-none outline-hidden cursor-pointer"
                >
                  <option value="students">Enrollment (Students)</option>
                  <option value="revenue">Gross Revenue ($)</option>
                  <option value="rating">Student Rating</option>
                  <option value="title">Course Title (A-Z)</option>
                  <option value="newest">Newest Added</option>
                </select>
                <button
                  onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')}
                  className="p-1 rounded-lg hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
                  title={sortDir === 'asc' ? 'Ascending Order' : 'Descending Order'}
                >
                  {sortDir === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {/* View Switcher: Table vs Grid */}
              <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200/80">
                <button
                  onClick={() => setViewMode('table')}
                  className={`p-2 rounded-xl transition-all cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-white text-emerald-700 shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Table View"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-xl transition-all cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-white text-emerald-700 shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="Grid Cards View"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Filter Pills and Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2">
            
            {/* Status Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All Courses ({courses.length})
              </button>

              <button
                onClick={() => setStatusFilter('published')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === 'published'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Published ({courses.filter(c => c.status === 'published').length})</span>
              </button>

              <button
                onClick={() => setStatusFilter('draft')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === 'draft'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                <span>Drafts ({courses.filter(c => c.status === 'draft').length})</span>
              </button>
            </div>

            {/* Search Input Box */}
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search courses, tags, or topics..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-9 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Content View: Table vs Card Grid */}
        {loading ? (
          <div className="py-24 text-center space-y-4">
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-500">Loading course curriculum roster...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-24 text-center space-y-3 px-4">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No matching courses found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              We couldn't find any courses matching your search or active filter settings.
            </p>
            <div className="pt-2">
              <button
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setCategoryFilter('all');
                  setLevelFilter('all');
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          </div>
        ) : viewMode === 'table' ? (
          /* High-Density Modern Table View */
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="px-6 py-4">Course Program</th>
                  <th 
                    className="px-6 py-4 cursor-pointer hover:text-emerald-700 transition-colors"
                    onClick={() => handleSortClick('students')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Students</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th 
                    className="px-6 py-4 cursor-pointer hover:text-emerald-700 transition-colors"
                    onClick={() => handleSortClick('revenue')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Pricing / Gross</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th 
                    className="px-6 py-4 cursor-pointer hover:text-emerald-700 transition-colors"
                    onClick={() => handleSortClick('rating')}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Rating</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedCourses.map((course) => {
                  const courseGross = (course.students_count || 0) * (course.discount_price || course.price || 0);

                  return (
                    <tr 
                      key={course.id}
                      className="hover:bg-slate-50/70 transition-colors group"
                    >
                      {/* Course Title & Cover */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3.5 max-w-md">
                          <div className="relative w-14 h-14 rounded-2xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/80 shadow-2xs">
                            <img
                              src={course.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=300'}
                              alt={course.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            {course.preview_video && (
                              <div className="absolute inset-0 bg-slate-950/20 flex items-center justify-center">
                                <Play className="w-3.5 h-3.5 text-white fill-white drop-shadow-sm" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0">
                            <button
                              onClick={() => setPreviewModalCourse(course)}
                              className="font-bold text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-1 block text-left cursor-pointer"
                              title={course.title}
                            >
                              {course.title}
                            </button>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md">
                                {course.category?.name || 'Curriculum'}
                              </span>
                              <span className="text-[11px] text-slate-400 capitalize">
                                {course.course_level || 'Beginner'}
                              </span>
                              <span className="text-[11px] text-slate-400">•</span>
                              <span className="text-[11px] text-slate-400">
                                {course.sections?.length || 0} modules
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Students Enrolled */}
                      <td className="px-6 py-4 font-bold text-slate-900 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>{(course.students_count || 0).toLocaleString()}</span>
                          <span className="text-[11px] text-slate-400 font-normal">learners</span>
                        </div>
                      </td>

                      {/* Pricing / Gross */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-extrabold text-slate-900">
                              ${course.discount_price !== undefined ? course.discount_price : course.price}
                            </span>
                            {course.discount_price !== undefined && course.discount_price < course.price && (
                              <span className="text-[11px] text-slate-400 line-through">
                                ${course.price}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                            Gross: ${courseGross.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                          </p>
                        </div>
                      </td>

                      {/* Rating */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1 text-slate-900 font-bold">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>{Number(course.rating || 5.0).toFixed(1)}</span>
                          <span className="text-[11px] text-slate-400 font-normal">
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

                      {/* ============================================================== */}
                      {/* 🎯 ENHANCED ACTIONS DOCK (MATCHING IMAGE & DESIGN SYSTEM) */}
                      {/* ============================================================== */}
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 p-1 bg-slate-50/90 rounded-2xl border border-slate-200/80 shadow-2xs">
                          {/* 1. Preview Modal Button */}
                          <button
                            onClick={() => setPreviewModalCourse(course)}
                            className="p-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200/60 shadow-2xs transition-all hover:scale-105 active:scale-95 cursor-pointer group/act relative"
                            title="Quick Preview Course"
                          >
                            <Eye className="w-4 h-4 text-slate-600 group-hover/act:text-emerald-700 transition-colors" />
                          </button>

                          {/* 2. Curriculum Modal Button */}
                          <button
                            onClick={() => setCurriculumModalCourse(course)}
                            className="p-2 rounded-xl bg-teal-50/80 hover:bg-teal-100 text-teal-700 border border-teal-200/60 shadow-2xs transition-all hover:scale-105 active:scale-95 cursor-pointer group/act relative"
                            title="Inspect Curriculum & Modules"
                          >
                            <Layers className="w-4 h-4 text-teal-700 group-hover/act:text-teal-900 transition-colors" />
                          </button>

                          {/* 3. Quick Edit Modal Button */}
                          <button
                            onClick={() => openQuickEdit(course)}
                            className="p-2 rounded-xl bg-emerald-50/80 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/60 shadow-2xs transition-all hover:scale-105 active:scale-95 cursor-pointer group/act relative"
                            title="Quick Edit Course"
                          >
                            <Edit2 className="w-4 h-4 text-emerald-700 group-hover/act:text-emerald-900 transition-colors" />
                          </button>

                          {/* 4. Delete Confirmation Modal Button */}
                          <button
                            onClick={() => setDeleteModalCourse(course)}
                            disabled={deletingId === course.id}
                            className="p-2 rounded-xl bg-rose-50/80 hover:bg-rose-100 text-rose-600 border border-rose-200/60 shadow-2xs transition-all hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-50 group/act relative"
                            title="Delete Course Program"
                          >
                            <Trash2 className="w-4 h-4 text-rose-600 group-hover/act:text-rose-800 transition-colors" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* Rich Card Grid View */
          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedCourses.map((course) => {
              const courseGross = (course.students_count || 0) * (course.discount_price || course.price || 0);

              return (
                <div 
                  key={course.id}
                  className="rounded-3xl border border-slate-200/90 bg-white hover:border-emerald-300 hover:shadow-lg transition-all flex flex-col overflow-hidden group"
                >
                  {/* Media Thumbnail Container */}
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                    <img
                      src={course.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600'}
                      alt={course.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider backdrop-blur-md shadow-xs ${
                        course.status === 'published'
                          ? 'bg-emerald-900/80 text-emerald-200 border border-emerald-400/30'
                          : 'bg-amber-900/80 text-amber-200 border border-amber-400/30'
                      }`}>
                        {course.status || 'published'}
                      </span>
                    </div>

                    <div className="absolute top-3 right-3">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-900/80 text-white backdrop-blur-md border border-white/20">
                        {course.category?.name || 'General'}
                      </span>
                    </div>

                    {course.preview_video && (
                      <button
                        onClick={() => setPreviewModalCourse(course)}
                        className="absolute bottom-3 right-3 px-2.5 py-1 rounded-xl bg-slate-950/80 hover:bg-emerald-600 text-white text-[11px] font-bold backdrop-blur-md border border-white/20 flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-white" />
                        <span>Preview</span>
                      </button>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <button
                        onClick={() => setPreviewModalCourse(course)}
                        className="font-black text-slate-900 text-sm hover:text-emerald-700 transition-colors line-clamp-2 text-left cursor-pointer"
                      >
                        {course.title}
                      </button>
                      <p className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed">
                        {course.subtitle || course.description || 'Comprehensive curriculum program designed for modern learners.'}
                      </p>
                    </div>

                    {/* Micro Stats Grid */}
                    <div className="grid grid-cols-3 gap-2 py-2 border-y border-slate-100 text-center">
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Students</p>
                        <p className="text-xs font-bold text-slate-800 mt-0.5">
                          {(course.students_count || 0).toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Modules</p>
                        <p className="text-xs font-bold text-slate-800 mt-0.5">
                          {course.sections?.length || 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 uppercase font-semibold">Rating</p>
                        <p className="text-xs font-bold text-amber-600 mt-0.5 flex items-center justify-center gap-0.5">
                          <Star className="w-3 h-3 fill-amber-500" />
                          <span>{Number(course.rating || 5).toFixed(1)}</span>
                        </p>
                      </div>
                    </div>

                    {/* Price and Gross */}
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[11px] text-slate-400 font-medium">Pricing: </span>
                        <span className="text-sm font-extrabold text-slate-900">
                          ${course.discount_price !== undefined ? course.discount_price : course.price}
                        </span>
                        {course.discount_price !== undefined && course.discount_price < course.price && (
                          <span className="text-xs text-slate-400 line-through ml-1.5">
                            ${course.price}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded-md">
                        Gross: ${courseGross.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </span>
                    </div>

                    {/* Card Actions Footer Dock */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <button
                        onClick={() => openQuickEdit(course)}
                        className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs text-center shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Quick Edit</span>
                      </button>

                      {/* Action Dock */}
                      <div className="inline-flex items-center gap-1 p-1 bg-slate-50/90 rounded-2xl border border-slate-200/80">
                        <button
                          onClick={() => setPreviewModalCourse(course)}
                          className="p-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/60 shadow-2xs transition-all hover:scale-105 active:scale-95 cursor-pointer"
                          title="Preview Course"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-600" />
                        </button>

                        <button
                          onClick={() => setCurriculumModalCourse(course)}
                          className="p-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200/60 shadow-2xs transition-all hover:scale-105 active:scale-95 cursor-pointer"
                          title="Curriculum & Modules"
                        >
                          <Layers className="w-3.5 h-3.5 text-teal-700" />
                        </button>

                        <button
                          onClick={() => setDeleteModalCourse(course)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200/60 shadow-2xs transition-all hover:scale-105 active:scale-95 cursor-pointer"
                          title="Delete Course"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 10-Row Pagination Footer */}
        {filtered.length > 0 && (
          <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="text-slate-500 flex items-center gap-2">
              <span>
                Showing <span className="font-bold text-slate-900">{filtered.length > 0 ? (page - 1) * COURSES_PER_PAGE + 1 : 0}</span> to <span className="font-bold text-slate-900">{Math.min(page * COURSES_PER_PAGE, filtered.length)}</span> of <span className="font-bold text-slate-900">{filtered.length}</span> courses
              </span>
              <span className="inline-block px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700 font-bold text-[10px]">
                10 max / page
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage(p => Math.max(p - 1, 1))}
                disabled={page <= 1}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>

              {/* Page Numbers */}
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
                  <button
                    key={num}
                    onClick={() => setPage(num)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      page === num
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setPage(p => Math.min(p + 1, totalPages))}
                disabled={page >= totalPages}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* 👁️ MODAL 1: HIGH-POLISH COURSE QUICK PREVIEW MODAL */}
      {/* ============================================================== */}
      {previewDetailedCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
            
            {/* Header Banner */}
            <div className="relative bg-gradient-to-r from-slate-950 via-emerald-950 to-slate-900 text-white p-6 border-b border-emerald-900/40">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-400/30 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-emerald-400" />
                      <span>Live Course Preview</span>
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      previewDetailedCourse.status === 'published'
                        ? 'bg-emerald-500/30 text-emerald-200'
                        : 'bg-amber-500/30 text-amber-200'
                    }`}>
                      {previewDetailedCourse.status}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-slate-300 text-[10px] font-medium capitalize">
                      {previewDetailedCourse.course_level}
                    </span>
                  </div>
                  <h3 className="text-xl font-black text-white tracking-tight truncate">
                    {previewDetailedCourse.title}
                  </h3>
                </div>

                <button
                  onClick={() => setPreviewModalCourse(null)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Scrollable Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              
              {/* Media Player Showcase */}
              {previewDetailedCourse.preview_video ? (
                <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-inner">
                  <video
                    src={previewDetailedCourse.preview_video}
                    poster={previewDetailedCourse.thumbnail}
                    controls
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-800 flex items-center justify-center">
                  <img
                    src={previewDetailedCourse.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800'}
                    alt={previewDetailedCourse.title}
                    className="w-full h-full object-cover opacity-60"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent flex flex-col items-center justify-center p-4 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md text-emerald-400 flex items-center justify-center border border-white/20 mb-2">
                      <Video className="w-6 h-6" />
                    </div>
                    <p className="text-white font-bold text-sm">No Video Trailer Configured</p>
                    <p className="text-xs text-slate-400 mt-1">Displaying course thumbnail banner.</p>
                  </div>
                </div>
              )}

              {/* Course Telemetry Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Enrolled Students</span>
                  <p className="text-lg font-black text-slate-900 mt-0.5">
                    {(previewDetailedCourse.students_count || 0).toLocaleString()}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Modules & Lessons</span>
                  <p className="text-lg font-black text-slate-900 mt-0.5">
                    {previewDetailedCourse.sections?.length || 0} / {previewDetailedCourse.sections?.reduce((a, s) => a + (s.lessons?.length || 0), 0) || 0}
                  </p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Pricing</span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <p className="text-lg font-black text-slate-900">
                      ${previewDetailedCourse.discount_price !== undefined ? previewDetailedCourse.discount_price : previewDetailedCourse.price}
                    </p>
                    {previewDetailedCourse.discount_price !== undefined && previewDetailedCourse.discount_price < previewDetailedCourse.price && (
                      <span className="text-xs text-slate-400 line-through">
                        ${previewDetailedCourse.price}
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">Learner Rating</span>
                  <p className="text-lg font-black text-amber-600 mt-0.5 flex items-center gap-1">
                    <Star className="w-4 h-4 fill-amber-500" />
                    <span>{Number(previewDetailedCourse.rating || 5.0).toFixed(1)}</span>
                  </p>
                </div>
              </div>

              {/* Description & Overview */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Program Overview
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {previewDetailedCourse.description || previewDetailedCourse.subtitle || 'No detailed syllabus description provided yet for this course program.'}
                </p>
              </div>

              {/* Syllabus Snapshot */}
              {loadingPreviewCourse ? (
                <div className="p-4 text-center">
                  <Loader2 className="w-5 h-5 text-emerald-600 animate-spin mx-auto" />
                  <p className="text-xs text-slate-400 mt-2">Loading syllabus outline...</p>
                </div>
              ) : previewDetailedCourse.sections && previewDetailedCourse.sections.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Syllabus Modules Snapshot ({previewDetailedCourse.sections.length} Modules)
                  </h4>
                  <div className="space-y-2">
                    {previewDetailedCourse.sections.map((section, idx) => (
                      <div key={section.id || idx} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">
                            Module {idx + 1}: {section.title}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {section.lessons?.length || 0} Lessons
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <Link
                to={`/courses/${previewDetailedCourse.id}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-2 transition-colors shadow-2xs"
              >
                <ExternalLink className="w-4 h-4 text-slate-500" />
                <span>Open Public Page</span>
              </Link>

              <div className="flex items-center gap-2">
                <Link
                  to={`/staff/course-edit/${previewDetailedCourse.id}`}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-all"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Full Course Editor</span>
                </Link>

                <button
                  onClick={() => setPreviewModalCourse(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 📚 MODAL 2: CURRICULUM & MODULES INSPECTOR MODAL */}
      {/* ============================================================== */}
      {curriculumCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
            
            {/* Header */}
            <div className="p-6 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center border border-teal-200/60 shadow-xs">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight">
                    Curriculum Architecture
                  </h3>
                  <p className="text-xs text-slate-500 truncate max-w-md">
                    {curriculumCourse.title}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setCurriculumModalCourse(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Metrics Bar */}
            <div className="px-6 py-3 bg-teal-50/50 border-b border-teal-100/60 flex items-center justify-between text-xs">
              <div className="flex items-center gap-4">
                <span className="font-bold text-teal-900">
                  {curriculumSections.length} {curriculumSections.length === 1 ? 'Module' : 'Modules'}
                </span>
                <span className="text-teal-700">
                  {curriculumTotalLessons} Lectures / Lessons
                </span>
              </div>
              <span className="text-teal-800 font-semibold">
                Est. Video: {formatDuration(curriculumTotalDuration)}
              </span>
            </div>

            {/* Scrollable Curriculum List */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {loadingCurriculum ? (
                <div className="py-12 text-center space-y-3">
                  <Loader2 className="w-6 h-6 text-teal-600 animate-spin mx-auto" />
                  <p className="text-xs font-bold text-slate-500">Loading module structure and lessons...</p>
                </div>
              ) : curriculumSections.length === 0 ? (
                <div className="py-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <Layers className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800">No Curriculum Modules Configured</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    This course has no modules or lectures assigned. Use the lesson builder to structure your syllabus.
                  </p>
                  <div className="pt-2">
                    <Link
                      to="/staff/lessons"
                      className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-all shadow-xs"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Launch Lesson Builder</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {curriculumSections.map((section, sIdx) => (
                    <div 
                      key={section.id || sIdx}
                      className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs"
                    >
                      {/* Section Header */}
                      <div className="p-3.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-teal-100 text-teal-800 text-[11px] font-black flex items-center justify-center">
                            {sIdx + 1}
                          </span>
                          <span className="text-xs font-bold text-slate-900">
                            {section.title}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {section.lessons?.length || 0} Lessons
                        </span>
                      </div>

                      {/* Lessons List */}
                      {section.lessons && section.lessons.length > 0 ? (
                        <div className="divide-y divide-slate-100">
                          {section.lessons.map((lesson, lIdx) => (
                            <div 
                              key={lesson.id || lIdx}
                              className="px-4 py-2.5 flex items-center justify-between text-xs hover:bg-slate-50/60 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {lesson.lesson_type === 'video' ? (
                                  <Video className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                                ) : (
                                  <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                )}
                                <span className="text-slate-800 font-medium truncate">
                                  {lesson.title}
                                </span>
                                {lesson.is_preview && (
                                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200/60 shrink-0">
                                    Preview
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-3 shrink-0 ml-3">
                                {lesson.video_url ? (
                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                                    <Play className="w-2.5 h-2.5 fill-emerald-600" />
                                    <span>Video Ready</span>
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400">No media</span>
                                )}
                                <span className="text-[11px] text-slate-400 font-mono">
                                  {formatDuration(lesson.duration_seconds)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-3 text-center text-xs text-slate-400 italic">
                          No lessons inside this module yet.
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
              <Link
                to="/staff/lessons"
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors flex items-center gap-1.5 shadow-2xs"
              >
                <Layers className="w-3.5 h-3.5 text-teal-600" />
                <span>Open Lesson Builder</span>
              </Link>

              <div className="flex items-center gap-2">
                <Link
                  to={`/staff/course-edit/${curriculumCourse.id}`}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Edit in Studio</span>
                </Link>

                <button
                  onClick={() => setCurriculumModalCourse(null)}
                  className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ✏️ MODAL 3: INLINE QUICK EDIT COURSE MODAL */}
      {/* ============================================================== */}
      {quickEditCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-200">
            
            {/* Header */}
            <div className="p-6 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200/60 shadow-xs">
                  <Edit2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight">
                    Quick Edit Course Program
                  </h3>
                  <p className="text-xs text-slate-500">
                    Update key metadata and pricing without leaving this page.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setQuickEditCourse(null)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveQuickEdit} className="p-6 overflow-y-auto space-y-4 flex-1 text-xs">
              
              {/* Title */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Course Title *</label>
                <input
                  type="text"
                  required
                  value={quickEditForm.title}
                  onChange={(e) => setQuickEditForm({ ...quickEditForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-hidden font-medium"
                />
              </div>

              {/* Subtitle */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subtitle / Headline</label>
                <input
                  type="text"
                  value={quickEditForm.subtitle}
                  onChange={(e) => setQuickEditForm({ ...quickEditForm, subtitle: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-hidden font-medium"
                  placeholder="Short engaging hook for learners..."
                />
              </div>

              {/* Category & Level 2-Column Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={quickEditForm.categoryId || ''}
                    onChange={(e) => setQuickEditForm({ ...quickEditForm, categoryId: e.target.value ? Number(e.target.value) : undefined })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-hidden font-medium bg-white"
                  >
                    <option value="">Select Category...</option>
                    {categories.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Difficulty Level</label>
                  <select
                    value={quickEditForm.level}
                    onChange={(e) => setQuickEditForm({ ...quickEditForm, level: e.target.value as CourseLevel })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-hidden font-medium bg-white capitalize"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                    <option value="all_levels">All Levels</option>
                  </select>
                </div>
              </div>

              {/* Price & Discount Price 2-Column Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Base Price ($)</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={quickEditForm.price}
                      onChange={(e) => setQuickEditForm({ ...quickEditForm, price: parseFloat(e.target.value) || 0 })}
                      className="w-full pl-7 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-hidden font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Discount Price ($) Optional</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={quickEditForm.discountPrice !== undefined ? quickEditForm.discountPrice : ''}
                      onChange={(e) => setQuickEditForm({ 
                        ...quickEditForm, 
                        discountPrice: e.target.value !== '' ? parseFloat(e.target.value) : undefined 
                      })}
                      className="w-full pl-7 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-900 text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-hidden font-medium"
                      placeholder="Leave blank for none"
                    />
                  </div>
                </div>
              </div>

              {/* Status Toggle Pills */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Publishing Status</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickEditForm({ ...quickEditForm, status: 'published' })}
                    className={`py-2 px-3 rounded-xl border font-bold text-xs transition-all cursor-pointer ${
                      quickEditForm.status === 'published'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Published
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickEditForm({ ...quickEditForm, status: 'draft' })}
                    className={`py-2 px-3 rounded-xl border font-bold text-xs transition-all cursor-pointer ${
                      quickEditForm.status === 'draft'
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickEditForm({ ...quickEditForm, status: 'archived' })}
                    className={`py-2 px-3 rounded-xl border font-bold text-xs transition-all cursor-pointer ${
                      quickEditForm.status === 'archived'
                        ? 'bg-slate-800 text-white border-slate-800 shadow-xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Archived
                  </button>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <Link
                  to={`/staff/course-edit/${quickEditCourse.id}`}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                >
                  <span>Full Course Editor Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickEditCourse(null)}
                    disabled={savingQuickEdit}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={savingQuickEdit}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {savingQuickEdit ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Save Changes</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 🗑️ MODAL 4: ENHANCED DANGER CONFIRMATION MODAL */}
      {/* ============================================================== */}
      {deleteModalCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95 duration-200">
            
            {/* Danger Icon Badge */}
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200/60 flex items-center justify-center shrink-0 shadow-xs">
                <Trash2 className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 tracking-tight">
                  Delete Course Program?
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  This action is permanent and cannot be undone.
                </p>
              </div>
            </div>

            {/* Course Snapshot Card */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
              <img
                src={deleteModalCourse.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=300'}
                alt={deleteModalCourse.title}
                className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-200"
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold text-slate-900 truncate">
                  {deleteModalCourse.title}
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {deleteModalCourse.category?.name || 'Curriculum'} • {deleteModalCourse.course_level}
                </p>
                <p className="text-[11px] font-bold text-emerald-700 mt-0.5">
                  ${deleteModalCourse.price || 0}
                </p>
              </div>
            </div>

            {/* Caution alert if students enrolled */}
            {(deleteModalCourse.students_count || 0) > 0 ? (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Active Learners Enrolled</p>
                  <p className="text-amber-800 text-[11px] mt-0.5 leading-relaxed">
                    <span className="font-bold">{deleteModalCourse.students_count} students</span> are currently enrolled in this program. 
                    Deleting this course will revoke learner access and purge all grading/progress records.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Modules to be deleted:</span>
                  <span className="font-bold text-slate-900">{deleteModalCourse.sections?.length || 0} modules</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status:</span>
                  <span className="font-bold text-slate-900 capitalize">{deleteModalCourse.status}</span>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setDeleteModalCourse(null)}
                disabled={deletingId !== null}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Keep Course
              </button>

              <button
                onClick={confirmDelete}
                disabled={deletingId !== null}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:scale-95 text-white text-xs font-bold shadow-md shadow-rose-600/30 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                {deletingId ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting Course...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirm Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
