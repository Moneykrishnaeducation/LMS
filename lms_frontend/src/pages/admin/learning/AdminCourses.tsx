import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  BookOpen, 
  Search, 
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
  ChevronRight
} from 'lucide-react';
import { api } from '../../../services/api';
import { Course, CoursesPageStats } from '../../../types';
import { useAuth } from '../../../context/AuthContext';

export const AdminCourses: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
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
    setReloadKey((k) => k + 1);
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startItem = totalCount === 0 ? 0 : (safeCurrentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min((safeCurrentPage - 1) * itemsPerPage + courses.length, totalCount);

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 sm:pb-6 border-b border-slate-200">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Curriculum Governance</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Course Catalog & Moderation
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Audit instructor curriculum submissions, verify video compliance, track staff updates, and approve public catalog listings.
          </p>
        </div>

        <Link
          to="/admin/course-create"
          className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 shrink-0 whitespace-nowrap cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Create Course & Upload Videos</span>
        </Link>
      </div>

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
          <p className="text-xl sm:text-2xl font-black text-indigo-600 mt-1">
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
          <input
            type="text"
            placeholder="Search title, instructor, staff, category..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5 min-w-0">
            <span className="text-[11px] sm:text-xs text-slate-500 font-semibold sm:font-medium shrink-0">Review:</span>
            <select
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
            <span className="text-[11px] sm:text-xs text-slate-500 font-semibold sm:font-medium shrink-0">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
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
          <div className="p-8 text-center text-xs text-slate-400">Loading platform courses...</div>
        ) : courses.length === 0 ? (
          <div className="p-10 sm:p-12 text-center text-slate-400">
            <BookOpen className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-xs font-semibold">No courses found matching filter criteria</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-4 sm:px-6 py-3.5 whitespace-nowrap">Course Program</th>
                  <th className="px-4 sm:px-6 py-3.5 whitespace-nowrap">Instructor</th>
                  <th className="px-4 sm:px-6 py-3.5 whitespace-nowrap">Category & Tier</th>
                  <th className="px-4 sm:px-6 py-3.5 whitespace-nowrap">Updated By Staff</th>
                  <th className="px-4 sm:px-6 py-3.5 whitespace-nowrap">QA Status</th>
                  <th className="px-4 sm:px-6 py-3.5 text-right whitespace-nowrap">Moderation Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {courses.map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 sm:px-6 py-3.5 sm:py-4 align-middle">
                      <div className="flex items-center gap-3 min-w-[220px] max-w-xs">
                        {course.thumbnail ? (
                          <img
                            src={course.thumbnail}
                            alt={course.title}
                            className="w-14 h-9 rounded-lg object-cover shrink-0 border border-slate-200 shadow-2xs"
                          />
                        ) : (
                          <div className="w-14 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200">
                            <BookOpen className="w-4 h-4 text-slate-400" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <Link
                            to={`/courses/${course.id}`}
                            className="font-bold text-slate-900 hover:text-indigo-600 transition-colors line-clamp-1 block"
                          >
                            {course.title}
                          </Link>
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
                          <div className="w-7 h-7 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center text-[10px] font-bold shrink-0">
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
                      <div className="flex flex-col gap-1 min-w-[180px]">
                        <div className="flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="font-bold text-slate-900 leading-tight truncate max-w-[165px]">
                            {course.updated_by_name || course.instructor_name || 'Staff Member'}
                          </span>
                        </div>
                        {(course.updated_by_email || course.instructor_email) ? (
                          <div className="flex items-center gap-1 text-[11px] text-slate-500 font-normal">
                            <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                            <a
                              href={`mailto:${course.updated_by_email || course.instructor_email}`}
                              className="hover:text-indigo-600 transition-colors truncate max-w-[190px]"
                              title={course.updated_by_email || course.instructor_email}
                            >
                              {course.updated_by_email || course.instructor_email}
                            </a>
                          </div>
                        ) : null}
                        {course.updated_at && (
                          <span className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                            Updated: {new Date(course.updated_at).toLocaleDateString(undefined, { 
                              month: 'short', 
                              day: 'numeric', 
                              year: 'numeric' 
                            })}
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
                        <Link
                          to={`/admin/course-edit/${course.id}`}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                          title="Upload Videos & Manage Curriculum"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Upload Videos</span>
                        </Link>

                        <Link
                          to={`/courses/${course.id}`}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                          title="Preview Course"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </Link>

                        {course.approval_status !== 'approved' && (
                          <button
                            onClick={() => handleUpdateApproval(course.id, 'approved')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                        )}

                        {course.approval_status !== 'rejected' && (
                          <button
                            onClick={() => handleUpdateApproval(course.id, 'rejected')}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 disabled:opacity-40 disabled:hover:bg-white text-xs font-bold text-slate-700 flex items-center gap-1 shadow-2xs cursor-pointer disabled:cursor-not-allowed transition-all"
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
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'bg-white hover:bg-indigo-50 text-slate-700 border border-slate-200'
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
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 disabled:opacity-40 disabled:hover:bg-white text-xs font-bold text-slate-700 flex items-center gap-1 shadow-2xs cursor-pointer disabled:cursor-not-allowed transition-all"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
