import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Search,
  Mail,
  BookOpen,
  GraduationCap,
  Clock3,
  UserCheck,
  UserPlus,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  Loader2,
  Lock,
  Phone,
  User,
  ChevronRight,
  Calendar,
  Table2
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, StaffStudent } from '../../types';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

const INITIAL_STUDENT_FORM = {
  first_name: '',
  last_name: '',
  email: '',
  username: '',
  phone: '',
  password: '',
  qualification: '',
  course_id: '',
  status: 'active' as 'active' | 'inactive',
};

export const StaffStudents: React.FC = () => {
  const [students, setStudents] = useState<StaffStudent[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [totalCount, setTotalCount] = useState(0);
  const [summary, setSummary] = useState({
    active_count: 0,
    course_enrollment_count: 0,
    average_progress: 0,
  });

  // Staff student creation modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [studentForm, setStudentForm] = useState(INITIAL_STUDENT_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);
  const [assignTarget, setAssignTarget] = useState<StaffStudent | null>(null);
  const [assignCourseId, setAssignCourseId] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createSuccess, setCreateSuccess] = useState('');

  // Staff student view modal state
  const [selectedStudent, setSelectedStudent] = useState<StaffStudent | null>(null);
  const closeViewModal = useCallback(() => {
    setSelectedStudent(null);
  }, []);
  const viewModalRef = useFocusTrap<HTMLDivElement>(Boolean(selectedStudent));
  useEscapeKey(Boolean(selectedStudent), closeViewModal);

  const closeCreateModal = useCallback(() => {
    setShowCreateModal(false);
  }, []);
  const createModalRef = useFocusTrap<HTMLDivElement>(showCreateModal);
  useEscapeKey(showCreateModal, closeCreateModal);

  const closeAssignModal = useCallback(() => {
    setAssignTarget(null);
  }, []);
  const assignModalRef = useFocusTrap<HTMLFormElement>(Boolean(assignTarget));
  useEscapeKey(Boolean(assignTarget), closeAssignModal);

  // Staff student assigned courses table modal state
  const [assignedTarget, setAssignedTarget] = useState<StaffStudent | null>(null);
  const closeAssignedModal = useCallback(() => {
    setAssignedTarget(null);
  }, []);
  const assignedModalRef = useFocusTrap<HTMLDivElement>(Boolean(assignedTarget));
  useEscapeKey(Boolean(assignedTarget), closeAssignedModal);

  // Expandable table sub-row state
  const [expandedStudentId, setExpandedStudentId] = useState<number | null>(null);

  useEffect(() => {
    api.getCourses().then(setCourses).catch(() => setCourses([]));
  }, []);

  const handleOpenCreateModal = () => {
    setCreateError('');
    setStudentForm(INITIAL_STUDENT_FORM);
    setShowCreateModal(true);
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    if (studentForm.password.length < 8) {
      setCreateError('Password must be at least 8 characters long.');
      return;
    }

    setCreating(true);
    try {
      const created = await api.createStaffStudent({
        first_name: studentForm.first_name.trim(),
        last_name: studentForm.last_name.trim(),
        email: studentForm.email.trim(),
        username: studentForm.username.trim() || undefined,
        phone: studentForm.phone.trim() || undefined,
        password: studentForm.password,
        qualification: studentForm.qualification.trim() || undefined,
        course_id: studentForm.course_id ? Number(studentForm.course_id) : undefined,
        status: studentForm.status,
      });

      setShowCreateModal(false);
      setStudentForm(INITIAL_STUDENT_FORM);
      setCreateSuccess(
        created.email_sent === false
          ? `Student account created for ${created.name} (${created.email}), but welcome email could not be delivered (verify mail server is running).`
          : `Student account created for ${created.name} (${created.email}) and credentials sent via email.`
      );
      setCurrentPage(1);
      setReloadKey((key) => key + 1);
      window.setTimeout(() => setCreateSuccess(''), 7000);
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.detail ||
        'Failed to create student. Please verify the entered details.';
      setCreateError(String(msg));
    } finally {
      setCreating(false);
    }
  };

  const handleAssignCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget || !assignCourseId) return;
    setAssigning(true);
    try {
      await api.enroll(Number(assignCourseId), assignTarget.id);
      setCreateSuccess(`Assigned course to ${assignTarget.name} successfully.`);
      setAssignTarget(null);
      setAssignCourseId('');
      setReloadKey((key) => key + 1);
      window.setTimeout(() => setCreateSuccess(''), 7000);
    } catch (err: any) {
      setCreateError(err?.response?.data?.detail || 'Could not assign course to student.');
    } finally {
      setAssigning(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, pageSize]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    api.getStaffStudents({
      page: currentPage,
      pageSize,
      search: debouncedSearch,
      status: statusFilter,
    }).then((data) => {
      if (!active) return;
      setStudents(data.results);
      setTotalCount(data.count);
      setSummary(data.stats);
    }).catch((error: unknown) => {
      if (!active) return;
      console.error('Failed to load students:', error);
      setStudents([]);
      setTotalCount(0);
      setSummary({ active_count: 0, course_enrollment_count: 0, average_progress: 0 });
      setLoadError('Unable to load students. Please try again.');
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [currentPage, pageSize, debouncedSearch, statusFilter, reloadKey]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + students.length, totalCount);
  const visiblePages = [...new Set([
    1,
    totalPages,
    safeCurrentPage - 1,
    safeCurrentPage,
    safeCurrentPage + 1,
  ].filter(page => page >= 1 && page <= totalPages))].sort((a, b) => a - b);

  return (
    <div className="space-y-6 pb-12">
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-950 via-teal-950 to-teal-900 px-5 py-6 text-white shadow-xl shadow-teal-950/10 sm:px-8 sm:py-8">
        <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="absolute bottom-[-9rem] left-1/3 h-64 w-64 rounded-full bg-teal-300/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-teal-400/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-teal-100 backdrop-blur">
              <Users className="h-3.5 w-3.5" />
              Learner directory
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Student roster</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-teal-50/75">
              Monitor enrollment, learning progress, recent activity, and direct communication.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:flex-row md:w-auto md:items-center">
            <div className="relative w-full md:w-72">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-200" />
              <input
                type="text"
                placeholder="Search name or email"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-white/10 pl-10 pr-4 text-sm text-white outline-none backdrop-blur placeholder:text-teal-100/50 focus:border-teal-300"
              />
            </div>

            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 text-xs font-bold text-white shadow-lg shadow-teal-950/30 transition hover:bg-teal-500 active:scale-[0.98] cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              <span>Create Student</span>
            </button>
          </div>
        </div>
      </section>

      {createSuccess && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{createSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setCreateSuccess('')}
            className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total students', value: totalCount, icon: GraduationCap, accent: 'text-slate-900' },
          { label: 'Active learners', value: summary.active_count, icon: UserCheck, accent: 'text-teal-800' },
          { label: 'Course enrollments', value: summary.course_enrollment_count, icon: BookOpen, accent: 'text-slate-900' },
          { label: 'Average progress', value: `${summary.average_progress}%`, icon: Clock3, accent: 'text-teal-800' },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <div key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{metric.label}</p>
                  <p className={`mt-2 text-2xl font-black ${metric.accent}`}>{metric.value}</p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
            </div>
          );
        })}
      </section>

      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="font-black text-slate-900">All students</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Showing {totalCount} matching learners
            </p>
          </div>
          <div className="flex rounded-xl bg-slate-100 p-1">
            {(['all', 'active', 'inactive'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold capitalize transition ${
                  statusFilter === status
                    ? 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <>
            <div className="lg:hidden divide-y divide-slate-100 p-4 space-y-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="rounded-2xl border border-slate-100 p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 animate-pulse rounded-full bg-slate-100" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-36 animate-pulse rounded bg-slate-100" />
                      <div className="h-3 w-24 animate-pulse rounded bg-slate-100" />
                    </div>
                  </div>
                  <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                  <div className="h-8 w-full animate-pulse rounded-lg bg-slate-100" />
                </div>
              ))}
            </div>
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80">
                    {['Student', 'Email', 'Courses', 'Progress', 'Last Active', 'Status', 'Created Date'].map((heading) => (
                      <th key={heading} className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3].map((item) => (
                    <tr key={item} className="border-b border-slate-100">
                      {[1, 2, 3, 4, 5, 6, 7].map((cell) => (
                        <td key={cell} className="px-5 py-4">
                          <div className="h-8 animate-pulse rounded-lg bg-slate-100" />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            {/* Mobile Card Layout */}
            <div className="lg:hidden divide-y divide-slate-100">
              {loadError ? (
                <div className="px-6 py-14 text-center">
                  <p role="alert" className="text-sm font-bold text-rose-700">{loadError}</p>
                  <button
                    type="button"
                    onClick={() => setReloadKey((key) => key + 1)}
                    className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-teal-800 cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : students.length === 0 ? (
                <div className="px-6 py-14 text-center">
                  <Users className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-3 text-sm font-bold text-slate-700">No students found</p>
                  <p className="mt-1 text-xs text-slate-400">Try another search or status filter.</p>
                </div>
              ) : (
                students.map((student) => {
                  const isExpanded = expandedStudentId === student.id;
                  return (
                  <div
                    key={student.id}
                    role="button"
                    tabIndex={0}
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedStudentId((prev) => (prev === student.id ? null : student.id))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setExpandedStudentId((prev) => (prev === student.id ? null : student.id));
                      }
                    }}
                    className={`cursor-pointer p-4 space-y-3 transition-colors focus:bg-emerald-50/40 focus:outline-none ${
                      isExpanded ? 'bg-emerald-50/45' : 'hover:bg-emerald-50/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {student.avatar ? (
                          <img
                            src={student.avatar}
                            alt={student.name || 'Student'}
                            className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-teal-100"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-black text-teal-900">
                            {student.name?.trim()?.[0]?.toUpperCase() || 'S'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-black text-slate-900">
                            {student.name || 'Unnamed student'}
                          </p>
                          <p className="mt-0.5 text-[10px] font-bold text-teal-800">Learner #{student.id}</p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-black uppercase ${
                          student.status === 'active'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                        }`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${
                            student.status === 'active' ? 'bg-emerald-500' : 'bg-slate-400'
                          }`} />
                          {student.status || 'active'}
                        </span>
                        <ChevronRight
                          className={`h-4 w-4 text-emerald-700 transition-transform ${
                            isExpanded ? 'rotate-90' : ''
                          }`}
                        />
                      </div>
                    </div>

                    <a
                      href={`mailto:${student.email}`}
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1.5 truncate text-xs font-semibold text-slate-600 hover:text-teal-800"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{student.email || 'Email unavailable'}</span>
                    </a>

                    <div className="rounded-xl bg-slate-50 p-3 space-y-2 border border-slate-100">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-700 truncate">
                          {student.enrolled_courses?.length
                            ? `${student.enrolled_courses[0]}${student.enrolled_courses.length > 1 ? ` +${student.enrolled_courses.length - 1} more` : ''}`
                            : 'No courses enrolled'}
                        </span>
                        <span className="shrink-0 font-black text-teal-800">{student.progress_average ?? 0}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200/70">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-teal-600 to-teal-700"
                          style={{ width: `${Math.min(100, student.progress_average ?? 0)}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs font-semibold text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                        <span>{student.last_active || 'Recently'}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>{student.created_date || '—'}</span>
                      </div>
                    </div>

                    {isExpanded && (
                      <div
                        className="mt-2 flex flex-wrap items-center gap-2 border-t border-emerald-200/70 pt-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setAssignTarget(student);
                            setAssignCourseId(courses[0] ? String(courses[0].id) : '');
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-600 via-emerald-700 to-green-900 px-3.5 text-xs font-bold text-white shadow-sm transition hover:from-emerald-500 hover:to-green-800 cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          Assign Course
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(student)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3.5 text-xs font-bold text-emerald-800 shadow-xs transition hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => setAssignedTarget(student)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-800 shadow-xs transition hover:border-emerald-300 hover:bg-emerald-100 cursor-pointer"
                        >
                          <Table2 className="h-3.5 w-3.5" />
                          Assigned
                        </button>
                      </div>
                    )}
                  </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80">
                    <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Student</th>
                    <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Email</th>
                    <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Courses</th>
                    <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Progress</th>
                    <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Last Active</th>
                    <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Status</th>
                    <th className="px-5 py-3.5 text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Created Date</th>
                    <th className="px-5 py-3.5 text-right text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadError ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-14 text-center">
                        <p role="alert" className="text-sm font-bold text-rose-700">{loadError}</p>
                        <button
                          type="button"
                          onClick={() => setReloadKey((key) => key + 1)}
                          className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-teal-800 cursor-pointer"
                        >
                          Retry
                        </button>
                      </td>
                    </tr>
                  ) : students.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-14 text-center">
                        <Users className="mx-auto h-8 w-8 text-slate-300" />
                        <p className="mt-3 text-sm font-bold text-slate-700">No students found</p>
                        <p className="mt-1 text-xs text-slate-400">Try another search or status filter.</p>
                      </td>
                    </tr>
                  ) : (
                    students.map((student) => {
                      const isExpanded = expandedStudentId === student.id;
                      return (
                        <React.Fragment key={student.id}>
                          <tr
                            aria-expanded={isExpanded}
                            className={`border-l-[3px] transition-colors ${
                              isExpanded ? 'border-l-amber-400 bg-[#eaf2ff]' : 'border-l-transparent hover:bg-[#f1f6ff]'
                            }`}
                          >
                            <td className="px-5 py-4">
                              <div className="flex items-center gap-3">
                                <ChevronRight
                                  className={`h-4 w-4 shrink-0 text-emerald-700 transition-transform ${
                                    isExpanded ? 'rotate-90' : 'text-slate-400 group-hover:text-emerald-700'
                                  }`}
                                />
                                {student.avatar ? (
                                  <img
                                    src={student.avatar}
                                    alt={student.name || 'Student'}
                                    className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-teal-100"
                                  />
                                ) : (
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-black text-teal-900">
                                    {student.name?.trim()?.[0]?.toUpperCase() || 'S'}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="max-w-44 truncate text-sm font-black text-slate-900">
                                    {student.name || 'Unnamed student'}
                                  </p>
                                  <p className="mt-0.5 text-[10px] font-bold text-teal-800">Learner #{student.id}</p>
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4">
                              <a
                                href={`mailto:${student.email}`}
                                onClick={(e) => e.stopPropagation()}
                                className="flex max-w-48 items-center gap-1.5 truncate text-xs font-semibold text-slate-600 hover:text-teal-800"
                              >
                                <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                {student.email || 'Email unavailable'}
                              </a>
                            </td>

                            <td className="px-5 py-4">
                              {student.enrolled_courses?.length ? (
                                <div className="max-w-52">
                                  <p className="truncate text-xs font-bold text-slate-700" title={student.enrolled_courses.join(', ')}>
                                    {student.enrolled_courses[0]}
                                  </p>
                                  {student.enrolled_courses.length > 1 && (
                                    <p className="mt-1 text-[10px] font-bold text-teal-800">
                                      +{student.enrolled_courses.length - 1} more
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <p className="text-xs italic text-slate-400">No courses enrolled</p>
                              )}
                            </td>

                            <td className="px-5 py-4">
                              <div className="w-28">
                                <div className="mb-1.5 flex items-center justify-between">
                                  <span className="text-[10px] font-bold text-slate-400">Learning</span>
                                  <span className="text-xs font-black text-teal-800">{student.progress_average ?? 0}%</span>
                                </div>
                                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-teal-600 to-teal-700"
                                    style={{ width: `${Math.min(100, student.progress_average ?? 0)}%` }}
                                  />
                                </div>
                              </div>
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                                <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                                {student.last_active || 'Recently'}
                              </div>
                            </td>

                            <td className="px-5 py-4">
                              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-black uppercase ${
                                student.status === 'active'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-slate-200 bg-slate-50 text-slate-500'
                              }`}>
                                <span className={`h-1.5 w-1.5 rounded-full ${
                                  student.status === 'active' ? 'bg-emerald-500' : 'bg-slate-400'
                                }`} />
                                {student.status || 'active'}
                              </span>
                            </td>

                            <td className="px-5 py-4">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                {student.created_date || '—'}
                              </div>
                            </td>
                            <td className="px-5 py-4 text-right">
                              <button
                                type="button"
                                onClick={() => setExpandedStudentId((prev) => (prev === student.id ? null : student.id))}
                                aria-expanded={isExpanded}
                                aria-label={isExpanded ? "Close student actions" : "Open student actions"}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 text-[11px] font-bold text-teal-800 transition hover:bg-teal-100"
                              >
                                {isExpanded ? "Close" : "Open"}
                                <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                              </button>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-emerald-50/45">
                              <td colSpan={8} className="px-6 py-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                    <span>Actions for</span>
                                    <span className="font-extrabold">{student.name || 'Unnamed student'}</span>
                                    <span className="text-emerald-700/80">
                                      ({student.enrolled_courses?.length ?? 0}{' '}
                                      {(student.enrolled_courses?.length ?? 0) === 1 ? 'course' : 'courses'})
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setAssignTarget(student);
                                        setAssignCourseId(courses[0] ? String(courses[0].id) : '');
                                      }}
                                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-600 via-emerald-700 to-green-900 px-4 text-xs font-bold text-white shadow-sm transition hover:from-emerald-500 hover:to-green-800 cursor-pointer"
                                    >
                                      <BookOpen className="h-3.5 w-3.5" />
                                      Assign Course
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedStudent(student);
                                      }}
                                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-4 text-xs font-bold text-emerald-800 shadow-xs transition hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      View
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setAssignedTarget(student);
                                      }}
                                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-100/70 px-4 text-xs font-bold text-emerald-900 shadow-xs transition hover:border-emerald-300 hover:bg-emerald-100 cursor-pointer"
                                    >
                                      <Table2 className="h-3.5 w-3.5" />
                                      Assigned
                                    </button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {!loading && !loadError && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Rows per page</span>
            <select
              value={pageSize}
              onChange={(event) => setPageSize(Number(event.target.value))}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 outline-none focus:border-teal-600"
            >
              {[5, 10, 20, 50].map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
            <span className="ml-2">
              {totalCount === 0 ? 0 : startIndex + 1}-{endIndex} of {totalCount}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={safeCurrentPage === 1}
              className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            {visiblePages.map((page, index) => (
              <div key={page} className="flex items-center gap-1.5">
                {index > 0 && page - visiblePages[index - 1] > 1 && (
                  <span className="px-1 text-xs text-slate-400">...</span>
                )}
                <button
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`h-9 min-w-9 rounded-lg px-2 text-xs font-bold transition ${
                    safeCurrentPage === page
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'border border-slate-200 text-slate-600 hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800'
                  }`}
                >
                  {page}
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              disabled={safeCurrentPage === totalPages}
              className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* View Student Modal */}
      {selectedStudent && (() => {
        const enrolledList = selectedStudent.enrolled_courses ?? [];
        const progressPercent = Math.min(100, Math.max(0, selectedStudent.progress_average ?? 0));
        const isActive = selectedStudent.status === 'active' || !selectedStudent.status;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            onClick={closeViewModal}
          >
            <div
              ref={viewModalRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="view-student-modal-title"
              className="relative flex max-h-[92vh] w-full max-w-[600px] flex-col overflow-hidden rounded-[28px] border border-emerald-200/80 bg-gradient-to-b from-[#fbfefc] via-white to-[#f5fbf7] shadow-[0_24px_60px_-12px_rgba(6,78,59,0.3)] focus:outline-none"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Decorative Top-Right Green & Gold Wave */}
              <svg
                aria-hidden="true"
                viewBox="0 0 600 180"
                preserveAspectRatio="none"
                className="pointer-events-none absolute right-0 top-0 z-0 h-44 w-full"
              >
                <defs>
                  <linearGradient id="student-modal-green-top-1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
                    <stop offset="55%" stopColor="#059669" stopOpacity="0.72" />
                    <stop offset="100%" stopColor="#065f46" stopOpacity="0.96" />
                  </linearGradient>
                  <linearGradient id="student-modal-green-top-2" x1="15%" y1="0%" x2="100%" y2="85%">
                    <stop offset="0%" stopColor="#34d399" stopOpacity="0.35" />
                    <stop offset="50%" stopColor="#059669" stopOpacity="0.92" />
                    <stop offset="100%" stopColor="#064e3b" stopOpacity="1" />
                  </linearGradient>
                  <linearGradient id="student-modal-gold-top" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.05" />
                    <stop offset="28%" stopColor="#fbbf24" stopOpacity="0.95" />
                    <stop offset="62%" stopColor="#eab308" stopOpacity="1" />
                    <stop offset="100%" stopColor="#b45309" stopOpacity="1" />
                  </linearGradient>
                </defs>
                {/* Soft glowing wave wash */}
                <path d="M270,0 L600,0 L600,128 C510,118 445,74 378,108 C355,119 335,112 270,0 Z" fill="url(#student-modal-green-top-1)" />
                {/* Main sweeping green corner */}
                <path d="M350,0 L600,0 L600,96 C525,88 470,96 392,130 C445,74 475,34 522,0 Z" fill="url(#student-modal-green-top-2)" />
                <path d="M342,0 L600,0 L600,82 C540,78 485,84 415,120 C435,84 452,44 480,0 Z" fill="url(#student-modal-green-top-2)" opacity="0.55" />
                {/* Gold ribbon accent */}
                <path d="M398,136 C468,94 532,84 600,104 L600,126 C534,102 472,108 398,136 Z" fill="url(#student-modal-gold-top)" />
              </svg>

              {/* Decorative Bottom-Left Green & Gold Wave */}
              <svg
                aria-hidden="true"
                viewBox="0 0 260 110"
                preserveAspectRatio="none"
                className="pointer-events-none absolute bottom-0 left-0 z-0 h-28 w-56"
              >
                <defs>
                  <linearGradient id="student-modal-green-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#047857" />
                    <stop offset="100%" stopColor="#022c22" />
                  </linearGradient>
                  <linearGradient id="student-modal-gold-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fde047" />
                    <stop offset="50%" stopColor="#eab308" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                </defs>
                {/* Gold ribbon under/above green wave */}
                <path d="M0,18 C34,64 98,92 186,110 L132,110 C68,98 24,78 0,44 Z" fill="url(#student-modal-gold-bottom)" />
                {/* Deep green corner wave */}
                <path d="M0,40 C30,80 78,100 138,110 L0,110 Z" fill="url(#student-modal-green-bottom)" />
              </svg>

              {/* Top-right floating Close button */}
              <button
                type="button"
                onClick={closeViewModal}
                className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-900 shadow-[0_6px_18px_-4px_rgba(2,44,34,0.35)] transition hover:scale-105 hover:bg-emerald-50 hover:text-emerald-900 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5 stroke-[2.5]" />
              </button>

              {/* Scrollable content */}
              <div className="relative z-10 overflow-y-auto px-5 pb-4 pt-6 sm:px-7 sm:pt-7">
                {/* Header */}
                <div className="mb-6 flex items-center gap-4 pr-12">
                  <div className="shrink-0 rounded-full bg-gradient-to-br from-amber-200 via-yellow-500 to-amber-700 p-[3px] shadow-[0_10px_24px_-6px_rgba(6,78,59,0.45)]">
                    {selectedStudent.avatar ? (
                      <img
                        src={selectedStudent.avatar}
                        alt={selectedStudent.name || 'Student'}
                        className="h-[70px] w-[70px] rounded-full object-cover sm:h-[78px] sm:w-[78px]"
                      />
                    ) : (
                      <div className="flex h-[70px] w-[70px] items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 via-emerald-700 to-green-950 text-3xl font-extrabold text-white sm:h-[78px] sm:w-[78px] sm:text-4xl">
                        {selectedStudent.name?.trim()?.[0]?.toUpperCase() || 'S'}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2
                        id="view-student-modal-title"
                        className="truncate text-xl font-extrabold tracking-tight text-slate-950 sm:text-[26px]"
                      >
                        {selectedStudent.name || 'Unnamed student'}
                      </h2>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide ${
                          isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isActive ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {selectedStudent.status || 'active'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-emerald-700 sm:text-[15px]">
                      Learner #{selectedStudent.id}
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Email & Last Active cards */}
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-100/90 bg-white/95 px-4 py-3.5 shadow-[0_8px_22px_-10px_rgba(6,78,59,0.16)]">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-emerald-100 bg-emerald-50 text-emerald-700">
                        <Mail className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Email</p>
                        <a
                          href={`mailto:${selectedStudent.email}`}
                          className="mt-0.5 block truncate text-[13.5px] font-semibold text-slate-900 hover:text-emerald-700"
                          title={selectedStudent.email}
                        >
                          {selectedStudent.email || 'Email unavailable'}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-100/90 bg-white/95 px-4 py-3.5 shadow-[0_8px_22px_-10px_rgba(6,78,59,0.16)]">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-emerald-100 bg-emerald-50 text-emerald-700">
                        <Clock3 className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Last Active</p>
                        <p className="mt-0.5 truncate text-[14px] font-bold text-slate-900">
                          {selectedStudent.last_active || 'Recently'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Average Learning Progress card */}
                  <div className="flex items-center gap-4 rounded-2xl border border-emerald-100/90 bg-white/95 px-4 py-4 shadow-[0_8px_22px_-10px_rgba(6,78,59,0.16)] sm:px-5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center text-emerald-950">
                      <GraduationCap className="h-11 w-11 fill-emerald-950 stroke-emerald-950 stroke-[1.2]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Average Learning Progress
                        </span>
                        <span className="text-xl font-extrabold tabular-nums text-emerald-700 sm:text-2xl">
                          {progressPercent}%
                        </span>
                      </div>
                      <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full border border-emerald-100/80 bg-emerald-50">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-900 via-emerald-600 to-green-400 transition-all duration-500"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Enrolled Courses container */}
                  <div className="rounded-2xl border border-emerald-100/90 bg-white/90 p-4 shadow-[0_8px_24px_-10px_rgba(6,78,59,0.14)] sm:p-5">
                    <div className="mb-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <BookOpen className="h-5 w-5 text-emerald-950" />
                        <span className="text-[13px] font-extrabold uppercase tracking-wide text-slate-950">
                          Enrolled Courses
                        </span>
                      </div>
                      <span className="rounded-full bg-emerald-100/80 px-3 py-1 text-[11px] font-bold text-emerald-800">
                        {enrolledList.length} {enrolledList.length === 1 ? 'Course' : 'Courses'}
                      </span>
                    </div>

                    {enrolledList.length > 0 ? (
                      <ul className="space-y-2.5">
                        {enrolledList.map((courseTitle, index) => {
                          const matchedCourse = courses.find(
                            (c) => c.title.trim().toLowerCase() === courseTitle.trim().toLowerCase()
                          );
                          const subtitle =
                            matchedCourse?.subtitle ||
                            matchedCourse?.description ||
                            'Enrolled learning program';

                          return (
                            <li
                              key={`${courseTitle}-${index}`}
                              className="flex items-center gap-3.5 rounded-2xl border border-emerald-100/90 bg-white p-2.5 shadow-[0_4px_14px_-6px_rgba(6,78,59,0.12)] transition hover:border-emerald-200 hover:shadow-[0_8px_20px_-8px_rgba(6,78,59,0.18)] sm:p-3"
                            >
                              <div className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-emerald-100 bg-gradient-to-br from-emerald-950 via-emerald-700 to-green-500">
                                {matchedCourse?.thumbnail ? (
                                  <img
                                    src={matchedCourse.thumbnail}
                                    alt={courseTitle}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <GraduationCap className="h-7 w-7 text-emerald-100" />
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-extrabold text-slate-950 sm:text-[15px]" title={courseTitle}>
                                  {courseTitle}
                                </p>
                                <p className="mt-0.5 truncate text-xs text-slate-500" title={subtitle}>
                                  {subtitle}
                                </p>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 sm:px-3 sm:py-1.5 sm:text-xs">
                                  <CheckCircle2 className="h-4 w-4 fill-emerald-600 text-white" />
                                  <span>Enrolled</span>
                                </span>
                                <ChevronRight className="h-4 w-4 text-emerald-700" />
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-4 py-6 text-center text-xs font-medium italic text-slate-500">
                        No courses enrolled
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="relative z-10 flex flex-wrap items-center justify-end gap-2.5 border-t border-emerald-100/80 px-5 py-4 sm:px-7">
                <button
                  type="button"
                  onClick={() => {
                    const student = selectedStudent;
                    setSelectedStudent(null);
                    setAssignedTarget(student);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-5 py-2.5 text-sm font-bold text-emerald-800 shadow-xs transition hover:border-emerald-300 hover:bg-emerald-100 cursor-pointer"
                >
                  <Table2 className="h-4 w-4" />
                  <span>Assigned</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const student = selectedStudent;
                    setSelectedStudent(null);
                    setAssignTarget(student);
                    setAssignCourseId(courses[0] ? String(courses[0].id) : '');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/20 bg-white px-5 py-2.5 text-sm font-bold text-emerald-800 shadow-xs transition hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Assign Course</span>
                </button>
                <button
                  type="button"
                  onClick={closeViewModal}
                  className="rounded-full bg-gradient-to-r from-emerald-600 via-emerald-700 to-green-900 px-8 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_rgba(6,95,70,0.5)] transition hover:from-emerald-500 hover:via-emerald-600 hover:to-green-800 active:scale-[0.98] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Create Student Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={closeCreateModal}
        >
          <div
            ref={createModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-student-modal-title"
            className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeCreateModal}
              className="absolute right-5 top-5 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-6 space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-teal-800 border border-teal-200">
                <UserPlus className="h-3.5 w-3.5" />
                <span>Staff Student Provisioning</span>
              </div>
              <h2 id="create-student-modal-title" className="text-xl font-black text-slate-900">Create New Student Account</h2>
              <p className="text-xs text-slate-500">
                Create student credentials on behalf of the learner. Public self-registration is disabled.
              </p>
            </div>

            {createError && (
              <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateStudent} autoComplete="off" className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">First Name *</label>
                  <input
                    type="text"
                    name="student_first_name"
                    autoComplete="off"
                    required
                    value={studentForm.first_name}
                    onChange={(e) => setStudentForm({ ...studentForm, first_name: e.target.value })}
                    placeholder="e.g. Priya"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Last Name *</label>
                  <input
                    type="text"
                    name="student_last_name"
                    autoComplete="off"
                    required
                    value={studentForm.last_name}
                    onChange={(e) => setStudentForm({ ...studentForm, last_name: e.target.value })}
                    placeholder="e.g. Sharma"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Email Address *</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      name="student_email"
                      autoComplete="off"
                      required
                      value={studentForm.email}
                      onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                      placeholder="student@example.com"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3.5 py-2.5 text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Username (Optional)</label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      name="student_username"
                      autoComplete="off"
                      value={studentForm.username}
                      onChange={(e) => setStudentForm({ ...studentForm, username: e.target.value })}
                      placeholder="Auto-generated if blank"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3.5 py-2.5 text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Password *</label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="student_password"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={studentForm.password}
                      onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })}
                      placeholder="Min 8 characters"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-10 py-2.5 text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Phone Number</label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={studentForm.phone}
                      onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                      placeholder="+91 9876543210"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3.5 py-2.5 text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Enroll in Course (Optional)</label>
                  <select
                    value={studentForm.course_id}
                    onChange={(e) => setStudentForm({ ...studentForm, course_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
                  >
                    <option value="">No initial course enrollment</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Account Status</label>
                  <select
                    value={studentForm.status}
                    onChange={(e) => setStudentForm({ ...studentForm, status: e.target.value as 'active' | 'inactive' })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-semibold text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Qualification / Batch Note (Optional)</label>
                <input
                  type="text"
                  value={studentForm.qualification}
                  onChange={(e) => setStudentForm({ ...studentForm, qualification: e.target.value })}
                  placeholder="e.g. B.Tech CSE • Batch 2026"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-teal-700/20 transition hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                >
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{creating ? 'Creating Student...' : 'Create Student'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {assignTarget && (() => {
        const selectedCourse = courses.find((c) => String(c.id) === String(assignCourseId));
        const alreadyEnrolled = Boolean(
          selectedCourse &&
            (assignTarget.enrolled_courses ?? []).some(
              (title) => title.trim().toLowerCase() === selectedCourse.title.trim().toLowerCase()
            )
        );
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            onClick={closeAssignModal}
          >
            <form
              ref={assignModalRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="assign-course-modal-title"
              onSubmit={handleAssignCourse}
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[92vh] w-full max-w-[540px] flex-col overflow-hidden rounded-[28px] border border-emerald-200/80 bg-gradient-to-b from-[#fbfefc] via-white to-[#f5fbf7] shadow-[0_24px_60px_-12px_rgba(6,78,59,0.3)] focus:outline-none"
            >
              {/* Decorative Top-Right Green & Gold Wave */}
              <svg
                aria-hidden="true"
                viewBox="0 0 600 170"
                preserveAspectRatio="none"
                className="pointer-events-none absolute right-0 top-0 z-0 h-40 w-full"
              >
                <defs>
                  <linearGradient id="assign-modal-green-top-1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
                    <stop offset="55%" stopColor="#059669" stopOpacity="0.72" />
                    <stop offset="100%" stopColor="#065f46" stopOpacity="0.96" />
                  </linearGradient>
                  <linearGradient id="assign-modal-green-top-2" x1="15%" y1="0%" x2="100%" y2="85%">
                    <stop offset="0%" stopColor="#34d399" stopOpacity="0.35" />
                    <stop offset="50%" stopColor="#059669" stopOpacity="0.92" />
                    <stop offset="100%" stopColor="#064e3b" stopOpacity="1" />
                  </linearGradient>
                  <linearGradient id="assign-modal-gold-top" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.05" />
                    <stop offset="28%" stopColor="#fbbf24" stopOpacity="0.95" />
                    <stop offset="62%" stopColor="#eab308" stopOpacity="1" />
                    <stop offset="100%" stopColor="#b45309" stopOpacity="1" />
                  </linearGradient>
                </defs>
                <path d="M270,0 L600,0 L600,122 C510,112 445,70 378,104 C355,115 335,108 270,0 Z" fill="url(#assign-modal-green-top-1)" />
                <path d="M350,0 L600,0 L600,92 C525,84 470,92 392,126 C445,70 475,32 522,0 Z" fill="url(#assign-modal-green-top-2)" />
                <path d="M342,0 L600,0 L600,78 C540,74 485,80 415,116 C435,80 452,42 480,0 Z" fill="url(#assign-modal-green-top-2)" opacity="0.55" />
                <path d="M398,132 C468,90 532,80 600,100 L600,122 C534,98 472,104 398,132 Z" fill="url(#assign-modal-gold-top)" />
              </svg>

              {/* Decorative Bottom-Left Green & Gold Wave */}
              <svg
                aria-hidden="true"
                viewBox="0 0 260 110"
                preserveAspectRatio="none"
                className="pointer-events-none absolute bottom-0 left-0 z-0 h-24 w-48"
              >
                <defs>
                  <linearGradient id="assign-modal-green-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#047857" />
                    <stop offset="100%" stopColor="#022c22" />
                  </linearGradient>
                  <linearGradient id="assign-modal-gold-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fde047" />
                    <stop offset="50%" stopColor="#eab308" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                </defs>
                <path d="M0,18 C34,64 98,92 186,110 L132,110 C68,98 24,78 0,44 Z" fill="url(#assign-modal-gold-bottom)" />
                <path d="M0,40 C30,80 78,100 138,110 L0,110 Z" fill="url(#assign-modal-green-bottom)" />
              </svg>

              {/* Top-right floating Close button */}
              <button
                type="button"
                onClick={closeAssignModal}
                aria-label="Close modal"
                className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-900 shadow-[0_6px_18px_-4px_rgba(2,44,34,0.35)] transition hover:scale-105 hover:bg-emerald-50 hover:text-emerald-900 cursor-pointer"
              >
                <X className="h-5 w-5 stroke-[2.5]" />
              </button>

              {/* Body */}
              <div className="relative z-10 overflow-y-auto px-5 pb-5 pt-6 sm:px-7 sm:pt-7">
                {/* Header */}
                <div className="mb-6 flex items-center gap-4 pr-12">
                  <div className="shrink-0 rounded-full bg-gradient-to-br from-amber-200 via-yellow-500 to-amber-700 p-[3px] shadow-[0_10px_24px_-6px_rgba(6,78,59,0.45)]">
                    {assignTarget.avatar ? (
                      <img
                        src={assignTarget.avatar}
                        alt={assignTarget.name || 'Student'}
                        className="h-14 w-14 rounded-full object-cover sm:h-16 sm:w-16"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 via-emerald-700 to-green-950 text-2xl font-extrabold text-white sm:h-16 sm:w-16">
                        {assignTarget.name?.trim()?.[0]?.toUpperCase() || 'S'}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        id="assign-course-modal-title"
                        className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-[22px]"
                      >
                        Assign Course Access
                      </h3>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Enroll
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-emerald-800 sm:text-[13px]" title={`${assignTarget.name} (${assignTarget.email})`}>
                      {assignTarget.name} <span className="font-medium text-slate-500">({assignTarget.email})</span>
                    </p>
                  </div>
                </div>

                {/* Course Selection Card */}
                <div className="space-y-4 rounded-2xl border border-emerald-100/90 bg-white/95 p-4 shadow-[0_8px_22px_-10px_rgba(6,78,59,0.16)] sm:p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-100 bg-emerald-50 text-emerald-700">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div>
                      <label
                        htmlFor="assign-course-select"
                        className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500"
                      >
                        Select Course <span className="text-emerald-700">*</span>
                      </label>
                      <p className="text-xs text-slate-400">
                        Grant this learner immediate access to the selected program.
                      </p>
                    </div>
                  </div>

                  <div className="relative">
                    <select
                      id="assign-course-select"
                      required
                      value={assignCourseId}
                      onChange={(e) => setAssignCourseId(e.target.value)}
                      className="h-12 w-full rounded-xl border border-emerald-200/90 bg-emerald-50/40 px-4 pr-10 text-sm font-bold text-slate-900 outline-none transition focus:border-emerald-600 focus:bg-white focus:ring-4 focus:ring-emerald-500/15"
                    >
                      <option value="">Choose a course...</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>{c.title}</option>
                      ))}
                    </select>
                  </div>

                  {selectedCourse && (
                    <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-100/90 bg-white p-2.5 shadow-[0_4px_14px_-6px_rgba(6,78,59,0.12)] sm:p-3">
                      <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-emerald-100 bg-gradient-to-br from-emerald-950 via-emerald-700 to-green-500">
                        {selectedCourse.thumbnail ? (
                          <img
                            src={selectedCourse.thumbnail}
                            alt={selectedCourse.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <GraduationCap className="h-6 w-6 text-emerald-100" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-slate-950" title={selectedCourse.title}>
                          {selectedCourse.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {selectedCourse.subtitle || selectedCourse.description || 'Learning program ready for assignment'}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                          alreadyEnrolled
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        <CheckCircle2 className={`h-3.5 w-3.5 ${alreadyEnrolled ? 'text-amber-600' : 'fill-emerald-600 text-white'}`} />
                        <span>{alreadyEnrolled ? 'Enrolled' : 'Selected'}</span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="relative z-10 flex items-center justify-end gap-3 border-t border-emerald-100/80 px-5 py-4 sm:px-7">
                <button
                  type="button"
                  onClick={closeAssignModal}
                  className="rounded-full border border-emerald-200/90 bg-white px-6 py-2.5 text-sm font-bold text-slate-700 shadow-xs transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigning || !assignCourseId}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-600 via-emerald-700 to-green-900 px-8 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_rgba(6,95,70,0.5)] transition hover:from-emerald-500 hover:via-emerald-600 hover:to-green-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  {assigning && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{assigning ? 'Assigning...' : 'Grant Access'}</span>
                </button>
              </div>
            </form>
          </div>
        );
      })()}

      {/* Assigned Courses Table Modal */}
      {assignedTarget && (() => {
        const assignedRows = assignedTarget.assigned_courses && assignedTarget.assigned_courses.length > 0
          ? assignedTarget.assigned_courses
          : (assignedTarget.enrolled_courses ?? []).map((title, idx) => ({
              id: -(idx + 1),
              course_id: 0,
              course_title: title,
              status: 'active',
              enrolled_at: '—',
              enrolled_by_name: '—',
              progress_percent: 0,
            }));

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
            onClick={closeAssignedModal}
          >
            <div
              ref={assignedModalRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="assigned-courses-modal-title"
              onClick={(e) => e.stopPropagation()}
              className="relative flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden rounded-[28px] border border-emerald-200/80 bg-gradient-to-b from-[#fbfefc] via-white to-[#f5fbf7] shadow-[0_24px_60px_-12px_rgba(6,78,59,0.3)] focus:outline-none"
            >
              {/* Decorative Top-Right Green & Gold Wave */}
              <svg
                aria-hidden="true"
                viewBox="0 0 600 170"
                preserveAspectRatio="none"
                className="pointer-events-none absolute right-0 top-0 z-0 h-40 w-full"
              >
                <defs>
                  <linearGradient id="assigned-modal-green-top-1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
                    <stop offset="55%" stopColor="#059669" stopOpacity="0.72" />
                    <stop offset="100%" stopColor="#065f46" stopOpacity="0.96" />
                  </linearGradient>
                  <linearGradient id="assigned-modal-green-top-2" x1="15%" y1="0%" x2="100%" y2="85%">
                    <stop offset="0%" stopColor="#34d399" stopOpacity="0.35" />
                    <stop offset="50%" stopColor="#059669" stopOpacity="0.92" />
                    <stop offset="100%" stopColor="#064e3b" stopOpacity="1" />
                  </linearGradient>
                  <linearGradient id="assigned-modal-gold-top" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.05" />
                    <stop offset="28%" stopColor="#fbbf24" stopOpacity="0.95" />
                    <stop offset="62%" stopColor="#eab308" stopOpacity="1" />
                    <stop offset="100%" stopColor="#b45309" stopOpacity="1" />
                  </linearGradient>
                </defs>
                <path d="M270,0 L600,0 L600,122 C510,112 445,70 378,104 C355,115 335,108 270,0 Z" fill="url(#assigned-modal-green-top-1)" />
                <path d="M350,0 L600,0 L600,92 C525,84 470,92 392,126 C445,70 475,32 522,0 Z" fill="url(#assigned-modal-green-top-2)" />
                <path d="M342,0 L600,0 L600,78 C540,74 485,80 415,116 C435,80 452,42 480,0 Z" fill="url(#assigned-modal-green-top-2)" opacity="0.55" />
                <path d="M398,132 C468,90 532,80 600,100 L600,122 C534,98 472,104 398,132 Z" fill="url(#assigned-modal-gold-top)" />
              </svg>

              {/* Decorative Bottom-Left Green & Gold Wave */}
              <svg
                aria-hidden="true"
                viewBox="0 0 260 110"
                preserveAspectRatio="none"
                className="pointer-events-none absolute bottom-0 left-0 z-0 h-24 w-48"
              >
                <defs>
                  <linearGradient id="assigned-modal-green-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#047857" />
                    <stop offset="100%" stopColor="#022c22" />
                  </linearGradient>
                  <linearGradient id="assigned-modal-gold-bottom" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fde047" />
                    <stop offset="50%" stopColor="#eab308" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                </defs>
                <path d="M0,18 C34,64 98,92 186,110 L132,110 C68,98 24,78 0,44 Z" fill="url(#assigned-modal-gold-bottom)" />
                <path d="M0,40 C30,80 78,100 138,110 L0,110 Z" fill="url(#assigned-modal-green-bottom)" />
              </svg>

              {/* Top-right floating Close button */}
              <button
                type="button"
                onClick={closeAssignedModal}
                aria-label="Close modal"
                className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-900 shadow-[0_6px_18px_-4px_rgba(2,44,34,0.35)] transition hover:scale-105 hover:bg-emerald-50 hover:text-emerald-900 cursor-pointer"
              >
                <X className="h-5 w-5 stroke-[2.5]" />
              </button>

              {/* Scrollable body */}
              <div className="relative z-10 overflow-y-auto px-5 pb-5 pt-6 sm:px-7 sm:pt-7">
                {/* Header */}
                <div className="mb-6 flex items-center gap-4 pr-12">
                  <div className="shrink-0 rounded-full bg-gradient-to-br from-amber-200 via-yellow-500 to-amber-700 p-[3px] shadow-[0_10px_24px_-6px_rgba(6,78,59,0.45)]">
                    {assignedTarget.avatar ? (
                      <img
                        src={assignedTarget.avatar}
                        alt={assignedTarget.name || 'Student'}
                        className="h-14 w-14 rounded-full object-cover sm:h-16 sm:w-16"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 via-emerald-700 to-green-950 text-2xl font-extrabold text-white sm:h-16 sm:w-16">
                        {assignedTarget.name?.trim()?.[0]?.toUpperCase() || 'S'}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        id="assigned-courses-modal-title"
                        className="text-xl font-extrabold tracking-tight text-slate-950 sm:text-[22px]"
                      >
                        Assigned Courses
                      </h3>
                      <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-100/90 px-3 py-0.5 text-[11px] font-bold text-emerald-800">
                        {assignedRows.length} {assignedRows.length === 1 ? 'Course' : 'Courses'}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-emerald-800 sm:text-[13px]">
                      {assignedTarget.name} <span className="font-medium text-slate-500">({assignedTarget.email})</span>
                    </p>
                  </div>
                </div>

                {/* Table Card */}
                <div className="overflow-hidden rounded-2xl border border-emerald-100/90 bg-white/95 shadow-[0_8px_24px_-10px_rgba(6,78,59,0.16)]">
                  {assignedRows.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left">
                        <thead>
                          <tr className="border-b border-emerald-100 bg-emerald-50/70">
                            <th className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-900/70">Course</th>
                            <th className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-900/70">Assigned By</th>
                            <th className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-900/70">Enrolled Date</th>
                            <th className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-900/70">Progress</th>
                            <th className="px-4 py-3 text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald-900/70">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-emerald-50">
                          {assignedRows.map((row) => (
                            <tr key={row.id} className="transition-colors hover:bg-emerald-50/40">
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-2.5">
                                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100">
                                    <BookOpen className="h-4 w-4" />
                                  </div>
                                  <span className="max-w-44 truncate text-xs font-extrabold text-slate-900" title={row.course_title}>
                                    {row.course_title}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-xs font-semibold text-slate-600">
                                {row.enrolled_by_name || '—'}
                              </td>
                              <td className="px-4 py-3.5 text-xs font-semibold text-slate-600">
                                <div className="flex items-center gap-1.5">
                                  <Calendar className="h-3.5 w-3.5 text-emerald-600/70" />
                                  <span>{row.enrolled_at || '—'}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="w-24">
                                  <div className="mb-1 flex items-center justify-between">
                                    <span className="text-[11px] font-extrabold tabular-nums text-emerald-700">
                                      {Math.min(100, Math.max(0, row.progress_percent ?? 0))}%
                                    </span>
                                  </div>
                                  <div className="h-2 overflow-hidden rounded-full bg-emerald-50 border border-emerald-100/80">
                                    <div
                                      className="h-full rounded-full bg-gradient-to-r from-emerald-800 via-emerald-600 to-green-400"
                                      style={{ width: `${Math.min(100, Math.max(0, row.progress_percent ?? 0))}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                                    row.status === 'completed'
                                      ? 'border-emerald-300 bg-emerald-100 text-emerald-800'
                                      : row.status === 'active'
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                        : 'border-slate-200 bg-slate-50 text-slate-500'
                                  }`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      row.status === 'active' || row.status === 'completed'
                                        ? 'bg-emerald-500'
                                        : 'bg-slate-400'
                                    }`}
                                  />
                                  {row.status || 'active'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="px-6 py-10 text-center">
                      <BookOpen className="mx-auto h-8 w-8 text-emerald-200" />
                      <p className="mt-2.5 text-sm font-bold text-slate-700">No assigned courses yet</p>
                      <p className="mt-1 text-xs text-slate-400">Use Assign Course to grant this learner access.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="relative z-10 flex flex-wrap items-center justify-end gap-2.5 border-t border-emerald-100/80 px-5 py-4 sm:px-7">
                <button
                  type="button"
                  onClick={() => {
                    const student = assignedTarget;
                    setAssignedTarget(null);
                    setAssignTarget(student);
                    setAssignCourseId(courses[0] ? String(courses[0].id) : '');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-white px-5 py-2.5 text-sm font-bold text-emerald-800 shadow-xs transition hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Assign Course</span>
                </button>
                <button
                  type="button"
                  onClick={closeAssignedModal}
                  className="rounded-full bg-gradient-to-r from-emerald-600 via-emerald-700 to-green-900 px-8 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_rgba(6,95,70,0.5)] transition hover:from-emerald-500 hover:via-emerald-600 hover:to-green-800 active:scale-[0.98] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
