import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { 
  BookOpen, 
  Search, 
  AlertCircle,
  Check, 
  X, 
  Eye, 
  Clock, 
  Users, 
  Star, 
  CheckCircle, 
  XCircle,
  Plus, 
  Video, 
  Mail, 
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Layers
} from 'lucide-react';
import { api } from '../../../services/api';
import { Course, CoursesPageStats, User } from '../../../types';
import { useAuth } from '../../../context/AuthContext';
import { StaffCourseCreate, StaffLessons } from '../../staff';

import { AdminSectionHeader } from '../../../components/admin';

function extractYouTubeEmbedUrl(rawUrl?: string | null): string | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

function resolveCourseThumbnail(course: Course): string | null {
  if (course.thumbnail && course.thumbnail.trim()) {
    return course.thumbnail.trim();
  }
  const candidates: string[] = [];
  if (course.preview_video) candidates.push(course.preview_video);
  for (const sec of course.sections || []) {
    for (const les of sec.lessons || []) {
      const url = les.video_url || (les as { content_url?: string }).content_url;
      if (url) candidates.push(url);
    }
  }
  for (const raw of candidates) {
    const match = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (match) return `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg`;
  }
  return null;
}

const CourseThumbnail: React.FC<{ course: Course; className: string; iconClassName?: string }> = ({
  course,
  className,
  iconClassName = 'h-4 w-4 text-slate-400',
}) => {
  const [failed, setFailed] = useState(false);
  const src = failed ? null : resolveCourseThumbnail(course);
  if (src) {
    return (
      <img
        src={src}
        alt={course.title}
        onError={() => setFailed(true)}
        className={`${className} object-cover shrink-0 border border-slate-200`}
      />
    );
  }
  return (
    <div className={`${className} bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200`}>
      <BookOpen className={iconClassName} aria-hidden="true" />
    </div>
  );
};

type CourseTool = 'create' | 'lessons' | null;

export const AdminCourses: React.FC<{ readOnly?: boolean }> = ({ readOnly = false }) => {
  const { user: currentUser, role } = useAuth();
  const isReadOnly = readOnly || role === 'staff';
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTool, setActiveTool] = useState<CourseTool>(() => {
    const action = searchParams.get('action');
    if (action === 'create' || action === 'lessons') return action;
    const legacyTab = searchParams.get('tab');
    return legacyTab === 'create' || legacyTab === 'lessons' ? legacyTab : null;
  });
  const [actionsTarget, setActionsTarget] = useState<HTMLElement | null>(null);
  const toolDialogRef = React.useRef<HTMLDivElement | null>(null);
  const returnFocusRef = React.useRef<HTMLElement | null>(null);
  const closeToolRef = React.useRef<() => void>(() => undefined);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [approvalSavingId, setApprovalSavingId] = useState<number | null>(null);
  const [actionMessage, setActionMessage] = useState('');
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => (searchParams.get('search') || '').trim());
  const [statusFilter, setStatusFilter] = useState(() => {
    const status = searchParams.get('status');
    return status && ['published', 'draft'].includes(status) ? status : 'all';
  });
  const [approvalFilter, setApprovalFilter] = useState(() => {
    const approval = searchParams.get('approval');
    return approval && ['approved', 'pending', 'rejected'].includes(approval) ? approval : 'all';
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [stats, setStats] = useState<CoursesPageStats>({
    total_courses: 0,
    published_count: 0,
    pending_count: 0,
    total_enrollments: 0,
    avg_rating: 0,
    verified_reviews_count: 0,
  });

  const closeTool = () => {
    setActiveTool(null);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('action');
    if (nextParams.get('tab') === 'create' || nextParams.get('tab') === 'lessons') {
      nextParams.set('tab', 'courses');
    }
    setSearchParams(nextParams, { replace: true });
  };
  closeToolRef.current = closeTool;

  const openTool = (tool: Exclude<CourseTool, null>) => {
    setActiveTool(tool);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('action', tool);
    setSearchParams(nextParams, { replace: true });
  };

  const [inspectCourse, setInspectCourse] = useState<Course | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [inspectVideoUrl, setInspectVideoUrl] = useState<string>('');

  const [assignCourse, setAssignCourse] = useState<Course | null>(null);
  const [assignMode, setAssignMode] = useState<'existing' | 'new'>('existing');
  const [assignStudents, setAssignStudents] = useState<User[]>([]);
  const [assignEnrolledIds, setAssignEnrolledIds] = useState<number[]>([]);
  const [selectedAssignStudentId, setSelectedAssignStudentId] = useState<number>(0);
  const [newAssignStudent, setNewAssignStudent] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignSaving, setAssignSaving] = useState(false);
  const [assignError, setAssignError] = useState<string>('');
  const [assignBanner, setAssignBanner] = useState<string>('');

  const openAssignModal = async (course: Course) => {
    setAssignCourse(course);
    setAssignMode('existing');
    setAssignLoading(true);
    setAssignError('');
    setSelectedAssignStudentId(0);
    setNewAssignStudent({ first_name: '', last_name: '', email: '', phone: '', password: '' });
    try {
      const [userPage, enrollments] = await Promise.all([
        api.getUsersPaginated({ page: 1, page_size: 100, role: 'student' }),
        api.getEnrollments({ course_id: course.id }).catch(() => []),
      ]);
      const studentList = (userPage.results || []).filter(
        (u) => !u.is_superuser && !u.is_staff && String(u.role || 'student').toLowerCase() === 'student'
      );
      const enrolledIds = enrollments
        .filter((e) => e.status !== 'cancelled')
        .map((e) => (typeof e.student === 'object' ? (e.student as User)?.id : Number(e.student)))
        .filter((id): id is number => Boolean(id));
      setAssignStudents(studentList);
      setAssignEnrolledIds(enrolledIds);
      const firstAvailable = studentList.find((s) => !enrolledIds.includes(s.id));
      setSelectedAssignStudentId(firstAvailable ? firstAvailable.id : 0);
      if (studentList.length === 0) {
        setAssignMode('new');
      }
    } catch {
      setAssignError('Failed to load students.');
    } finally {
      setAssignLoading(false);
    }
  };

  const handleAssignStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignCourse) return;
    setAssignSaving(true);
    setAssignError('');
    try {
      let targetStudentId = selectedAssignStudentId;
      let studentLabel = 'Student';

      if (assignMode === 'new') {
        const email = newAssignStudent.email.trim().toLowerCase();
        const firstName = newAssignStudent.first_name.trim();
        if (!email || !firstName) {
          setAssignError('First name and email are required.');
          setAssignSaving(false);
          return;
        }
        const username = email.split('@')[0].replace(/[^a-zA-Z0-9_.-]/g, '') || 'student';
        const createdUser = await api.createUser({
          email,
          username,
          first_name: firstName,
          last_name: newAssignStudent.last_name.trim(),
          phone: newAssignStudent.phone.trim(),
          password: newAssignStudent.password || undefined,
          role: 'student',
        });
        if (!createdUser) {
          setAssignError('Could not create student. Check if the email already exists.');
          setAssignSaving(false);
          return;
        }
        targetStudentId = createdUser.id;
        studentLabel = `${createdUser.first_name || ''} ${createdUser.last_name || ''}`.trim() || createdUser.email;
      } else {
        if (!targetStudentId) {
          setAssignSaving(false);
          return;
        }
        const assignedStudent = assignStudents.find((s) => s.id === targetStudentId);
        studentLabel = assignedStudent
          ? `${assignedStudent.first_name || ''} ${assignedStudent.last_name || ''}`.trim() || assignedStudent.email
          : 'Student';
      }

      const created = await api.enroll(assignCourse.id, targetStudentId);
      if (!created) {
        setAssignError('Unable to assign student to this course.');
        return;
      }
      setAssignBanner(`${studentLabel} assigned to ${assignCourse.title}.`);
      setTimeout(() => setAssignBanner(''), 4000);
      setAssignCourse(null);
      setReloadKey((k) => k + 1);
    } catch {
      setAssignError('Failed to assign student to course.');
    } finally {
      setAssignSaving(false);
    }
  };

  const closeInspectCourse = () => {
    setInspectCourse(null);
    setInspectVideoUrl('');
    setInspectLoading(false);
  };

  const openInspectCourse = async (course: Course) => {
    setInspectCourse(course);
    const pickInitialVideo = (c: Course): string => {
      if (c.preview_video) return c.preview_video;
      for (const sec of c.sections || []) {
        for (const les of sec.lessons || []) {
          const url = les.video_url || (les as { content_url?: string }).content_url;
          if (url) return url;
        }
      }
      return '';
    };
    setInspectVideoUrl(pickInitialVideo(course));
    setInspectLoading(true);
    try {
      const fresh = await api.getCourseById(course.id);
      if (fresh) {
        setInspectCourse(fresh);
        const freshVideo = pickInitialVideo(fresh);
        if (freshVideo) setInspectVideoUrl(freshVideo);
      }
    } finally {
      setInspectLoading(false);
    }
  };

  useEffect(() => {
    setActionsTarget(document.getElementById('workspace-actions-courses'));
  }, []);

  // Keep modal tool and header search query in sync when navigating via query params while mounted.
  useEffect(() => {
    const action = searchParams.get('action');
    const legacyTab = searchParams.get('tab');
    const nextTool: CourseTool =
      action === 'create' || action === 'lessons'
        ? action
        : legacyTab === 'create' || legacyTab === 'lessons'
          ? legacyTab
          : null;
    if (nextTool) {
      setActiveTool(nextTool);
    }
    const urlSearch = searchParams.get('search');
    if (urlSearch !== null) {
      setSearch(urlSearch);
      setDebouncedSearch(urlSearch.trim());
      setCurrentPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!activeTool) return;
    const dialog = toolDialogRef.current;
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const getFocusable = () => dialog?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) ?? [];
    dialog?.focus();

    const handleKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeToolRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const elements = getFocusable();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!first || !last) {
        event.preventDefault();
        dialog.focus();
      } else if (!dialog.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeys);
    return () => {
      document.removeEventListener('keydown', handleKeys);
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
      returnFocusRef.current = null;
    };
  }, [activeTool]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const data = await api.getCoursesPaginated({
          page: currentPage,
          page_size: itemsPerPage,
          search: debouncedSearch,
          approval_status: approvalFilter,
          status: statusFilter,
          include_stats: true,
        });
        if (!active) return;
        const nextTotalPages = Math.max(1, Math.ceil(data.count / itemsPerPage));
        if (currentPage > nextTotalPages && data.count > 0) {
          setCurrentPage(nextTotalPages);
          return;
        }
        setCourses(data.results);
        setTotalCount(data.count);
        if (data.stats) {
          setStats(data.stats);
        }
      } catch {
        if (!active) return;
        setCourses([]);
        setTotalCount(0);
        setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [currentPage, itemsPerPage, debouncedSearch, approvalFilter, statusFilter, reloadKey]);

  const handleUpdateApproval = async (courseId: number, status: 'approved' | 'rejected') => {
    setApprovalSavingId(courseId);
    setActionMessage('');
    try {
      await api.updateCourse(courseId, { approval_status: status });
      const currentStaffName = currentUser
        ? (`${currentUser.first_name || ''} ${currentUser.last_name || ''}`.trim() || currentUser.username || currentUser.email)
        : '';
      const currentStaffEmail = currentUser?.email || '';

      setCourses(prev => prev.map(c => c.id === courseId ? {
        ...c,
        approval_status: status,
        updated_by_name: currentStaffName,
        updated_by_email: currentStaffEmail,
        updated_at: new Date().toISOString()
      } : c));
      setActionMessage(`Course ${status}.`);
      setReloadKey((k) => k + 1);
    } catch {
      setActionMessage(`Could not ${status === 'approved' ? 'approve' : 'reject'} this course. Try again.`);
    } finally {
      setApprovalSavingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startItem = totalCount === 0 ? 0 : (safeCurrentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min((safeCurrentPage - 1) * itemsPerPage + courses.length, totalCount);

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      {/* Header */}
      <AdminSectionHeader
        eyebrow="Curriculum governance"
        title="Course catalog & moderation"
        description="Audit instructor submissions, track staff updates, and approve public catalog listings."
      />

      {!isReadOnly && actionsTarget && createPortal(<div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => openTool('create')}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:text-sm"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Create course
          </button>
          <button
            type="button"
            onClick={() => openTool('lessons')}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:text-sm"
          >
            <Layers aria-hidden="true" className="h-4 w-4" />
            Manage lessons
          </button>
        </div>, actionsTarget)}

      {actionMessage && (
        <p role="status" aria-live="polite" className={`-mt-3 text-sm ${actionMessage.startsWith('Could not') ? 'text-rose-700' : 'text-emerald-700'}`}>
          {actionMessage}
        </p>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-3.5 sm:p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs min-w-0">
          <span className="text-[11px] sm:text-xs text-slate-500">Total Courses</span>
          <p className="text-xl sm:text-2xl font-black text-slate-900 mt-1">{stats.total_courses}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {stats.published_count} Published
          </span>
        </div>
        <div className="p-3.5 sm:p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs min-w-0">
          <span className="text-[11px] sm:text-xs text-slate-500">Pending QA Review</span>
          <p className="text-xl sm:text-2xl font-black text-amber-600 mt-1">
            {stats.pending_count}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Awaiting syllabus audit</span>
        </div>
        <div className="p-3.5 sm:p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs min-w-0">
          <span className="text-[11px] sm:text-xs text-slate-500">Total Enrollments</span>
          <p className="text-xl sm:text-2xl font-black text-teal-700 mt-1">
            {stats.total_enrollments.toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Across all active batches</span>
        </div>
        <div className="p-3.5 sm:p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs min-w-0">
          <span className="text-[11px] sm:text-xs text-slate-500">Avg Program Rating</span>
          <p className="text-xl sm:text-2xl font-black text-purple-600 mt-1 flex items-center gap-1">
            <span>{Number(stats.avg_rating || 0).toFixed(2)}</span>
            <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
            {stats.verified_reviews_count.toLocaleString()} verified reviews
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full lg:w-80 relative">
          <label htmlFor="admin-course-search" className="sr-only">Search courses</label>
          <input aria-label="Search title, instructor, staff, category"
            id="admin-course-search"
            type="search"
            placeholder="Search title, instructor, staff, category..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5 min-w-0">
            <label htmlFor="admin-course-approval-filter" className="text-[11px] sm:text-xs text-slate-500 font-semibold sm:font-medium shrink-0">Review:</label>
            <select
              id="admin-course-approval-filter"
              value={approvalFilter}
              onChange={(e) => {
                const nextApproval = e.target.value;
                setApprovalFilter(nextApproval);
                const nextParams = new URLSearchParams(searchParams);
                if (nextApproval === 'all') nextParams.delete('approval');
                else nextParams.set('approval', nextApproval);
                setSearchParams(nextParams, { replace: true });
                setCurrentPage(1);
              }}
              className="w-full sm:w-auto text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 sm:px-3 py-2 sm:py-1.5 font-semibold text-slate-700 outline-none"
            >
              <option value="all">All Approvals</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending QA</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5 min-w-0">
            <label htmlFor="admin-course-status-filter" className="text-[11px] sm:text-xs text-slate-500 font-semibold sm:font-medium shrink-0">Status:</label>
            <select
              id="admin-course-status-filter"
              value={statusFilter}
              onChange={(e) => {
                const nextStatus = e.target.value;
                setStatusFilter(nextStatus);
                const nextParams = new URLSearchParams(searchParams);
                if (nextStatus === 'all') nextParams.delete('status');
                else nextParams.set('status', nextStatus);
                setSearchParams(nextParams, { replace: true });
                setCurrentPage(1);
              }}
              className="w-full sm:w-auto text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 sm:px-3 py-2 sm:py-1.5 font-semibold text-slate-700 outline-none"
            >
              <option value="all">All States</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>
      </div>

      {/* Course Table */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500" role="status" aria-live="polite">Loading platform courses...</div>
        ) : loadError ? (
          <div className="p-8 sm:p-12 text-center">
            <AlertCircle aria-hidden="true" className="mx-auto mb-2 h-9 w-9 text-rose-500" />
            <p className="text-sm font-semibold text-slate-800">Courses could not be loaded</p>
            <p className="mt-1 text-xs text-slate-500">Check your connection and try again.</p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              Retry
            </button>
          </div>
        ) : courses.length === 0 ? (
          <div className="p-10 sm:p-12 text-center text-slate-400">
            <BookOpen className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">{debouncedSearch || approvalFilter !== 'all' || statusFilter !== 'all' ? 'No courses match these filters' : 'No courses yet'}</p>
            {(debouncedSearch || approvalFilter !== 'all' || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDebouncedSearch('');
                  setApprovalFilter('all');
                  setStatusFilter('all');
                  const nextParams = new URLSearchParams(searchParams);
                  nextParams.delete('approval');
                  nextParams.delete('status');
                  setSearchParams(nextParams, { replace: true });
                }}
                className="mt-3 text-sm font-semibold text-teal-800 underline decoration-teal-300 underline-offset-2 hover:text-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div>
            {/* Mobile Cards */}
            <div className="space-y-3 p-3 xl:hidden">
              {courses.map((course) => (
                <article key={course.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
                  <div className="flex items-start gap-3">
                    <CourseThumbnail course={course} className="h-12 w-16 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => openInspectCourse(course)}
                        className="line-clamp-2 text-left text-sm font-bold text-slate-900 hover:text-teal-700 cursor-pointer"
                      >
                        {course.title}
                      </button>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {course.instructor_name} &bull; {course.category?.name || 'General'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">
                      {course.students_count} students{course.rating > 0 ? ` · ${course.rating} ★` : ''}
                    </span>
                    {course.approval_status === 'approved' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle className="h-3 w-3" aria-hidden="true" /> Approved
                      </span>
                    )}
                    {course.approval_status === 'pending' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                        <Clock className="h-3 w-3" aria-hidden="true" /> Pending Review
                      </span>
                    )}
                    {course.approval_status === 'rejected' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                        <XCircle className="h-3 w-3" aria-hidden="true" /> Rejected
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {!isReadOnly && (
                      <Link
                        to={`/admin/course-edit/${course.id}`}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-teal-50 px-3 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <Video className="h-3.5 w-3.5" aria-hidden="true" /> Videos
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => openAssignModal(course)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-teal-50 px-3 text-xs font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
                    >
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" /> Assign Student
                    </button>
                    <button
                      type="button"
                      onClick={() => openInspectCourse(course)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Inspect
                    </button>
                    {!isReadOnly && course.approval_status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateApproval(course.id, 'approved')}
                        disabled={approvalSavingId === course.id}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> Approve
                      </button>
                    )}
                    {!isReadOnly && course.approval_status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateApproval(course.id, 'rejected')}
                        disabled={approvalSavingId === course.id}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-rose-50 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" /> Reject
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto xl:block">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-4 sm:px-6 py-3.5 whitespace-nowrap">Course Program</th>
                  <th className="px-4 sm:px-6 py-3.5 whitespace-nowrap">Instructor</th>
                  <th className="px-4 sm:px-6 py-3.5 whitespace-nowrap">Category & Tier</th>
                  <th className="px-4 sm:px-6 py-3.5 whitespace-nowrap">Created By</th>
                  <th className="px-4 sm:px-6 py-3.5 whitespace-nowrap">QA Status</th>
                  <th className="px-4 sm:px-6 py-3.5 text-right whitespace-nowrap">Moderation Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {courses.map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 sm:px-6 py-3.5 sm:py-4 align-middle">
                      <div className="flex items-center gap-3 min-w-[220px] max-w-xs">
                        <CourseThumbnail course={course} className="w-14 h-9 rounded-lg shadow-2xs" />
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => openInspectCourse(course)}
                            className="font-bold text-slate-900 hover:text-teal-700 transition-colors line-clamp-1 block text-left cursor-pointer"
                          >
                            {course.title}
                          </button>
                          <p className="text-[11px] text-slate-400 font-normal mt-0.5 whitespace-nowrap">
                            {course.students_count} students • {course.rating} ★
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 sm:px-6 py-3.5 sm:py-4 align-middle">
                      <div className="flex items-center gap-2 min-w-[160px]">
                        {course.instructor_avatar ? (
                          <img
                            src={course.instructor_avatar}
                            alt={course.instructor_name}
                            className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-teal-50 border border-teal-200 text-teal-800 flex items-center justify-center text-[10px] font-bold shrink-0">
                            {(course.instructor_name || 'I').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="font-bold text-slate-800 block truncate max-w-[150px]">{course.instructor_name}</span>
                          {course.instructor_email && (
                            <span className="text-[10px] text-slate-400 block truncate max-w-[150px]">{course.instructor_email}</span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 sm:px-6 py-3.5 sm:py-4 align-middle whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 whitespace-nowrap">
                        {course.category?.name || 'General'}
                      </span>
                    </td>

                    <td className="px-4 sm:px-6 py-3.5 sm:py-4 align-middle">
                      <div className="flex flex-col gap-1 min-w-[160px]">
                        <span className="font-bold text-slate-900 leading-tight truncate max-w-[160px]">
                          {course.created_by_name || course.instructor_name || 'Administrator'}
                        </span>
                        {(course.created_by_email || course.instructor_email) && (
                          <span className="text-[11px] text-slate-500 font-normal truncate max-w-[175px]">
                            {course.created_by_email || course.instructor_email}
                          </span>
                        )}
                        {course.created_at && (
                          <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                            {new Date(course.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        )}
                      </div>
                    </td>


                    <td className="px-4 sm:px-6 py-3.5 sm:py-4 align-middle whitespace-nowrap">
                      {course.approval_status === 'approved' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200 whitespace-nowrap">
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Approved</span>
                        </span>
                      )}
                      {course.approval_status === 'pending' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200 whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Pending Review</span>
                        </span>
                      )}
                      {course.approval_status === 'rejected' && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold border border-rose-200 whitespace-nowrap">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Rejected</span>
                        </span>
                      )}
                    </td>

                    <td className="px-4 sm:px-6 py-3.5 sm:py-4 text-right align-middle whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        {!isReadOnly && (
                          <Link
                            to={`/admin/course-edit/${course.id}`}
                            className="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                            title="Edit Course & Upload Videos"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>Edit & Upload Videos</span>
                          </Link>
                        )}

                        <button
                          type="button"
                          onClick={() => openAssignModal(course)}
                          className="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                          title="Assign Student to Course"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Assign Student</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openInspectCourse(course)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                          title="Inspect Course Details & Videos"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>

                        {!isReadOnly && course.approval_status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateApproval(course.id, 'approved')}
                            disabled={approvalSavingId === course.id}
                            aria-label={`Approve ${course.title}`}
                            aria-busy={approvalSavingId === course.id}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{approvalSavingId === course.id ? 'Saving…' : 'Approve'}</span>
                          </button>
                        )}

                        {!isReadOnly && course.approval_status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateApproval(course.id, 'rejected')}
                            disabled={approvalSavingId === course.id}
                            aria-label={`Reject ${course.title}`}
                            aria-busy={approvalSavingId === course.id}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>{approvalSavingId === course.id ? 'Saving…' : 'Reject'}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        )}

        {!loading && totalCount > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 py-4 border-t border-slate-200 bg-slate-50/50">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-slate-500 font-medium">
              <span>Show</span>
              <select
                aria-label="Rows per page"
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-bold text-slate-700 outline-none text-xs"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              <span>rows per page</span>
              <span className="text-slate-300">|</span>
              <span>
                Showing <strong className="text-slate-900">{startItem}-{endItem}</strong> of <strong className="text-slate-900">{totalCount}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))}
                disabled={safeCurrentPage <= 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-teal-50 disabled:opacity-40 disabled:hover:bg-white text-xs font-bold text-slate-700 flex items-center gap-1 shadow-2xs cursor-pointer disabled:cursor-not-allowed transition-all"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              <div className="flex items-center gap-1 px-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const startPage = totalPages > 5
                    ? Math.max(1, Math.min(safeCurrentPage - 2, totalPages - 4))
                    : 1;
                  const pageNum = startPage + i;
                  return (
                    <button
                      type="button"
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        safeCurrentPage === pageNum
                          ? 'bg-teal-700 text-white shadow-2xs'
                          : 'bg-white hover:bg-teal-50 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setCurrentPage(Math.min(totalPages, safeCurrentPage + 1))}
                disabled={safeCurrentPage >= totalPages}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-teal-50 disabled:opacity-40 disabled:hover:bg-white text-xs font-bold text-slate-700 flex items-center gap-1 shadow-2xs cursor-pointer disabled:cursor-not-allowed transition-all"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {activeTool && createPortal((
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-2 backdrop-blur-sm sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeTool();
          }}
        >
          <div
            ref={toolDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-tool-dialog-title"
            aria-describedby="course-tool-dialog-description"
            tabIndex={-1}
            className="flex max-h-[min(94dvh,900px)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none sm:rounded-3xl"
          >
            <header className="sticky top-0 z-20 flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
              <div className="min-w-0">
                <h2 id="course-tool-dialog-title" className="truncate text-base font-bold text-slate-900 sm:text-lg">
                  {activeTool === 'create' ? 'Create a course' : 'Manage course lessons'}
                </h2>
                <p id="course-tool-dialog-description" className="mt-0.5 text-xs text-slate-500">
                  {activeTool === 'create' ? 'Build the course details and curriculum.' : 'Choose a course to organize its modules and lessons.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeTool}
                aria-label="Close course tool"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-slate-50/70 px-3 py-4 sm:px-6 sm:py-6">
              {activeTool === 'create' ? (
                <StaffCourseCreate
                  onClose={closeTool}
                  onCreated={() => {
                    closeTool();
                    setCurrentPage(1);
                    setReloadKey((key) => key + 1);
                  }}
                />
              ) : (
                <StaffLessons />
              )}
            </div>
          </div>
        </div>
      ), document.body)}

      {inspectCourse && createPortal((
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-sm sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeInspectCourse();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="inspect-course-title"
            className="flex max-h-[min(92dvh,860px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
          >
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                    {inspectCourse.category?.name || 'General'}
                  </span>
                  {inspectCourse.approval_status === 'approved' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                      <CheckCircle className="h-3 w-3" /> Approved
                    </span>
                  )}
                  {inspectCourse.approval_status === 'pending' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                      <Clock className="h-3 w-3" /> Pending Review
                    </span>
                  )}
                  {inspectCourse.approval_status === 'rejected' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                      <XCircle className="h-3 w-3" /> Rejected
                    </span>
                  )}
                </div>
                <h2 id="inspect-course-title" className="mt-1 truncate text-lg font-bold text-slate-900">
                  {inspectCourse.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeInspectCourse}
                aria-label="Close course inspection"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/70 p-4 sm:p-6 space-y-5">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm">
                {(() => {
                  const ytEmbed = extractYouTubeEmbedUrl(inspectVideoUrl);
                  if (ytEmbed) {
                    return (
                      <iframe
                        src={ytEmbed}
                        title={inspectCourse.title}
                        className="aspect-video w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    );
                  }
                  if (inspectVideoUrl) {
                    return (
                      <video
                        key={inspectVideoUrl}
                        src={inspectVideoUrl}
                        controls
                        className="aspect-video w-full bg-black"
                      />
                    );
                  }
                  const thumb = resolveCourseThumbnail(inspectCourse);
                  return thumb ? (
                    <img src={thumb} alt={inspectCourse.title} className="aspect-video w-full object-cover" />
                  ) : (
                    <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 text-slate-400">
                      <Video className="h-8 w-8" />
                      <span className="text-xs font-medium">No trailer or lesson video attached yet</span>
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Instructor</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {inspectCourse.updated_by_name || inspectCourse.instructor_name || 'Administrator'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Enrollments</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">{inspectCourse.students_count} students</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Price / Access</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {inspectCourse.price > 0 ? `$${inspectCourse.price}` : 'Free'}
                  </p>
                </div>
              </div>

              {(inspectCourse.subtitle || inspectCourse.description) && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Description</h3>
                  {inspectCourse.subtitle && (
                    <p className="mt-1.5 text-sm font-semibold text-slate-800">{inspectCourse.subtitle}</p>
                  )}
                  {inspectCourse.description && (
                    <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                      {inspectCourse.description}
                    </p>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Curriculum ({(inspectCourse.sections || []).length} modules)
                  </h3>
                  {inspectLoading && <span className="text-xs text-slate-400">Refreshing…</span>}
                </div>
                {(inspectCourse.sections || []).length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No modules or lessons added yet.</p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {(inspectCourse.sections || []).map((sec, sIdx) => (
                      <div key={sec.id || sIdx} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                        <p className="text-xs font-bold text-slate-900">
                          Module {sIdx + 1}: {sec.title}
                        </p>
                        <div className="mt-2 space-y-1.5">
                          {(sec.lessons || []).map((les, lIdx) => {
                            const url = les.video_url || (les as { content_url?: string }).content_url || '';
                            const isPlaying = Boolean(url && url === inspectVideoUrl);
                            return (
                              <div
                                key={les.id || lIdx}
                                className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs border border-slate-200/70"
                              >
                                <span className="truncate font-medium text-slate-700">
                                  {lIdx + 1}. {les.title}
                                </span>
                                {url ? (
                                  <button
                                    type="button"
                                    onClick={() => setInspectVideoUrl(url)}
                                    className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                                      isPlaying
                                        ? 'bg-teal-700 text-white'
                                        : 'bg-teal-50 text-teal-800 hover:bg-teal-100'
                                    }`}
                                  >
                                    {isPlaying ? 'Playing' : 'Play Video'}
                                  </button>
                                ) : (
                                  <span className="shrink-0 text-[11px] text-slate-400">No media</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-2">
                {!isReadOnly && (
                  <Link
                    to={`/admin/course-edit/${inspectCourse.id}`}
                    onClick={closeInspectCourse}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    <Video className="h-3.5 w-3.5" /> Edit & Upload Videos
                  </Link>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!isReadOnly && inspectCourse.approval_status !== 'approved' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleUpdateApproval(inspectCourse.id, 'approved');
                      setInspectCourse((prev) => (prev ? { ...prev, approval_status: 'approved' } : prev));
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                )}
                {!isReadOnly && inspectCourse.approval_status !== 'rejected' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await handleUpdateApproval(inspectCourse.id, 'rejected');
                      setInspectCourse((prev) => (prev ? { ...prev, approval_status: 'rejected' } : prev));
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-100"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                )}
                {isReadOnly && (
                  <button
                    type="button"
                    onClick={closeInspectCourse}
                    className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                  >
                    Close
                  </button>
                )}
              </div>
            </footer>
          </div>
        </div>
      ), document.body)}

      {assignCourse && typeof document !== 'undefined' && createPortal((
        <div
          className="fixed inset-0 z-110 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !assignSaving && setAssignCourse(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-student-title"
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/70">
              <div>
                <h3 id="assign-student-title" className="text-base font-bold text-slate-900">
                  Assign Student to Course
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[320px]">
                  {assignCourse.title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close assign student modal"
                disabled={assignSaving}
                onClick={() => setAssignCourse(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAssignStudentSubmit} className="p-5 space-y-4">
              {assignError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {assignError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => { setAssignMode('existing'); setAssignError(''); }}
                  className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    assignMode === 'existing' ? 'bg-white text-teal-800 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Select Student ({assignStudents.length})
                </button>
                <button
                  type="button"
                  onClick={() => { setAssignMode('new'); setAssignError(''); }}
                  className={`py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
                    assignMode === 'new' ? 'bg-white text-teal-800 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  + Add New Student
                </button>
              </div>

              {assignMode === 'existing' ? (
                <div>
                  <label htmlFor="course-assign-student" className="block text-xs font-bold text-slate-700 uppercase mb-1.5">
                    Select Student
                  </label>
                  {assignLoading ? (
                    <p className="text-xs text-slate-500 py-2">Loading students...</p>
                  ) : assignStudents.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      No students created yet. Switch to <span className="font-semibold text-teal-700">+ Add New Student</span> above.
                    </p>
                  ) : (
                    <select
                      id="course-assign-student"
                      value={selectedAssignStudentId || ''}
                      onChange={(e) => setSelectedAssignStudentId(Number(e.target.value))}
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
                    >
                      <option value="" disabled>Choose a student...</option>
                      {assignStudents.map((s) => {
                        const already = assignEnrolledIds.includes(s.id);
                        const label = `${s.first_name || ''} ${s.last_name || ''}`.trim() || s.username || s.email;
                        return (
                          <option key={s.id} value={s.id} disabled={already}>
                            {label} — {s.email}{already ? ' (Already Enrolled)' : ''}
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">First Name *</label>
                      <input
                        type="text"
                        required
                        value={newAssignStudent.first_name}
                        onChange={(e) => setNewAssignStudent({ ...newAssignStudent, first_name: e.target.value })}
                        placeholder="First name"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Last Name</label>
                      <input
                        type="text"
                        value={newAssignStudent.last_name}
                        onChange={(e) => setNewAssignStudent({ ...newAssignStudent, last_name: e.target.value })}
                        placeholder="Last name"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      value={newAssignStudent.email}
                      onChange={(e) => setNewAssignStudent({ ...newAssignStudent, email: e.target.value })}
                      placeholder="student@example.com"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Phone</label>
                      <input
                        type="text"
                        value={newAssignStudent.phone}
                        onChange={(e) => setNewAssignStudent({ ...newAssignStudent, phone: e.target.value })}
                        placeholder="Optional"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">Password</label>
                      <input
                        type="password"
                        minLength={8}
                        value={newAssignStudent.password}
                        onChange={(e) => setNewAssignStudent({ ...newAssignStudent, password: e.target.value })}
                        placeholder="Auto if blank"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={assignSaving}
                  onClick={() => setAssignCourse(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    assignSaving ||
                    assignLoading ||
                    (assignMode === 'existing'
                      ? !selectedAssignStudentId
                      : !newAssignStudent.email.trim() || !newAssignStudent.first_name.trim())
                  }
                  className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
                >
                  {assignSaving
                    ? 'Assigning...'
                    : assignMode === 'new'
                      ? 'Create & Assign Student'
                      : 'Assign Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ), document.body)}

      {assignBanner && (
        <div className="fixed bottom-5 right-5 z-120 rounded-xl bg-teal-800 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {assignBanner}
        </div>
      )}
    </div>
  );
};
