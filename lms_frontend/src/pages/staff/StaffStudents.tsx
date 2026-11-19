import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Search, Mail, MessageSquare, BookOpen, GraduationCap, Clock3, UserCheck } from 'lucide-react';
import { api } from '../../services/api';
import { StaffStudent } from '../../types';

export const StaffStudents: React.FC = () => {
  const [students, setStudents] = useState<StaffStudent[]>([]);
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
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-950 via-emerald-950 to-green-900 px-5 py-6 text-white shadow-xl shadow-emerald-950/10 sm:px-8 sm:py-8">
        <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="absolute bottom-[-9rem] left-1/3 h-64 w-64 rounded-full bg-lime-300/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-emerald-100 backdrop-blur">
              <Users className="h-3.5 w-3.5" />
              Learner directory
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Student roster</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50/75">
              Monitor enrollment, learning progress, recent activity, and direct communication.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-200" />
            <input
              type="text"
              placeholder="Search name or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 w-full rounded-xl border border-white/15 bg-white/10 pl-10 pr-4 text-sm text-white outline-none backdrop-blur placeholder:text-emerald-100/50 focus:border-emerald-300"
            />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total students', value: totalCount, icon: GraduationCap, accent: 'text-slate-900' },
          { label: 'Active learners', value: summary.active_count, icon: UserCheck, accent: 'text-emerald-700' },
          { label: 'Course enrollments', value: summary.course_enrollment_count, icon: BookOpen, accent: 'text-slate-900' },
          { label: 'Average progress', value: `${summary.average_progress}%`, icon: Clock3, accent: 'text-emerald-700' },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <div key={metric.label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{metric.label}</p>
                  <p className={`mt-2 text-2xl font-black ${metric.accent}`}>{metric.value}</p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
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
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="overflow-x-auto">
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
        ) : (
          <div className="overflow-x-auto">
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
                        className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700"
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
                    <tr key={student.id} className="group transition-colors hover:bg-emerald-50/35">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {student.avatar ? (
                            <img
                              src={student.avatar}
                              alt={student.name || 'Student'}
                              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-emerald-100"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-black text-emerald-800">
                              {student.name?.trim()?.[0]?.toUpperCase() || 'S'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="max-w-44 truncate text-sm font-black text-slate-900">
                              {student.name || 'Unnamed student'}
                            </p>
                            <p className="mt-0.5 text-[10px] font-bold text-emerald-700">Learner #{student.id}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <a
                          href={`mailto:${student.email}`}
                          className="flex max-w-48 items-center gap-1.5 truncate text-xs font-semibold text-slate-600 hover:text-emerald-700"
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
                              <p className="mt-1 text-[10px] font-bold text-emerald-700">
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
                            <span className="text-xs font-black text-emerald-700">{student.progress_average ?? 0}%</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-green-600"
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
                        <Link
                          to="/staff/messages"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 text-xs font-bold text-emerald-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Message
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!loading && !loadError && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Rows per page</span>
            <select
              value={pageSize}
              onChange={(event) => setPageSize(Number(event.target.value))}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-700 outline-none focus:border-emerald-500"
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
              className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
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
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'border border-slate-200 text-slate-600 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700'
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
              className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-bold text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
