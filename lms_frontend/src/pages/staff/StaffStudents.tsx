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
  User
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
                    {['Student', 'Email', 'Courses', 'Progress', 'Last Active', 'Status', 'Actions'].map((heading) => (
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
                students.map((student) => (
                  <div key={student.id} className="p-4 space-y-3 hover:bg-teal-50/25 transition-colors">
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
                    </div>

                    <a
                      href={`mailto:${student.email}`}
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

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                        <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                        <span>{student.last_active || 'Recently'}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedStudent(student)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 text-xs font-bold text-teal-800 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
                    </div>
                  </div>
                ))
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
                    <th className="px-5 py-3.5 text-right text-[10px] font-black uppercase tracking-[0.12em] text-slate-400">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loadError ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-14 text-center">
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
                    students.map((student) => (
                      <tr key={student.id} className="group transition-colors hover:bg-teal-50/35">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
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

                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setAssignTarget(student);
                                setAssignCourseId(courses[0] ? String(courses[0].id) : '');
                              }}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-teal-800 cursor-pointer"
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              Assign Course
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedStudent(student)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 text-xs font-bold text-teal-800 shadow-sm transition hover:border-teal-300 hover:bg-teal-50 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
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
      {selectedStudent && (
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
            className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeViewModal}
              className="absolute right-5 top-5 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-6 flex items-center gap-4 pr-8">
              {selectedStudent.avatar ? (
                <img
                  src={selectedStudent.avatar}
                  alt={selectedStudent.name || 'Student'}
                  className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-teal-100"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-teal-100 text-lg font-black text-teal-900">
                  {selectedStudent.name?.trim()?.[0]?.toUpperCase() || 'S'}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="view-student-modal-title" className="truncate text-xl font-black text-slate-900">
                    {selectedStudent.name || 'Unnamed student'}
                  </h2>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${
                      selectedStudent.status === 'active'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        selectedStudent.status === 'active' ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    {selectedStudent.status || 'active'}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-teal-800">Learner #{selectedStudent.id}</p>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Email</p>
                  <a
                    href={`mailto:${selectedStudent.email}`}
                    className="mt-1.5 flex items-center gap-1.5 truncate font-semibold text-slate-700 hover:text-teal-800"
                    title={selectedStudent.email}
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{selectedStudent.email || 'Email unavailable'}</span>
                  </a>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Last Active</p>
                  <div className="mt-1.5 flex items-center gap-1.5 font-semibold text-slate-700">
                    <Clock3 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{selectedStudent.last_active || 'Recently'}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Average Learning Progress
                  </span>
                  <span className="text-sm font-black text-teal-800">
                    {selectedStudent.progress_average ?? 0}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-teal-600 to-teal-700"
                    style={{ width: `${Math.min(100, selectedStudent.progress_average ?? 0)}%` }}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Enrolled Courses
                  </span>
                  <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-black text-teal-800">
                    {selectedStudent.enrolled_courses?.length ?? 0}
                  </span>
                </div>
                {selectedStudent.enrolled_courses?.length ? (
                  <ul className="space-y-2">
                    {selectedStudent.enrolled_courses.map((courseTitle, index) => (
                      <li
                        key={`${courseTitle}-${index}`}
                        className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 font-semibold text-slate-700"
                      >
                        <BookOpen className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                        <span className="truncate" title={courseTitle}>
                          {courseTitle}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="italic text-slate-400">No courses enrolled</p>
                )}
              </div>

              <div className="flex items-center justify-end border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={closeViewModal}
                  className="rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-teal-700/20 transition hover:bg-teal-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleAssignCourse}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Assign Course Access</h3>
                <p className="text-xs text-slate-500 mt-0.5">{assignTarget.name} ({assignTarget.email})</p>
              </div>
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="font-bold text-slate-700">Select Course *</label>
              <select
                required
                value={assignCourseId}
                onChange={(e) => setAssignCourseId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
              >
                <option value="">Choose a course...</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={assigning || !assignCourseId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
              >
                {assigning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{assigning ? 'Assigning...' : 'Grant Access'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
