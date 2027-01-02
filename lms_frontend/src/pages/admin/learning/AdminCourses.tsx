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
  ChevronDown,
  ArrowRight,
  SlidersHorizontal,
  ShieldCheck,
  CheckCircle2,
  RotateCcw,
  Loader2,
  Layers
} from 'lucide-react';
import { api } from '../../../services/api';
import { Course, CoursesPageStats, User } from '../../../types';
import { useAuth } from '../../../context/AuthContext';
import { StaffCourseCreate, StaffLessons } from '../../staff';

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
  const [rejectConfirmCourse, setRejectConfirmCourse] = useState<Course | null>(null);
  const [rejectConfirmError, setRejectConfirmError] = useState<string>('');

  useEffect(() => {
    if (!rejectConfirmCourse) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && approvalSavingId !== rejectConfirmCourse.id) {
        event.preventDefault();
        setRejectConfirmCourse(null);
        setRejectConfirmError('');
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [rejectConfirmCourse, approvalSavingId]);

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

  const handleUpdateApproval = async (courseId: number, status: 'approved' | 'rejected'): Promise<boolean> => {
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
      return true;
    } catch {
      setActionMessage(`Could not ${status === 'approved' ? 'approve' : 'reject'} this course. Try again.`);
      return false;
    } finally {
      setApprovalSavingId(null);
    }
  };

  const handleOpenRejectConfirm = (course: Course) => {
    setRejectConfirmError('');
    setRejectConfirmCourse(course);
  };

  const handleConfirmRejectCourse = async () => {
    if (!rejectConfirmCourse || approvalSavingId === rejectConfirmCourse.id) return;
    const target = rejectConfirmCourse;
    setRejectConfirmError('');
    const ok = await handleUpdateApproval(target.id, 'rejected');
    if (ok) {
      setInspectCourse((prev) => (prev && prev.id === target.id ? { ...prev, approval_status: 'rejected' } : prev));
      setRejectConfirmCourse(null);
    } else {
      setRejectConfirmError('Could not reject this course. Please try again.');
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startItem = totalCount === 0 ? 0 : (safeCurrentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min((safeCurrentPage - 1) * itemsPerPage + courses.length, totalCount);

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08683a]">
            <span aria-hidden="true" className="inline-block h-3.5 w-1 rounded-full bg-[#0a6d3e]" />
            <span>Curriculum governance</span>
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-[30px] sm:leading-tight">
            Course catalog &amp; moderation
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600 sm:text-sm">
            Audit instructor submissions, track staff updates, and approve public catalog listings.
          </p>
        </div>
        <p className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3 py-1 text-xs font-bold text-[#08683a] sm:self-center" aria-live="polite">
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${loading ? 'animate-pulse bg-amber-500' : 'bg-emerald-500'}`} />
          <span>{loading ? 'Updating catalog…' : `${totalCount.toLocaleString()} ${totalCount === 1 ? 'course' : 'courses'}`}</span>
        </p>
      </header>

      {!isReadOnly && actionsTarget && createPortal(<div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
          <button
            type="button"
            onClick={() => openTool('create')}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-4 text-xs font-bold text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.45)] transition hover:from-[#0e8a4e] hover:to-[#066035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] focus-visible:ring-offset-2 sm:px-5 sm:text-sm cursor-pointer"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            <span className="truncate">Create course</span>
          </button>
          <button
            type="button"
            onClick={() => openTool('lessons')}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-emerald-200/90 bg-[#f4faf6] px-4 text-xs font-bold text-[#075832] shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] focus-visible:ring-offset-2 sm:px-5 sm:text-sm cursor-pointer"
          >
            <Layers aria-hidden="true" className="h-4 w-4" />
            <span className="truncate">Manage lessons</span>
          </button>
        </div>, actionsTarget)}

      {actionMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold shadow-2xs ${
            actionMessage.startsWith('Could not')
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {actionMessage.startsWith('Could not') ? (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          )}
          <span>{actionMessage}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div
          className="relative flex min-h-[104px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-emerald-100/90 px-4 py-4 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.14)]"
          style={{ background: 'linear-gradient(135deg, #f3fcf7 0%, #ffffff 55%, #dff6e8 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C65 78, 120 26, 220 12 L220 90 Z" fill="#9de5be" opacity="0.45" />
            <path d="M45 90 C105 70, 155 42, 220 38 L220 90 Z" fill="#5bd193" opacity="0.32" />
          </svg>
          <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100/90 text-[#0c9452] shadow-inner">
            <BookOpen aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Total Courses</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight tracking-tight text-slate-950">{stats.total_courses}</p>
            <p className="mt-0.5 truncate text-[11px] font-semibold text-emerald-700">{stats.published_count} Published</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        <div
          className="relative flex min-h-[104px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-amber-100/90 px-4 py-4 shadow-[0_4px_16px_-6px_rgba(180,83,9,0.12)]"
          style={{ background: 'linear-gradient(135deg, #fffdf5 0%, #ffffff 55%, #fef1d3 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C70 72, 130 34, 220 18 L220 90 Z" fill="#fcd34d" opacity="0.34" />
            <path d="M55 90 C115 68, 165 44, 220 42 L220 90 Z" fill="#f59e0b" opacity="0.2" />
          </svg>
          <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-100/90 text-amber-700 shadow-inner">
            <Clock aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Pending QA Review</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight tracking-tight text-amber-700">{stats.pending_count}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">Awaiting syllabus audit</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-200/80 bg-white/90 text-amber-700 shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        <div
          className="relative flex min-h-[104px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-emerald-200/80 px-4 py-4 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.16)]"
          style={{ background: 'linear-gradient(135deg, #ecfbf1 0%, #f8fef9 48%, #c9efd2 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-44">
            <path d="M0 90 C60 66, 125 22, 220 10 L220 90 Z" fill="#84dd9b" opacity="0.48" />
            <path d="M50 90 C110 64, 160 40, 220 34 L220 90 Z" fill="#46c26e" opacity="0.28" />
          </svg>
          <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100/95 text-[#08683a] shadow-inner">
            <Users aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Total Enrollments</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight tracking-tight text-slate-950">{stats.total_enrollments.toLocaleString()}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">Across all active batches</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        <div
          className="relative flex min-h-[104px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-sky-100/90 px-4 py-4 shadow-[0_4px_16px_-6px_rgba(12,123,212,0.14)]"
          style={{ background: 'linear-gradient(135deg, #f0f8ff 0%, #ffffff 52%, #d4efee 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C65 74, 128 28, 220 14 L220 90 Z" fill="#8ad4df" opacity="0.44" />
            <path d="M50 90 C115 68, 162 44, 220 40 L220 90 Z" fill="#52b8d8" opacity="0.28" />
          </svg>
          <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-100/90 text-amber-500 shadow-inner">
            <Star aria-hidden="true" className="h-5 w-5 fill-amber-400 text-amber-500" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Avg Program Rating</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight tracking-tight text-slate-950">{Number(stats.avg_rating || 0).toFixed(2)}</p>
            <p className="mt-0.5 truncate text-[11px] font-semibold text-emerald-700">{stats.verified_reviews_count.toLocaleString()} verified reviews</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-emerald-100/90 bg-white p-3 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.12)] sm:flex-row sm:items-center sm:gap-3 sm:p-3.5">
        <div className="relative min-w-0 flex-1">
          <label htmlFor="admin-course-search" className="sr-only">Search courses</label>
          <input
            aria-label="Search title, instructor, staff, category"
            id="admin-course-search"
            type="search"
            placeholder="Search title, instructor, staff, category..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="min-h-10 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15 sm:min-h-11 sm:pl-10 sm:pr-4"
          />
          <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0c7a45]/70" />
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:items-center">
          <label className="relative flex min-h-10 w-full min-w-0 items-center justify-between gap-1.5 rounded-xl border border-emerald-100 bg-[#f4faf6] px-2.5 text-[11px] font-bold uppercase tracking-wide text-[#08683a] transition focus-within:border-[#0a6d3e] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0a6d3e]/15 sm:min-h-11 sm:w-auto sm:justify-start sm:gap-2 sm:px-3">
            <span className="shrink-0">Review</span>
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
              className="min-w-0 flex-1 appearance-none bg-transparent pr-5 text-right text-xs font-semibold normal-case tracking-normal text-slate-800 outline-none cursor-pointer sm:flex-none sm:text-left sm:text-sm"
            >
              <option value="all">All Approvals</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending QA</option>
              <option value="rejected">Rejected</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#08683a]/70" />
          </label>

          <label className="relative flex min-h-10 w-full min-w-0 items-center justify-between gap-1.5 rounded-xl border border-emerald-100 bg-[#f4faf6] px-2.5 text-[11px] font-bold uppercase tracking-wide text-[#08683a] transition focus-within:border-[#0a6d3e] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0a6d3e]/15 sm:min-h-11 sm:w-auto sm:justify-start sm:gap-2 sm:px-3">
            <span className="shrink-0">Status</span>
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
              className="min-w-0 flex-1 appearance-none bg-transparent pr-5 text-right text-xs font-semibold normal-case tracking-normal text-slate-800 outline-none cursor-pointer sm:flex-none sm:text-left sm:text-sm"
            >
              <option value="all">All States</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#08683a]/70" />
          </label>

          {(search || approvalFilter !== 'all' || statusFilter !== 'all') && (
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
                setCurrentPage(1);
              }}
              className="col-span-2 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 text-xs font-bold text-[#08683a] transition hover:bg-emerald-50 cursor-pointer sm:col-span-1 sm:min-h-11"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Course Table */}
      <div className="overflow-hidden rounded-2xl border border-emerald-100/90 bg-white shadow-[0_8px_28px_-12px_rgba(4,79,43,0.16)]">
        {loading ? (
          <div className="p-10 text-center text-sm font-medium text-slate-500" role="status" aria-live="polite">Loading platform courses...</div>
        ) : loadError ? (
          <div className="p-8 sm:p-12 text-center">
            <AlertCircle aria-hidden="true" className="mx-auto mb-2 h-9 w-9 text-rose-500" />
            <p className="text-sm font-semibold text-slate-800">Courses could not be loaded</p>
            <p className="mt-1 text-xs text-slate-500">Check your connection and try again.</p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-4 inline-flex min-h-10 items-center rounded-full bg-gradient-to-r from-[#0c7a45] to-[#044f2b] px-5 text-xs font-bold text-white shadow-sm transition hover:from-[#0e8a4e] hover:to-[#066035]"
            >
              Retry
            </button>
          </div>
        ) : courses.length === 0 ? (
          <div className="p-10 sm:p-12 text-center text-slate-400">
            <BookOpen className="w-10 h-10 mx-auto mb-2 text-emerald-200" />
            <p className="text-sm font-semibold text-slate-700">{debouncedSearch || approvalFilter !== 'all' || statusFilter !== 'all' ? 'No courses match these filters' : 'No courses yet'}</p>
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
                className="mt-3 text-sm font-bold text-[#08683a] underline decoration-emerald-300 underline-offset-2 hover:text-[#044f2b]"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-semibold text-[#08683a] xl:hidden">
              <span>Swipe horizontally to view all columns</span>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
            </div>

            <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead className="border-b border-emerald-200/80 bg-gradient-to-r from-[#e7f6ee] via-[#f1fbf5] to-[#e1f3e9] text-[10.5px] font-extrabold uppercase tracking-[0.09em] text-[#075832]">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpen aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                      <span>Course Program</span>
                    </span>
                  </th>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                    <span className="inline-flex items-center gap-1.5">
                      <Users aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                      <span>Instructor</span>
                    </span>
                  </th>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                    <span className="inline-flex items-center gap-1.5">
                      <Layers aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                      <span>Category</span>
                    </span>
                  </th>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                      <span>Created By</span>
                    </span>
                  </th>
                  <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                      <span>QA Status</span>
                    </span>
                  </th>
                  <th className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                    <span className="inline-flex items-center justify-end gap-1.5">
                      <SlidersHorizontal aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                      <span>Moderation Actions</span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100/70 font-medium text-slate-700">
                {courses.map((course) => (
                  <tr key={course.id} className="align-middle odd:bg-white even:bg-[#fafdfb] transition-colors hover:bg-[#eef9f2]">
                    <td className="px-4 py-3.5 sm:px-5">
                      <div className="flex min-w-[230px] max-w-xs items-center gap-3">
                        <CourseThumbnail course={course} className="h-10 w-16 rounded-lg ring-1 ring-emerald-100 shadow-2xs" />
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => openInspectCourse(course)}
                            className="line-clamp-1 block text-left text-xs font-bold text-slate-900 transition-colors hover:text-[#08683a] cursor-pointer"
                          >
                            {course.title}
                          </button>
                          <p className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-slate-500">
                            {course.students_count} students &bull; <span className="text-amber-600 font-bold">{course.rating} ★</span>
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 sm:px-5">
                      <div className="flex min-w-[160px] items-center gap-2.5">
                        {course.instructor_avatar ? (
                          <img
                            src={course.instructor_avatar}
                            alt={course.instructor_name}
                            className="h-8 w-8 shrink-0 rounded-full border border-emerald-200 object-cover ring-2 ring-white shadow-2xs"
                          />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#d9f5e6] to-[#b2e8cb] text-xs font-extrabold text-[#065730] ring-2 ring-white shadow-2xs">
                            {(course.instructor_name || 'I').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="block max-w-[150px] truncate font-bold text-slate-900">{course.instructor_name}</span>
                          {course.instructor_email && (
                            <span className="block max-w-[150px] truncate text-[10px] text-slate-500">{course.instructor_email}</span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                      <span className="inline-flex rounded-full border border-emerald-200/70 bg-emerald-50/70 px-2.5 py-1 text-[10px] font-bold text-[#075832]">
                        {course.category?.name || 'General'}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 sm:px-5">
                      <div className="flex min-w-[160px] flex-col gap-0.5">
                        <span className="max-w-[160px] truncate font-bold leading-tight text-slate-900">
                          {course.created_by_name || course.instructor_name || 'Administrator'}
                        </span>
                        {(course.created_by_email || course.instructor_email) && (
                          <span className="max-w-[175px] truncate text-[10px] font-normal text-slate-500">
                            {course.created_by_email || course.instructor_email}
                          </span>
                        )}
                        {course.created_at && (
                          <span className="whitespace-nowrap font-mono text-[10px] text-slate-400">
                            {new Date(course.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                      {course.approval_status === 'approved' && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          <span>Approved</span>
                        </span>
                      )}
                      {course.approval_status === 'pending' && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">
                          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                          <span>Pending Review</span>
                        </span>
                      )}
                      {course.approval_status === 'rejected' && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700">
                          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                          <span>Rejected</span>
                        </span>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {!isReadOnly && (
                          <Link
                            to={`/admin/course-edit/${course.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-emerald-200/80 bg-emerald-50/70 text-[#075832] transition hover:border-emerald-300 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e]"
                            title="Edit Course & Upload Videos"
                            aria-label={`Edit and upload videos for ${course.title}`}
                          >
                            <Video className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        )}

                        <button
                          type="button"
                          onClick={() => openAssignModal(course)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#08683a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] cursor-pointer"
                          title="Assign Student to Course"
                          aria-label={`Assign student to ${course.title}`}
                        >
                          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => openInspectCourse(course)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#08683a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] cursor-pointer"
                          title="Inspect Course Details & Videos"
                          aria-label={`Inspect ${course.title}`}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        {!isReadOnly && course.approval_status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateApproval(course.id, 'approved')}
                            disabled={approvalSavingId === course.id}
                            title="Approve Course"
                            aria-label={`Approve ${course.title}`}
                            aria-busy={approvalSavingId === course.id}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-[#0c7a45] to-[#055830] text-white shadow-xs transition hover:from-[#0e8a4e] hover:to-[#066638] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] disabled:opacity-50 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}

                        {!isReadOnly && course.approval_status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleOpenRejectConfirm(course)}
                            disabled={approvalSavingId === course.id}
                            title="Reject Course"
                            aria-label={`Reject ${course.title}`}
                            aria-busy={approvalSavingId === course.id}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 disabled:opacity-50 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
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
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2.5 border-t border-emerald-100 bg-gradient-to-r from-[#f8fcfa] via-white to-[#f4faf6] px-3 py-3 text-[11px] font-medium text-slate-600 sm:flex-nowrap sm:gap-x-4 sm:px-5 sm:text-xs">
            <span className="order-1 whitespace-nowrap">
              Showing <strong className="font-bold text-slate-800">{startItem}–{endItem}</strong> of <strong className="font-bold text-slate-800">{totalCount}</strong> entries
            </span>

            <div className="order-3 flex w-full items-center justify-center gap-1 sm:order-2 sm:w-auto">
              <button
                type="button"
                onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))}
                disabled={safeCurrentPage <= 1}
                aria-label="Previous page"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200/80 bg-white text-slate-600 transition hover:border-[#0a6d3e] hover:bg-emerald-50 hover:text-[#08683a] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer sm:h-9 sm:w-9"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>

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
                    aria-current={safeCurrentPage === pageNum ? 'page' : undefined}
                    className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 font-bold transition cursor-pointer sm:h-9 sm:min-w-9 ${
                      safeCurrentPage === pageNum
                        ? 'bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] text-white shadow-[0_3px_10px_-2px_rgba(4,79,43,0.4)]'
                        : 'border border-emerald-200/80 bg-white text-slate-700 hover:border-[#0a6d3e] hover:bg-emerald-50 hover:text-[#08683a]'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setCurrentPage(Math.min(totalPages, safeCurrentPage + 1))}
                disabled={safeCurrentPage >= totalPages}
                aria-label="Next page"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200/80 bg-white text-slate-600 transition hover:border-[#0a6d3e] hover:bg-emerald-50 hover:text-[#08683a] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer sm:h-9 sm:w-9"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <label className="order-2 flex shrink-0 items-center gap-1.5 sm:order-3">
              <span className="font-medium text-slate-500">Show:</span>
              <select
                aria-label="Rows per page"
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-8 w-14 rounded-lg border border-emerald-200/80 bg-white px-2 text-xs font-bold text-slate-800 outline-none transition focus:border-[#0a6d3e] focus:ring-2 focus:ring-[#0a6d3e]/15 sm:h-9 sm:w-16"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </label>
          </div>
        )}
      </div>

      {/* Modal 1: Create Course / Manage Lessons */}
      {activeTool && createPortal((
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-2 backdrop-blur-sm sm:p-5 lms-fade-in"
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
            className="flex max-h-[min(94dvh,900px)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-2xl outline-none sm:rounded-3xl lms-scale-in"
          >
            <header
              className="sticky top-0 z-20 flex shrink-0 items-center justify-between gap-4 border-b border-emerald-200/70 px-4 py-4 sm:px-6 sm:py-5"
              style={{
                background: 'linear-gradient(115deg, #e3f7eb 0%, #f1fbf5 48%, #b9e8cc 78%, #1c9159 100%)',
              }}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-white/80 bg-gradient-to-br from-[#0c7a45] to-[#044f2b] text-white shadow-md">
                  {activeTool === 'create' ? (
                    <Plus className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Layers className="h-5 w-5" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="mb-0.5 inline-flex items-center gap-1 rounded-full border border-emerald-300/70 bg-white/85 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#08683a] shadow-2xs">
                    <span>{activeTool === 'create' ? 'Course Authoring' : 'Curriculum Builder'}</span>
                  </p>
                  <h2 id="course-tool-dialog-title" className="truncate text-lg font-extrabold tracking-tight text-slate-950 sm:text-xl">
                    {activeTool === 'create' ? 'Create a course' : 'Manage course lessons'}
                  </h2>
                  <p id="course-tool-dialog-description" className="mt-0.5 truncate text-xs font-medium text-slate-700">
                    {activeTool === 'create' ? 'Build the course details and curriculum.' : 'Choose a course to organize its modules and lessons.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeTool}
                aria-label="Close course tool"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/85 text-slate-700 shadow-sm backdrop-blur-xs transition hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0a6d3e] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#f7fbf9] px-3 py-4 sm:px-6 sm:py-6">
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

      {/* Modal 2: Inspect Course */}
      {inspectCourse && createPortal((
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-sm sm:p-5 lms-fade-in"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeInspectCourse();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="inspect-course-title"
            className="flex max-h-[min(92dvh,860px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-2xl sm:rounded-3xl lms-scale-in"
          >
            <header
              className="flex shrink-0 items-start justify-between gap-4 border-b border-emerald-200/70 px-5 py-4 sm:px-6 sm:py-5"
              style={{
                background: 'linear-gradient(115deg, #e3f7eb 0%, #f1fbf5 48%, #b9e8cc 78%, #1c9159 100%)',
              }}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-emerald-300/70 bg-white/85 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#08683a]">
                    {inspectCourse.category?.name || 'General'}
                  </span>
                  {inspectCourse.approval_status === 'approved' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50/95 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      <CheckCircle className="h-3 w-3" /> Approved
                    </span>
                  )}
                  {inspectCourse.approval_status === 'pending' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50/95 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                      <Clock className="h-3 w-3" /> Pending Review
                    </span>
                  )}
                  {inspectCourse.approval_status === 'rejected' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50/95 px-2.5 py-0.5 text-[10px] font-bold text-rose-800">
                      <XCircle className="h-3 w-3" /> Rejected
                    </span>
                  )}
                </div>
                <h2 id="inspect-course-title" className="mt-1.5 truncate text-lg font-extrabold tracking-tight text-slate-950 sm:text-xl">
                  {inspectCourse.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeInspectCourse}
                aria-label="Close course inspection"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/85 text-slate-700 shadow-sm backdrop-blur-xs transition hover:bg-white hover:text-slate-950 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto bg-[#f7fbf9] p-4 sm:p-6">
              <div className="overflow-hidden rounded-2xl border border-emerald-200/80 bg-slate-950 shadow-md">
                {(() => {
                  const ytEmbed = extractYouTubeEmbedUrl(inspectVideoUrl);
                  if (ytEmbed) {
                    return (
                      <iframe
                        src={ytEmbed}
                        title={inspectCourse.title}
                        className="aspect-video w-full"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-emerald-100 bg-white p-3.5 shadow-2xs">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#08683a]">Instructor</p>
                  <p className="mt-1 truncate text-sm font-bold text-slate-900">
                    {inspectCourse.updated_by_name || inspectCourse.instructor_name || 'Administrator'}
                  </p>
                </div>
                <div className="rounded-2xl border border-emerald-100 bg-white p-3.5 shadow-2xs">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#08683a]">Enrollments</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">{inspectCourse.students_count} students</p>
                </div>
                <div className="rounded-2xl border border-emerald-100 bg-white p-3.5 shadow-2xs">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#08683a]">Price / Access</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {inspectCourse.price > 0 ? `$${inspectCourse.price}` : 'Free'}
                  </p>
                </div>
              </div>

              {(inspectCourse.subtitle || inspectCourse.description) && (
                <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-2xs">
                  <h3 className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#08683a]">
                    <span aria-hidden="true" className="inline-block h-3 w-1 rounded-full bg-[#0a6d3e]" />
                    <span>Description</span>
                  </h3>
                  {inspectCourse.subtitle && (
                    <p className="mt-2 text-sm font-bold text-slate-900">{inspectCourse.subtitle}</p>
                  )}
                  {inspectCourse.description && (
                    <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                      {inspectCourse.description}
                    </p>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#08683a]">
                    <span aria-hidden="true" className="inline-block h-3 w-1 rounded-full bg-[#0a6d3e]" />
                    <span>Curriculum ({(inspectCourse.sections || []).length} modules)</span>
                  </h3>
                  {inspectLoading && <span className="text-xs font-medium text-emerald-700">Refreshing…</span>}
                </div>
                {(inspectCourse.sections || []).length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">No modules or lessons added yet.</p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {(inspectCourse.sections || []).map((sec, sIdx) => (
                      <div key={sec.id || sIdx} className="rounded-xl border border-emerald-100/90 bg-[#f7fbf9] p-3">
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
                                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-100/80 bg-white px-3 py-2 text-xs shadow-2xs"
                              >
                                <span className="truncate font-medium text-slate-700">
                                  {lIdx + 1}. {les.title}
                                </span>
                                {url ? (
                                  <button
                                    type="button"
                                    onClick={() => setInspectVideoUrl(url)}
                                    className={`shrink-0 rounded-full px-3 py-1 text-[10px] font-bold transition cursor-pointer ${
                                      isPlaying
                                        ? 'bg-gradient-to-r from-[#0c7a45] to-[#044f2b] text-white shadow-xs'
                                        : 'border border-emerald-200 bg-emerald-50 text-[#075832] hover:bg-emerald-100'
                                    }`}
                                  >
                                    {isPlaying ? 'Playing' : 'Play Video'}
                                  </button>
                                ) : (
                                  <span className="shrink-0 text-[10px] font-medium text-slate-400">No media</span>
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

            <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-emerald-100 bg-gradient-to-r from-[#f8fcfa] via-white to-[#f4faf6] px-5 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                {!isReadOnly && (
                  <Link
                    to={`/admin/course-edit/${inspectCourse.id}`}
                    onClick={closeInspectCourse}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-4 text-xs font-bold text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.4)] transition hover:from-[#0e8a4e] hover:to-[#066035]"
                  >
                    <Video className="h-3.5 w-3.5" /> Edit &amp; Upload Videos
                  </Link>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!isReadOnly && inspectCourse.approval_status !== 'approved' && (
                  <button
                    type="button"
                    disabled={approvalSavingId === inspectCourse.id}
                    onClick={async () => {
                      const ok = await handleUpdateApproval(inspectCourse.id, 'approved');
                      if (ok) {
                        setInspectCourse((prev) => (prev ? { ...prev, approval_status: 'approved' } : prev));
                      }
                    }}
                    className="inline-flex min-h-10 items-center gap-1 rounded-full bg-emerald-600 px-4 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" /> {approvalSavingId === inspectCourse.id ? 'Saving…' : 'Approve'}
                  </button>
                )}
                {!isReadOnly && inspectCourse.approval_status !== 'rejected' && (
                  <button
                    type="button"
                    disabled={approvalSavingId === inspectCourse.id}
                    onClick={() => handleOpenRejectConfirm(inspectCourse)}
                    className="inline-flex min-h-10 items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-4 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeInspectCourse}
                  className="inline-flex min-h-10 items-center gap-1 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </footer>
          </div>
        </div>
      ), document.body)}

      {/* Modal 3: Assign Student to Course */}
      {assignCourse && typeof document !== 'undefined' && createPortal((
        <div
          className="fixed inset-0 z-110 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-xs sm:p-4 lms-fade-in"
          onClick={() => !assignSaving && setAssignCourse(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-student-title"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-2xl sm:rounded-3xl lms-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <header
              className="flex items-start justify-between gap-3 border-b border-emerald-200/70 px-5 py-4 sm:px-6"
              style={{
                background: 'linear-gradient(115deg, #e3f7eb 0%, #f1fbf5 48%, #b9e8cc 78%, #1c9159 100%)',
              }}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-white/80 bg-gradient-to-br from-[#0c7a45] to-[#044f2b] text-white shadow-md">
                  <UserCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="mb-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#08683a]">
                    Enrollment
                  </p>
                  <h3 id="assign-student-title" className="text-base font-extrabold tracking-tight text-slate-950">
                    Assign Student
                  </h3>
                  <p className="mt-0.5 truncate text-xs font-medium text-slate-700 max-w-[260px]">
                    {assignCourse.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close assign student modal"
                disabled={assignSaving}
                onClick={() => setAssignCourse(null)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/85 text-slate-700 shadow-sm transition hover:bg-white hover:text-slate-950 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <form onSubmit={handleAssignStudentSubmit} className="space-y-4 p-5 sm:p-6">
              {assignError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {assignError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-1.5 rounded-full border border-emerald-100 bg-[#f4faf6] p-1">
                <button
                  type="button"
                  onClick={() => { setAssignMode('existing'); setAssignError(''); }}
                  className={`rounded-full py-2 text-xs font-bold transition cursor-pointer ${
                    assignMode === 'existing'
                      ? 'bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] text-white shadow-sm'
                      : 'text-slate-700 hover:text-[#075832]'
                  }`}
                >
                  Select Student ({assignStudents.length})
                </button>
                <button
                  type="button"
                  onClick={() => { setAssignMode('new'); setAssignError(''); }}
                  className={`rounded-full py-2 text-xs font-bold transition cursor-pointer ${
                    assignMode === 'new'
                      ? 'bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] text-white shadow-sm'
                      : 'text-slate-700 hover:text-[#075832]'
                  }`}
                >
                  + Add New
                </button>
              </div>

              {assignMode === 'existing' ? (
                <div>
                  <label htmlFor="course-assign-student" className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    Select Student
                  </label>
                  {assignLoading ? (
                    <p className="py-2 text-xs text-slate-500">Loading students...</p>
                  ) : assignStudents.length === 0 ? (
                    <p className="py-2 text-xs text-slate-500">
                      No students created yet. Switch to <span className="font-bold text-[#08683a]">+ Add New</span> above.
                    </p>
                  ) : (
                    <div className="relative">
                      <select
                        id="course-assign-student"
                        value={selectedAssignStudentId || ''}
                        onChange={(e) => setSelectedAssignStudentId(Number(e.target.value))}
                        required
                        className="h-11 w-full appearance-none rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-3.5 pr-9 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15 cursor-pointer"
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
                      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#08683a]/70" />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-600">First Name *</label>
                      <input
                        type="text"
                        required
                        value={newAssignStudent.first_name}
                        onChange={(e) => setNewAssignStudent({ ...newAssignStudent, first_name: e.target.value })}
                        placeholder="First name"
                        className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-600">Last Name</label>
                      <input
                        type="text"
                        value={newAssignStudent.last_name}
                        onChange={(e) => setNewAssignStudent({ ...newAssignStudent, last_name: e.target.value })}
                        placeholder="Last name"
                        className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-600">Email *</label>
                    <input
                      type="email"
                      required
                      value={newAssignStudent.email}
                      onChange={(e) => setNewAssignStudent({ ...newAssignStudent, email: e.target.value })}
                      placeholder="student@example.com"
                      className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-600">Phone</label>
                      <input
                        type="text"
                        value={newAssignStudent.phone}
                        onChange={(e) => setNewAssignStudent({ ...newAssignStudent, phone: e.target.value })}
                        placeholder="Optional"
                        className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-600">Password</label>
                      <input
                        type="password"
                        minLength={8}
                        value={newAssignStudent.password}
                        onChange={(e) => setNewAssignStudent({ ...newAssignStudent, password: e.target.value })}
                        placeholder="Auto if blank"
                        className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2 border-t border-emerald-100 pt-3 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  disabled={assignSaving}
                  onClick={() => setAssignCourse(null)}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer sm:w-auto"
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
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-5 text-xs font-bold text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.45)] transition hover:from-[#0e8a4e] hover:to-[#066035] disabled:opacity-50 cursor-pointer sm:w-auto"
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

      {/* Modal 4: Reject Course Confirmation */}
      {rejectConfirmCourse && typeof document !== 'undefined' && createPortal((
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4 lms-fade-in"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && approvalSavingId !== rejectConfirmCourse.id) {
              setRejectConfirmCourse(null);
              setRejectConfirmError('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-course-title"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-rose-100 bg-white shadow-2xl outline-none sm:rounded-3xl lms-scale-in"
          >
            <header className="flex items-start justify-between gap-3 bg-gradient-to-r from-rose-700 to-rose-600 px-5 py-4 text-white sm:px-6 sm:py-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15">
                  <XCircle className="h-5 w-5 text-white" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 id="reject-course-title" className="text-base font-extrabold tracking-tight">
                    Reject Course
                  </h3>
                  <p className="mt-0.5 text-[11px] font-medium text-rose-100">
                    Archive and hide from public catalog
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={approvalSavingId === rejectConfirmCourse.id}
                onClick={() => {
                  setRejectConfirmCourse(null);
                  setRejectConfirmError('');
                }}
                aria-label="Close reject confirmation"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="space-y-4 p-5 sm:p-6">
              {rejectConfirmError && (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {rejectConfirmError}
                </div>
              )}

              <div className="flex items-center gap-3 rounded-2xl border border-rose-100 bg-rose-50/40 p-3.5 text-xs">
                <CourseThumbnail course={rejectConfirmCourse} className="h-12 w-16 shrink-0 rounded-lg ring-1 ring-rose-100" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate font-bold text-slate-900">{rejectConfirmCourse.title}</p>
                  <p className="truncate text-slate-600">{rejectConfirmCourse.instructor_name || 'Administrator'}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    {rejectConfirmCourse.category?.name || 'General'} &bull; {rejectConfirmCourse.students_count} students
                  </p>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                Are you sure you want to reject this course? It will be archived and removed from the public catalog until an administrator approves it again.
              </p>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  disabled={approvalSavingId === rejectConfirmCourse.id}
                  onClick={() => {
                    setRejectConfirmCourse(null);
                    setRejectConfirmError('');
                  }}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 cursor-pointer sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={approvalSavingId === rejectConfirmCourse.id}
                  onClick={handleConfirmRejectCourse}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-rose-600 to-rose-700 px-5 text-xs font-bold text-white shadow-md shadow-rose-200 transition hover:from-rose-700 hover:to-rose-800 disabled:opacity-50 cursor-pointer sm:w-auto"
                >
                  {approvalSavingId === rejectConfirmCourse.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  <span>{approvalSavingId === rejectConfirmCourse.id ? 'Rejecting…' : 'Confirm Reject'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ), document.body)}

      {assignBanner && (
        <div className="fixed bottom-5 right-5 z-120 rounded-full bg-gradient-to-r from-[#0c7a45] to-[#044f2b] px-5 py-2.5 text-xs font-bold text-white shadow-lg">
          {assignBanner}
        </div>
      )}
    </div>
  );
};
