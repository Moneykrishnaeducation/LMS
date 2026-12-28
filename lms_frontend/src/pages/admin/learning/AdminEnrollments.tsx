import React, { useState, useEffect, useCallback } from 'react';
import { 
  UserCheck, 
  Search, 
  Plus, 
  CheckCircle2, 
  Clock, 
  BookOpen, 
  AlertCircle, 
  RotateCcw, 
  Trash2, 
  TrendingUp,
  X,
  RefreshCw,
  User as UserIcon,
  Ban,
  PlayCircle,
  Eye,
  Calendar,
  Award,
  Mail,
  Shield,
  Layers,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Sparkles,
  SlidersHorizontal
} from 'lucide-react';
import { api } from '../../../services/api';
import { Enrollment, EnrollmentsPageStats, Course, User } from '../../../types';
import { AdminSectionHeader } from '../../../components/admin';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { useFocusTrap } from '../../../hooks/useFocusTrap';

interface ConfirmAction {
  type: 'reset' | 'revoke' | 'reactivate' | 'delete';
  enrollment: Enrollment;
  title: string;
  message: string;
}

export const AdminEnrollments: React.FC = () => {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'progress-high' | 'progress-low' | 'student'>('newest');

  // Backend Pagination & Stats
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalFilteredCount, setTotalFilteredCount] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [stats, setStats] = useState<EnrollmentsPageStats>({
    total_count: 0,
    active_count: 0,
    completed_count: 0,
    cancelled_count: 0,
    avg_progress: 0,
  });
  
  // Modals & Details
  const [showAllEnrollments, setShowAllEnrollments] = useState(false);
  const [expandedCourseId, setExpandedCourseId] = useState<number | null>(null);
  const [allEnrollmentsList, setAllEnrollmentsList] = useState<Enrollment[]>([]);
  const [showManualModal, setShowManualModal] = useState(false);
  const [confirmModal, setConfirmModal] = useState<ConfirmAction | null>(null);
  const [viewDetailsEnrollment, setViewDetailsEnrollment] = useState<Enrollment | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Manual admission form
  const [selectedStudent, setSelectedStudent] = useState<number>(0);
  const [selectedCourse, setSelectedCourse] = useState<number>(0);
  const [enrolledByCourse, setEnrolledByCourse] = useState<Record<number, number[]>>({});

  const showNotification = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadReferenceData = useCallback(async () => {
    try {
      const [coursePage, userPage, allEnrollments] = await Promise.all([
        api.getCoursesPaginated({ page: 1, page_size: 100 }),
        api.getUsersPaginated({ page: 1, page_size: 100, role: 'student' }),
        api.getEnrollments().catch(() => [] as Enrollment[]),
      ]);
      const courseData = coursePage.results;
      const studentOnlyData = userPage.results.filter(
        (u) => !u.is_superuser && !u.is_staff && String(u.role || 'student').toLowerCase() === 'student'
      );
      const map: Record<number, number[]> = {};
      for (const enr of allEnrollments) {
        if (enr.status === 'cancelled') continue;
        const cid = typeof enr.course === 'object' ? enr.course?.id : enr.course;
        const sid = typeof enr.student === 'object' ? (enr.student as User)?.id : enr.student;
        if (cid && sid) {
          if (!map[cid]) map[cid] = [];
          if (!map[cid].includes(sid)) map[cid].push(sid);
        }
      }
      setEnrolledByCourse(map);
      setAllEnrollmentsList(allEnrollments);
      setCourses(courseData);
      setStudents(studentOnlyData);
      const initialCourseId = courseData[0]?.id || 0;
      const taken = new Set(map[initialCourseId] || []);
      const firstAvailable = studentOnlyData.find((u) => !taken.has(u.id));
      setSelectedStudent((prev) => {
        if (prev && studentOnlyData.some((u) => u.id === prev) && !taken.has(prev)) return prev;
        return firstAvailable ? firstAvailable.id : 0;
      });
      if (courseData.length > 0) {
        setSelectedCourse((prev) => prev || courseData[0].id);
      }
    } catch (err) {
      console.error('Failed to load courses/students reference data', err);
    }
  }, []);

  const loadAll = async () => {
    await loadReferenceData();
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEscapeKey(Boolean(viewDetailsEnrollment || confirmModal || showManualModal), () => {
    if (submittingAction) return;
    setViewDetailsEnrollment(null);
    setConfirmModal(null);
    setShowManualModal(false);
  });

  const detailsModalRef = useFocusTrap<HTMLDivElement>(Boolean(viewDetailsEnrollment && !confirmModal));
  const confirmModalRef = useFocusTrap<HTMLDivElement>(Boolean(confirmModal));
  const manualModalRef = useFocusTrap<HTMLDivElement>(showManualModal);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const loadEnrollmentsPage = async () => {
      setLoading(true);
      try {
        const data = await api.getEnrollmentsPaginated({
          page: currentPage,
          page_size: itemsPerPage,
          search: debouncedSearch,
          status: statusFilter,
          course_id: courseFilter,
          sort_by: sortBy,
          include_stats: true,
        });
        if (!active) return;
        const nextTotalPages = Math.max(1, Math.ceil(data.count / itemsPerPage));
        if (currentPage > nextTotalPages && data.count > 0) {
          setCurrentPage(nextTotalPages);
          return;
        }
        setEnrollments(data.results);
        setTotalFilteredCount(data.count);
        if (data.stats) {
          setStats(data.stats);
        }
      } catch (err) {
        if (!active) return;
        console.error('Failed to load enrollments data', err);
        setEnrollments([]);
        setTotalFilteredCount(0);
        showNotification('error', 'Failed to retrieve enrollments data.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadEnrollmentsPage();
    return () => {
      active = false;
    };
  }, [currentPage, itemsPerPage, debouncedSearch, statusFilter, courseFilter, sortBy, reloadKey]);

  // Action: Reset Progress
  const handleResetProgress = async (enrollment: Enrollment) => {
    setSubmittingAction(true);
    try {
      const ok = await api.resetEnrollmentProgress(enrollment.id);
      if (ok) {
        setEnrollments(prev => prev.map(e => e.id === enrollment.id ? { 
          ...e, 
          progress_percentage: 0, 
          status: 'active',
          completed_at: undefined 
        } : e));
        if (viewDetailsEnrollment?.id === enrollment.id) {
          setViewDetailsEnrollment(prev => prev ? { ...prev, progress_percentage: 0, status: 'active', completed_at: undefined } : null);
        }
        showNotification('success', `Learning progress reset to 0% for "${enrollment.student_name || 'student'}".`);
        setConfirmModal(null);
        setReloadKey((k) => k + 1);
      } else {
        showNotification('error', 'Failed to reset learning progress.');
      }
    } catch (err) {
      console.error('Error resetting progress', err);
      showNotification('error', 'Error resetting learning progress.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Action: Revoke Access
  const handleRevoke = async (enrollment: Enrollment) => {
    setSubmittingAction(true);
    try {
      const ok = await api.revokeEnrollment(enrollment.id);
      if (ok) {
        setEnrollments(prev => prev.map(e => e.id === enrollment.id ? { ...e, status: 'cancelled' } : e));
        if (viewDetailsEnrollment?.id === enrollment.id) {
          setViewDetailsEnrollment(prev => prev ? { ...prev, status: 'cancelled' } : null);
        }
        showNotification('success', `Course access revoked for "${enrollment.student_name || 'student'}".`);
        setConfirmModal(null);
        setReloadKey((k) => k + 1);
      } else {
        showNotification('error', 'Failed to revoke enrollment.');
      }
    } catch (err) {
      console.error('Error revoking enrollment', err);
      showNotification('error', 'Error revoking enrollment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Action: Reactivate / Restore Access
  const handleReactivate = async (enrollment: Enrollment) => {
    setSubmittingAction(true);
    try {
      const ok = await api.reactivateEnrollment(enrollment.id);
      if (ok) {
        setEnrollments(prev => prev.map(e => e.id === enrollment.id ? { ...e, status: 'active' } : e));
        if (viewDetailsEnrollment?.id === enrollment.id) {
          setViewDetailsEnrollment(prev => prev ? { ...prev, status: 'active' } : null);
        }
        showNotification('success', `Course access restored for "${enrollment.student_name || 'student'}".`);
        setConfirmModal(null);
        setReloadKey((k) => k + 1);
      } else {
        showNotification('error', 'Failed to reactivate enrollment.');
      }
    } catch (err) {
      console.error('Error reactivating enrollment', err);
      showNotification('error', 'Error reactivating enrollment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Action: Delete Enrollment
  const handleDelete = async (enrollment: Enrollment) => {
    setSubmittingAction(true);
    try {
      const ok = await api.deleteEnrollment(enrollment.id);
      if (ok) {
        setEnrollments(prev => prev.filter(e => e.id !== enrollment.id));
        if (viewDetailsEnrollment?.id === enrollment.id) {
          setViewDetailsEnrollment(null);
        }
        showNotification('success', `Enrollment record removed successfully.`);
        setConfirmModal(null);
        setReloadKey((k) => k + 1);
      } else {
        showNotification('error', 'Failed to delete enrollment record.');
      }
    } catch (err) {
      console.error('Error deleting enrollment', err);
      showNotification('error', 'Error deleting enrollment.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Confirm Modal Dispatcher
  const handleExecuteConfirmedAction = () => {
    if (!confirmModal) return;
    if (confirmModal.type === 'reset') {
      handleResetProgress(confirmModal.enrollment);
    } else if (confirmModal.type === 'revoke') {
      handleRevoke(confirmModal.enrollment);
    } else if (confirmModal.type === 'reactivate') {
      handleReactivate(confirmModal.enrollment);
    } else if (confirmModal.type === 'delete') {
      handleDelete(confirmModal.enrollment);
    }
  };

  // Manual Admission Form Submission
  const handleManualEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !selectedStudent) return;

    setSubmittingAction(true);
    try {
      await api.enroll(Number(selectedCourse), Number(selectedStudent));
      showNotification('success', 'Student successfully enrolled into course.');
      await loadAll();
      setShowManualModal(false);
    } catch (err) {
      console.error('Failed to manually enroll student', err);
      showNotification('error', 'Failed to grant student admission.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // Dynamic KPI Metrics (from backend stats)
  const totalCount = stats.total_count;
  const activeCount = stats.active_count;
  const completedCount = stats.completed_count;
  const cancelledCount = stats.cancelled_count;
  const avgProgress = stats.avg_progress;

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(totalFilteredCount / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startItem = totalFilteredCount === 0 ? 0 : (safeCurrentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min((safeCurrentPage - 1) * itemsPerPage + enrollments.length, totalFilteredCount);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {feedback && (
        <div 
          className={`p-4 rounded-2xl border flex items-center justify-between shadow-xl transition-all lms-slide-in ${
            feedback.type === 'success' 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span className="text-xs font-semibold">{feedback.message}</span>
          </div>
          <button 
            onClick={() => setFeedback(null)} 
            className="p-1 hover:bg-black/5 rounded-lg text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <AdminSectionHeader
        eyebrow="Admissions & seats"
        title="Platform enrollments ledger"
        description="Monitor course milestones, inspect learner seats, reset progress, and manage admissions."
        actions={
          <>
            <button
              type="button"
              onClick={loadAll}
              title="Refresh ledger"
              aria-label="Refresh enrollments"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:bg-slate-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin text-teal-700' : ''}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowManualModal(true)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Enroll student</span>
            </button>
          </>
        }
      />

      {/* Enhanced KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Active Seats */}
        <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-2xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Active Seats</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{activeCount}</p>
          <div className="flex items-center justify-between text-[11px] mt-1 text-slate-400">
            <span className="text-emerald-600 font-bold">{totalCount} total registered</span>
            <span>{totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0}% active</span>
          </div>
        </div>

        {/* Card 2: Average Completion */}
        <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-2xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Avg Completion</span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center border border-teal-100">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-teal-700 mt-2">{avgProgress}%</p>
          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
            <div 
              className="bg-teal-700 h-full rounded-full transition-all duration-500" 
              style={{ width: `${avgProgress}%` }}
            />
          </div>
        </div>

        {/* Card 3: Completed Courses */}
        <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-2xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Completed Courses</span>
            <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center border border-violet-100">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 mt-2">{completedCount}</p>
          <span className="text-[11px] text-violet-600 font-bold mt-1 block">
            Certificates qualified
          </span>
        </div>

        {/* Card 4: Revoked / Dropped */}
        <div className="p-4 bg-white rounded-3xl border border-slate-200 shadow-2xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Revoked / Dropped</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
              <Ban className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-rose-600 mt-2">{cancelledCount}</p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {totalCount > 0 ? ((cancelledCount / totalCount) * 100).toFixed(1) : '0.0'}% churn rate
          </span>
        </div>
      </div>

      {/* Course-First Drilldown: Show Course List when no course is selected */}
      {courseFilter === 'all' && !showAllEnrollments ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Select a Course to View Enrolled Students</h2>
              <p className="text-xs text-slate-500">Click any course below to inspect and filter its enrolled students.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowAllEnrollments(true)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              View All Enrollments ({totalCount})
            </button>
          </div>

          {courses.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center text-xs text-slate-500">
              No courses found. Create a course first to enroll students.
            </div>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3.5">Course</th>
                      <th className="px-5 py-3.5">Category</th>
                      <th className="px-5 py-3.5">Enrolled Students</th>
                      <th className="px-5 py-3.5">Created By</th>
                      <th className="px-5 py-3.5">Updated By</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {courses.map((course) => {
                      const courseEnrollments = allEnrollmentsList.filter((enr) => {
                        const cid = typeof enr.course === 'object' ? enr.course?.id : enr.course;
                        return cid === course.id;
                      });
                      const isExpanded = expandedCourseId === course.id;
                      return (
                        <React.Fragment key={course.id}>
                          <tr
                            onClick={() => setExpandedCourseId(isExpanded ? null : course.id)}
                            className={`transition-colors cursor-pointer ${
                              isExpanded ? 'bg-teal-50/40' : 'hover:bg-slate-50/70'
                            }`}
                          >
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                {course.thumbnail ? (
                                  <img
                                    src={course.thumbnail}
                                    alt={course.title}
                                    className="h-10 w-16 shrink-0 rounded-lg border border-slate-200 object-cover"
                                  />
                                ) : (
                                  <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                                    <BookOpen className="h-4 w-4" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="font-bold text-slate-900 truncate max-w-xs">{course.title}</p>
                                  <p className="text-[11px] text-slate-500">By {course.instructor_name || 'Administrator'}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700">
                                {course.category?.name || 'General'}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800 border border-teal-200">
                                <UserCheck className="h-3.5 w-3.5" />
                                {courseEnrollments.length} student{courseEnrollments.length === 1 ? '' : 's'}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="font-bold text-slate-900 truncate max-w-[140px]">
                                {course.created_by_name || course.instructor_name || 'Administrator'}
                              </p>
                              {course.created_at && (
                                <p className="text-[10px] text-slate-400 font-mono">
                                  {new Date(course.created_at).toLocaleDateString()}
                                </p>
                              )}
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="font-bold text-slate-900 truncate max-w-[140px]">
                                {course.updated_by_name || course.created_by_name || course.instructor_name || 'Administrator'}
                              </p>
                              {course.updated_at && (
                                <p className="text-[10px] text-slate-400 font-mono">
                                  {new Date(course.updated_at).toLocaleDateString()}
                                </p>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCourse(course.id);
                                    const taken = new Set(enrolledByCourse[course.id] || []);
                                    const firstAvailable = students.find((u) => !taken.has(u.id));
                                    setSelectedStudent(firstAvailable ? firstAvailable.id : 0);
                                    setShowManualModal(true);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-teal-800 cursor-pointer"
                                >
                                  <Plus className="h-3 w-3" /> Enroll
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExpandedCourseId(isExpanded ? null : course.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                  <span>{isExpanded ? 'Hide' : 'Students'}</span>
                                  {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                                </button>
                              </div>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr>
                              <td colSpan={6} className="bg-slate-50/90 px-5 py-4 border-t border-slate-200/80">
                                {courseEnrollments.length === 0 ? (
                                  <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-xs text-slate-500">
                                    No students enrolled in <strong>{course.title}</strong> yet.
                                  </div>
                                ) : (
                                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                    <table className="w-full text-left border-collapse text-xs">
                                      <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                                        <tr>
                                          <th className="px-4 py-2.5">Student / Client</th>
                                          <th className="px-4 py-2.5">Enrolled Date</th>
                                          <th className="px-4 py-2.5">Progress</th>
                                          <th className="px-4 py-2.5">Status</th>
                                          <th className="px-4 py-2.5">Created By</th>
                                          <th className="px-4 py-2.5">Updated By</th>
                                          <th className="px-4 py-2.5 text-right">Actions</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100">
                                        {courseEnrollments.map((enr) => (
                                          <tr key={enr.id} className="hover:bg-slate-50/70">
                                            <td className="px-4 py-2.5">
                                              <p className="font-bold text-slate-900">{enr.student_name || 'Student Learner'}</p>
                                              <p className="text-[11px] text-slate-500">{enr.student_email}</p>
                                            </td>
                                            <td className="px-4 py-2.5 text-slate-600">
                                              {enr.enrolled_at ? new Date(enr.enrolled_at).toLocaleDateString() : '—'}
                                            </td>
                                            <td className="px-4 py-2.5">
                                              <span className="font-bold text-slate-800">{Math.round(enr.progress_percentage || 0)}%</span>
                                            </td>
                                            <td className="px-4 py-2.5">
                                              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                                enr.status === 'active'
                                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                  : enr.status === 'completed'
                                                    ? 'bg-teal-50 text-teal-800 border border-teal-200'
                                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                              }`}>
                                                {enr.status}
                                              </span>
                                            </td>
                                            <td className="px-4 py-2.5">
                                              <p className="font-semibold text-slate-800 truncate max-w-[130px]">{enr.created_by_name || 'Administrator'}</p>
                                            </td>
                                            <td className="px-4 py-2.5">
                                              <p className="font-semibold text-slate-800 truncate max-w-[130px]">{enr.updated_by_name || enr.created_by_name || 'Administrator'}</p>
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                              <div className="inline-flex items-center gap-1.5">
                                                <button
                                                  type="button"
                                                  onClick={() => setViewDetailsEnrollment(enr)}
                                                  className="rounded-lg bg-slate-100 p-1.5 text-slate-600 hover:bg-slate-200 cursor-pointer"
                                                  title="View Details"
                                                >
                                                  <Eye className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setConfirmModal({ type: 'reset', title: 'Reset Student Progress', enrollment: enr, message: `Reset progress for ${enr.student_name} back to 0%?` })}
                                                  className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                                                >
                                                  Reset
                                                </button>
                                                {enr.status !== 'cancelled' ? (
                                                  <button
                                                    type="button"
                                                    onClick={() => setConfirmModal({ type: 'revoke', title: 'Revoke Course Access', enrollment: enr, message: `Revoke course access for ${enr.student_name}?` })}
                                                    className="rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-100 cursor-pointer"
                                                  >
                                                    Revoke
                                                  </button>
                                                ) : (
                                                  <button
                                                    type="button"
                                                    onClick={() => setConfirmModal({ type: 'reactivate', title: 'Restore Course Access', enrollment: enr, message: `Restore course access for ${enr.student_name}?` })}
                                                    className="rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                                  >
                                                    Restore
                                                  </button>
                                                )}
                                                <button
                                                  type="button"
                                                  onClick={() => setConfirmModal({ type: 'delete', title: 'Delete Enrollment', enrollment: enr, message: `Permanently delete enrollment for ${enr.student_name}?` })}
                                                  className="rounded-lg bg-slate-100 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                                  title="Delete"
                                                >
                                                  <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setCourseFilter('all');
                  setShowAllEnrollments(false);
                  setSearch('');
                  setStatusFilter('all');
                  setCurrentPage(1);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Back to Courses
              </button>
              <span className="truncate text-sm font-bold text-slate-900">
                {courseFilter === 'all'
                  ? 'All Enrollments'
                  : courses.find((c) => String(c.id) === courseFilter)?.title || 'Course Enrollments'}
              </span>
            </div>
          </div>

      {/* Modern Filter Toolbar */}
      <div className="space-y-3 bg-white p-4 rounded-3xl border border-slate-200 shadow-2xs">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Search by student name, email, client ID, or course title..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none transition-all placeholder:text-slate-400"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            {search && (
              <button 
                onClick={() => {
                  setSearch('');
                  setCurrentPage(1);
                }}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Course Filter Dropdown */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="flex-1 sm:flex-none text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-700 outline-none focus:border-teal-600 max-w-full sm:max-w-[200px] truncate"
            >
              <option value="all">All Courses ({courses.length})</option>
              {courses.map(c => (
                <option key={c.id} value={String(c.id)}>
                  {c.title}
                </option>
              ))}
            </select>

            {/* Sort Dropdown */}
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as any);
                setCurrentPage(1);
              }}
              className="flex-1 sm:flex-none text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-700 outline-none focus:border-teal-600"
            >
              <option value="newest">Sort: Newest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="progress-high">Sort: Highest Progress</option>
              <option value="progress-low">Sort: Lowest Progress</option>
              <option value="student">Sort: Student Name</option>
            </select>
          </div>
        </div>

        {/* Status Pill Tabs */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
            <button
              onClick={() => {
                setStatusFilter('all');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'all' 
                  ? 'bg-slate-900 text-white shadow-xs' 
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Enrollments ({totalCount})
            </button>
            <button
              onClick={() => {
                setStatusFilter('active');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                statusFilter === 'active' 
                  ? 'bg-emerald-600 text-white shadow-xs' 
                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              Active ({activeCount})
            </button>
            <button
              onClick={() => {
                setStatusFilter('completed');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                statusFilter === 'completed' 
                  ? 'bg-teal-700 text-white shadow-xs' 
                  : 'bg-teal-50 text-teal-800 hover:bg-teal-100'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Completed ({completedCount})
            </button>
            <button
              onClick={() => {
                setStatusFilter('cancelled');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                statusFilter === 'cancelled' 
                  ? 'bg-rose-600 text-white shadow-xs' 
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <Ban className="w-3.5 h-3.5" />
              Revoked / Dropped ({cancelledCount})
            </button>
          </div>

          <span className="text-xs text-slate-400 font-medium hidden sm:inline">
            Showing <span className="font-bold text-slate-700">{totalFilteredCount}</span> records
          </span>
        </div>
      </div>

      {/* Enhanced Table / Mobile Cards */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="px-6 py-16 text-center text-slate-400" role="status">
            <div className="flex flex-col items-center justify-center gap-3">
              <RefreshCw className="w-6 h-6 animate-spin text-teal-700" aria-hidden="true" />
              <span className="text-xs font-semibold">Synchronizing enrollments ledger from database...</span>
            </div>
          </div>
        ) : enrollments.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-400">
            <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center text-xl text-slate-400 mb-1" aria-hidden="true">
                🎓
              </div>
              <p className="text-sm font-bold text-slate-700">No matching enrollments</p>
              <p className="text-xs text-slate-400">
                {search || statusFilter !== 'all' || courseFilter !== 'all'
                  ? 'Try adjusting your search query or reset your filters.'
                  : 'No students are currently enrolled. Click "Enroll student" to register seats.'}
              </p>
              {(search || statusFilter !== 'all' || courseFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => { setSearch(''); setStatusFilter('all'); setCourseFilter('all'); setCurrentPage(1); }}
                  className="mt-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div>
            {/* Mobile & Tablet Cards */}
            <div className="space-y-3 p-3 lg:hidden">
              {enrollments.map((enrollment) => {
                const studentLabel = enrollment.student_name || 'Student Learner';
                const courseTitle = enrollment.course?.title || 'Enrolled Course';
                const progress = Math.round(enrollment.progress_percentage || 0);
                return (
                  <article
                    key={enrollment.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
                  >
                    {/* Header: Student + Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {enrollment.student_avatar ? (
                          <img
                            src={enrollment.student_avatar}
                            alt=""
                            className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover shadow-2xs"
                          />
                        ) : (
                          <div
                            aria-hidden="true"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold"
                          >
                            {studentLabel.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="truncate text-sm font-bold text-slate-900">{studentLabel}</h3>
                            <span className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-500">
                              USR-{(enrollment.student_id || enrollment.student || 1).toString().padStart(4, '0')}
                            </span>
                          </div>
                          {enrollment.student_email ? (
                            <a
                              href={`mailto:${enrollment.student_email}`}
                              className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500 hover:text-teal-700"
                            >
                              <Mail className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                              <span className="truncate">{enrollment.student_email}</span>
                            </a>
                          ) : (
                            <p className="mt-0.5 text-xs text-slate-400">No email registered</p>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {enrollment.status === 'active' && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                            Active
                          </span>
                        )}
                        {enrollment.status === 'completed' && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold text-teal-800">
                            <CheckCircle2 className="h-3 w-3 text-teal-700" aria-hidden="true" />
                            Completed
                          </span>
                        )}
                        {enrollment.status === 'cancelled' && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                            <Ban className="h-3 w-3 text-rose-500" aria-hidden="true" />
                            Revoked
                          </span>
                        )}
                        {enrollment.status === 'expired' && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                            <Clock className="h-3 w-3 text-amber-500" aria-hidden="true" />
                            Expired
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Course */}
                    <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
                      {enrollment.course?.thumbnail ? (
                        <img
                          src={enrollment.course.thumbnail}
                          alt=""
                          className="h-10 w-14 shrink-0 rounded-lg border border-slate-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-teal-400">
                          <BookOpen className="h-4 w-4" aria-hidden="true" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-xs font-bold text-slate-900">{courseTitle}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          By {enrollment.course?.instructor_name || 'Enterprise Faculty'}
                        </p>
                      </div>
                    </div>

                    {/* Meta & Progress */}
                    <dl className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Admitted</dt>
                        <dd className="mt-0.5 flex items-center gap-1 font-semibold text-slate-700">
                          <Calendar className="h-3 w-3 text-slate-400" aria-hidden="true" />
                          <span>
                            {new Date(enrollment.enrolled_at || Date.now()).toLocaleDateString(undefined, {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </span>
                        </dd>
                        <dd className={`mt-0.5 text-[10px] font-bold ${enrollment.completed_at ? 'text-emerald-600' : 'text-slate-400 font-normal'}`}>
                          {enrollment.completed_at
                            ? `Finished: ${new Date(enrollment.completed_at).toLocaleDateString()}`
                            : 'Lifetime Access'}
                        </dd>
                      </div>
                      <div>
                        <dt className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          <span>Progress</span>
                          <span className={progress >= 100 ? 'text-emerald-600 font-black' : 'text-slate-900 font-bold'}>
                            {progress}%
                          </span>
                        </dt>
                        <dd className="mt-1.5">
                          <div className="h-2 w-full overflow-hidden rounded-full border border-slate-200/50 bg-slate-100 p-0.5">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                progress >= 100
                                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                                  : 'bg-gradient-to-r from-teal-600 to-teal-700'
                              }`}
                              style={{ width: `${Math.min(100, enrollment.progress_percentage || 0)}%` }}
                            />
                          </div>
                        </dd>
                      </div>
                    </dl>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setViewDetailsEnrollment(enrollment)}
                        aria-label={`View enrollment details for ${studentLabel}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-teal-50 px-3 text-xs font-bold text-teal-800 transition-colors hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Details</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmModal({
                          type: 'reset',
                          enrollment,
                          title: 'Reset Learning Progress',
                          message: `Are you sure you want to reset learning progress for "${enrollment.student_name || 'this student'}" on "${enrollment.course?.title || 'this course'}" back to 0%? All completed lessons for this course will be cleared.`
                        })}
                        aria-label={`Reset progress for ${studentLabel}`}
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-slate-100 px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                        <span>Reset</span>
                      </button>

                      {enrollment.status !== 'cancelled' ? (
                        <button
                          type="button"
                          onClick={() => setConfirmModal({
                            type: 'revoke',
                            enrollment,
                            title: 'Revoke Course Access',
                            message: `Are you sure you want to revoke course access for "${enrollment.student_name || 'this student'}" from "${enrollment.course?.title || 'this course'}"? The student will immediately lose access to curriculum materials.`
                          })}
                          aria-label={`Revoke course access for ${studentLabel}`}
                          className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                        >
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Revoke</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmModal({
                            type: 'reactivate',
                            enrollment,
                            title: 'Reactivate Course Access',
                            message: `Are you sure you want to restore course access for "${enrollment.student_name || 'this student'}" to "${enrollment.course?.title || 'this course'}"?`
                          })}
                          aria-label={`Restore course access for ${studentLabel}`}
                          className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-emerald-50 px-3 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                        >
                          <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Restore</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setConfirmModal({
                          type: 'delete',
                          enrollment,
                          title: 'Delete Enrollment Record',
                          message: `Are you sure you want to permanently delete the enrollment record for "${enrollment.student_name || 'this student'}"? This action cannot be undone.`
                        })}
                        aria-label={`Delete enrollment record for ${studentLabel}`}
                        className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100 select-none">
                  <tr>
                    <th className="px-6 py-4">Student / Client Details</th>
                    <th className="px-6 py-4">Enrolled Course Track</th>
                    <th className="px-6 py-4">Admission Timeline</th>
                    <th className="px-6 py-4">Curriculum Progress</th>
                    <th className="px-6 py-4">Seat Status</th>
                    <th className="px-6 py-4">Created By</th>
                    <th className="px-6 py-4">Updated By</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {enrollments.map((enrollment) => (
                    <tr 
                      key={enrollment.id} 
                      className="hover:bg-slate-50/70 transition-colors group cursor-default"
                    >
                      {/* Column 1: Student / Client Name & Email */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3.5">
                          {enrollment.student_avatar ? (
                            <img
                              src={enrollment.student_avatar}
                              alt={enrollment.student_name || 'Student'}
                              className="w-10 h-10 rounded-full object-cover shrink-0 border border-slate-200 shadow-2xs"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-teal-600 to-violet-600 flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-2xs">
                              {(enrollment.student_name || 'U').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-slate-900 text-xs leading-snug truncate">
                                {enrollment.student_name || 'Student Learner'}
                              </p>
                              <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">
                                USR-{(enrollment.student_id || enrollment.student || 1).toString().padStart(4, '0')}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-normal mt-0.5 truncate">
                              <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                              <a 
                                href={`mailto:${enrollment.student_email}`} 
                                className="hover:text-teal-700 truncate transition-colors"
                                title={enrollment.student_email}
                              >
                                {enrollment.student_email || 'No email registered'}
                              </a>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Column 2: Enrolled Course */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 max-w-xs">
                          {enrollment.course?.thumbnail ? (
                            <img
                              src={enrollment.course.thumbnail}
                              alt={enrollment.course?.title || 'Course'}
                              className="w-14 h-9 rounded-xl object-cover shrink-0 border border-slate-200 shadow-2xs"
                            />
                          ) : (
                            <div className="w-14 h-9 rounded-xl bg-slate-900 flex items-center justify-center shrink-0 border border-slate-800 text-teal-400">
                              <BookOpen className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 text-xs leading-snug line-clamp-1" title={enrollment.course?.title}>
                              {enrollment.course?.title || 'Enrolled Course'}
                            </p>
                            <p className="text-[11px] text-slate-400 font-normal truncate mt-0.5">
                              By {enrollment.course?.instructor_name || 'Enterprise Faculty'}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Column 3: Admission Timeline */}
                      <td className="px-6 py-4 text-slate-500 text-[11px] whitespace-nowrap">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            <span>
                              {new Date(enrollment.enrolled_at || Date.now()).toLocaleDateString(undefined, {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric'
                              })}
                            </span>
                          </div>
                          {enrollment.completed_at ? (
                            <span className="text-[10px] text-emerald-600 font-bold block">
                              Finished: {new Date(enrollment.completed_at).toLocaleDateString()}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 block">
                              Lifetime Access
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Column 4: Learning Progress */}
                      <td className="px-6 py-4">
                        <div className="w-36 space-y-1">
                          <div className="flex justify-between items-center text-[11px] font-bold">
                            <span className="text-slate-500 text-[10px] uppercase">Progress</span>
                            <span className={Math.round(enrollment.progress_percentage || 0) >= 100 ? 'text-emerald-600 font-black' : 'text-slate-900'}>
                              {Math.round(enrollment.progress_percentage || 0)}%
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden p-0.5 border border-slate-200/50">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                Math.round(enrollment.progress_percentage || 0) >= 100 
                                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500' 
                                  : 'bg-gradient-to-r from-teal-600 to-teal-700'
                              }`}
                              style={{ width: `${Math.min(100, enrollment.progress_percentage || 0)}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Column 5: Status Badge */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        {enrollment.status === 'active' && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            Active
                          </span>
                        )}
                        {enrollment.status === 'completed' && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200 shadow-2xs">
                            <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" />
                            Completed
                          </span>
                        )}
                        {enrollment.status === 'cancelled' && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs">
                            <Ban className="w-3 h-3 text-rose-500" />
                            Revoked
                          </span>
                        )}
                        {enrollment.status === 'expired' && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 shadow-2xs">
                            <Clock className="w-3 h-3 text-amber-500" />
                            Expired
                          </span>
                        )}
                      </td>

                      {/* Column 6: Created By */}
                      <td className="px-6 py-4 text-xs">
                        <p className="font-bold text-slate-900 truncate max-w-[140px]">
                          {enrollment.created_by_name || 'Administrator'}
                        </p>
                        {enrollment.created_at && (
                          <p className="text-[10px] text-slate-400 font-mono">
                            {new Date(enrollment.created_at).toLocaleDateString()}
                          </p>
                        )}
                      </td>

                      {/* Column 7: Updated By */}
                      <td className="px-6 py-4 text-xs">
                        <p className="font-bold text-slate-900 truncate max-w-[140px]">
                          {enrollment.updated_by_name || enrollment.created_by_name || 'Administrator'}
                        </p>
                        {enrollment.updated_at && (
                          <p className="text-[10px] text-slate-400 font-mono">
                            {new Date(enrollment.updated_at).toLocaleDateString()}
                          </p>
                        )}
                      </td>

                      {/* Column 8: Actions */}
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {/* View Details Button */}
                          <button
                            type="button"
                            onClick={() => setViewDetailsEnrollment(enrollment)}
                            aria-label={`View enrollment details for ${enrollment.student_name || 'student'}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition-colors cursor-pointer"
                            title="View Complete Enrollment Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Reset Progress Action */}
                          <button
                            type="button"
                            onClick={() => setConfirmModal({
                              type: 'reset',
                              enrollment,
                              title: 'Reset Learning Progress',
                              message: `Are you sure you want to reset learning progress for "${enrollment.student_name || 'this student'}" on "${enrollment.course?.title || 'this course'}" back to 0%? All completed lessons for this course will be cleared.`
                            })}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer text-[11px]"
                            title="Reset progress to 0%"
                          >
                            <RotateCcw className="w-3 h-3 text-slate-500" />
                            <span>Reset</span>
                          </button>

                          {/* Revoke Action (if active or completed) */}
                          {enrollment.status !== 'cancelled' ? (
                            <button
                              type="button"
                              onClick={() => setConfirmModal({
                                type: 'revoke',
                                enrollment,
                                title: 'Revoke Course Access',
                                message: `Are you sure you want to revoke course access for "${enrollment.student_name || 'this student'}" from "${enrollment.course?.title || 'this course'}"? The student will immediately lose access to curriculum materials.`
                              })}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer text-[11px]"
                              title="Revoke course access"
                            >
                              <Ban className="w-3 h-3" />
                              <span>Revoke</span>
                            </button>
                          ) : (
                            /* Restore / Reactivate Action (if revoked/cancelled) */
                            <button
                              type="button"
                              onClick={() => setConfirmModal({
                                type: 'reactivate',
                                enrollment,
                                title: 'Reactivate Course Access',
                                message: `Are you sure you want to restore course access for "${enrollment.student_name || 'this student'}" to "${enrollment.course?.title || 'this course'}"?`
                              })}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold inline-flex items-center gap-1 transition-colors cursor-pointer text-[11px]"
                              title="Restore course access"
                            >
                              <PlayCircle className="w-3 h-3" />
                              <span>Restore</span>
                            </button>
                          )}

                          {/* Delete Action Button */}
                          <button
                            type="button"
                            onClick={() => setConfirmModal({
                              type: 'delete',
                              enrollment,
                              title: 'Delete Enrollment Record',
                              message: `Are you sure you want to permanently delete the enrollment record for "${enrollment.student_name || 'this student'}"? This action cannot be undone.`
                            })}
                            aria-label={`Delete enrollment record for ${enrollment.student_name || 'student'}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete enrollment record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pagination Footer */}
        {!loading && totalFilteredCount > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 py-4 border-t border-slate-100 bg-slate-50/50">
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
                Showing <strong className="text-slate-900">{startItem}-{endItem}</strong> of <strong className="text-slate-900">{totalFilteredCount}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={safeCurrentPage <= 1}
                onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))}
                className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-teal-50 disabled:opacity-40 disabled:hover:bg-white disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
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
                disabled={safeCurrentPage >= totalPages}
                onClick={() => setCurrentPage(Math.min(totalPages, safeCurrentPage + 1))}
                className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-teal-50 disabled:opacity-40 disabled:hover:bg-white disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
        </>
      )}

      {/* View Enrollment Details Modal */}
      {viewDetailsEnrollment && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingAction) {
              setViewDetailsEnrollment(null);
            }
          }}
        >
          <div
            ref={detailsModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Enrollment details"
            className="bg-white rounded-[26px] max-w-lg w-full shadow-2xl overflow-hidden relative border border-slate-100 lms-scale-in"
          >
            {/* Top Wavy Header */}
            <div className="relative px-6 py-5 bg-gradient-to-r from-[#0f172a] via-[#1e1b4b] to-[#312e81] text-white overflow-hidden flex items-center justify-between">
              <svg 
                className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-20" 
                viewBox="0 0 600 120" 
                preserveAspectRatio="none"
              >
                <path d="M0,0 L600,0 L600,60 Q450,110 300,65 Q150,20 0,80 Z" fill="rgba(255,255,255,0.18)" />
                <path d="M0,30 Q180,95 360,55 Q480,25 600,75 L600,120 L0,120 Z" fill="rgba(255,255,255,0.10)" />
              </svg>

              <div className="relative z-10 flex items-center gap-3.5 min-w-0">
                <div className="relative flex items-center justify-center shrink-0">
                  <div className="absolute inset-0 rounded-full bg-teal-400/30 blur-md scale-125" />
                  <div className="w-12 h-12 rounded-full bg-teal-600/20 border-2 border-teal-400/50 p-1 flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.5)]">
                    <div className="w-full h-full rounded-full bg-teal-700/70 border border-white/40 flex items-center justify-center text-white">
                      <BookOpen className="w-5 h-5 text-white" />
                    </div>
                  </div>
                </div>

                <div className="h-9 w-px bg-white/20 shrink-0" />

                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-white tracking-tight leading-tight truncate">
                    Enrollment Dossier #{viewDetailsEnrollment.id}
                  </h3>
                  <p className="text-xs text-teal-200/80 font-normal mt-0.5 truncate">
                    Complete learner seat audit details
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={submittingAction}
                aria-label="Close enrollment details modal"
                onClick={() => setViewDetailsEnrollment(null)}
                className="relative z-10 text-white/70 hover:text-white p-1 rounded-lg transition-colors cursor-pointer shrink-0 ml-2 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 sm:p-7 space-y-4 bg-white relative">
              {/* Student Card */}
              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 flex items-center gap-3.5 shadow-2xs">
                {viewDetailsEnrollment.student_avatar ? (
                  <img
                    src={viewDetailsEnrollment.student_avatar}
                    alt={viewDetailsEnrollment.student_name || 'Student'}
                    className="w-12 h-12 rounded-full object-cover border border-slate-200 shadow-xs"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-teal-600 to-violet-600 flex items-center justify-center text-white text-base font-bold shadow-xs">
                    {(viewDetailsEnrollment.student_name || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 text-sm truncate">
                      {viewDetailsEnrollment.student_name || 'Student Learner'}
                    </h4>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-white text-slate-600 border border-slate-200">
                      USR-{(viewDetailsEnrollment.student_id || viewDetailsEnrollment.student || 1).toString().padStart(4, '0')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">{viewDetailsEnrollment.student_email}</p>
                </div>
              </div>

              {/* Course Card */}
              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 flex items-center gap-3.5 shadow-2xs">
                {viewDetailsEnrollment.course?.thumbnail ? (
                  <img
                    src={viewDetailsEnrollment.course.thumbnail}
                    alt={viewDetailsEnrollment.course.title}
                    className="w-16 h-11 rounded-xl object-cover border border-slate-200 shrink-0 shadow-2xs"
                  />
                ) : (
                  <div className="w-16 h-11 rounded-xl bg-slate-900 text-teal-400 flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-slate-900 text-xs leading-snug line-clamp-1">
                    {viewDetailsEnrollment.course?.title || 'Enrolled Course'}
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Instructor: {viewDetailsEnrollment.course?.instructor_name || 'Faculty Member'}
                  </p>
                </div>
              </div>

              {/* Progress & Milestones */}
              <div className="space-y-2 p-4 rounded-2xl bg-teal-50/40 border border-teal-100/60">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-teal-900">Curriculum Progress</span>
                  <span className="font-black text-teal-700">
                    {Math.round(viewDetailsEnrollment.progress_percentage || 0)}% Completed
                  </span>
                </div>
                <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-teal-600 to-teal-700 h-full rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, viewDetailsEnrollment.progress_percentage || 0)}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-2 text-slate-500">
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 font-bold block">Admitted On</span>
                    <span className="font-semibold text-slate-700">
                      {new Date(viewDetailsEnrollment.enrolled_at || Date.now()).toLocaleDateString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-slate-400 font-bold block">Status</span>
                    <span className="font-bold capitalize text-slate-800">
                      {viewDetailsEnrollment.status}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions Bar inside details modal */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setConfirmModal({
                    type: 'reset',
                    enrollment: viewDetailsEnrollment,
                    title: 'Reset Learning Progress',
                    message: `Reset progress for ${viewDetailsEnrollment.student_name} back to 0%?`
                  })}
                  className="px-3.5 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to 0%</span>
                </button>

                <div className="flex items-center gap-2">
                  {viewDetailsEnrollment.status !== 'cancelled' ? (
                    <button
                      type="button"
                      onClick={() => setConfirmModal({
                        type: 'revoke',
                        enrollment: viewDetailsEnrollment,
                        title: 'Revoke Course Access',
                        message: `Revoke course access for ${viewDetailsEnrollment.student_name}?`
                      })}
                      className="px-3.5 py-2 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Revoke Access</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmModal({
                        type: 'reactivate',
                        enrollment: viewDetailsEnrollment,
                        title: 'Reactivate Course Access',
                        message: `Restore course access for ${viewDetailsEnrollment.student_name}?`
                      })}
                      className="px-3.5 py-2 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <PlayCircle className="w-3.5 h-3.5" />
                      <span>Restore Access</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewDetailsEnrollment(null)}
                    className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold px-4 py-2 rounded-xl cursor-pointer text-xs"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal - Exact Match to image.png UI */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingAction) {
              setConfirmModal(null);
            }
          }}
        >
          <div
            ref={confirmModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={confirmModal.title}
            className="bg-white rounded-[26px] max-w-xl w-full shadow-2xl overflow-hidden relative border border-slate-100 lms-scale-in"
          >
            {/* Top Wavy Gradient Header */}
            <div 
              className={`relative px-6 py-5 overflow-hidden flex items-center justify-between ${
                confirmModal.type === 'revoke' || confirmModal.type === 'delete'
                  ? 'bg-gradient-to-r from-[#3b0712] via-[#4c0519] to-[#881337]'
                  : confirmModal.type === 'reset'
                  ? 'bg-gradient-to-r from-[#451a03] via-[#78350f] to-[#92400e]'
                  : 'bg-gradient-to-r from-[#032e22] via-[#054e38] to-[#047857]'
              }`}
            >
              {/* Organic wave background overlay */}
              <svg 
                className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-25" 
                viewBox="0 0 600 120" 
                preserveAspectRatio="none"
              >
                <path d="M0,0 L600,0 L600,60 Q450,110 300,65 Q150,20 0,80 Z" fill="rgba(255,255,255,0.18)" />
                <path d="M0,30 Q180,95 360,55 Q480,25 600,75 L600,120 L0,120 Z" fill="rgba(255,255,255,0.10)" />
              </svg>

              <div className="relative z-10 flex items-center gap-3.5 min-w-0">
                {/* Glowing Halo Circular Icon */}
                <div className="relative flex items-center justify-center shrink-0">
                  <div 
                    className={`absolute inset-0 rounded-full blur-md scale-125 ${
                      confirmModal.type === 'revoke' || confirmModal.type === 'delete'
                        ? 'bg-rose-400/30'
                        : confirmModal.type === 'reset'
                        ? 'bg-amber-400/30'
                        : 'bg-emerald-400/30'
                    }`} 
                  />
                  <div 
                    className={`w-13 h-13 rounded-full border-2 p-1 flex items-center justify-center ${
                      confirmModal.type === 'revoke' || confirmModal.type === 'delete'
                        ? 'bg-rose-500/20 border-rose-400/50 shadow-[0_0_20px_rgba(244,63,94,0.5)]'
                        : confirmModal.type === 'reset'
                        ? 'bg-amber-500/20 border-amber-400/50 shadow-[0_0_20px_rgba(245,158,11,0.5)]'
                        : 'bg-emerald-500/20 border-emerald-400/50 shadow-[0_0_20px_rgba(52,211,153,0.5)]'
                    }`}
                  >
                    <div 
                      className={`w-full h-full rounded-full border border-white/40 flex items-center justify-center text-white ${
                        confirmModal.type === 'revoke' || confirmModal.type === 'delete'
                          ? 'bg-rose-600/70'
                          : confirmModal.type === 'reset'
                          ? 'bg-amber-600/70'
                          : 'bg-emerald-600/70'
                      }`}
                    >
                      {confirmModal.type === 'reset' && <RotateCcw className="w-5 h-5 text-white" />}
                      {confirmModal.type === 'revoke' && <Ban className="w-5 h-5 text-white" />}
                      {confirmModal.type === 'reactivate' && (
                        <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="9" />
                          <polygon points="10 8 16 12 10 16 10 8" fill="currentColor" />
                        </svg>
                      )}
                      {confirmModal.type === 'delete' && <Trash2 className="w-5 h-5 text-white" />}
                    </div>
                  </div>
                </div>

                {/* Vertical Divider Line */}
                <div className="h-9 w-px bg-white/20 shrink-0" />

                {/* Header Title & Subtitle */}
                <div className="min-w-0">
                  <h3 className="text-xl font-bold text-white tracking-tight leading-tight truncate">
                    {confirmModal.title}
                  </h3>
                  <p className="text-xs text-emerald-100/80 font-normal mt-0.5 truncate">
                    Learner seat management action
                  </p>
                </div>
              </div>

              {/* Close Button */}
              <button
                type="button"
                disabled={submittingAction}
                aria-label="Close confirmation modal"
                onClick={() => setConfirmModal(null)}
                className="relative z-10 text-white/70 hover:text-white p-1 rounded-lg transition-colors cursor-pointer shrink-0 ml-2 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 sm:p-7 space-y-4 relative bg-white">
              {/* Bottom-left faint wave glow */}
              <div 
                className={`absolute -bottom-10 -left-10 w-44 h-44 rounded-full blur-2xl pointer-events-none ${
                  confirmModal.type === 'revoke' || confirmModal.type === 'delete'
                    ? 'bg-gradient-to-tr from-rose-100/40 via-rose-50/20 to-transparent'
                    : confirmModal.type === 'reset'
                    ? 'bg-gradient-to-tr from-amber-100/40 via-amber-50/20 to-transparent'
                    : 'bg-gradient-to-tr from-emerald-100/40 via-emerald-50/20 to-transparent'
                }`} 
              />

              {/* Card 1: Student Avatar & Course Badge */}
              <div className="bg-slate-50/80 border border-slate-200/70 rounded-2xl p-4 flex items-center relative z-10 shadow-2xs">
                <div 
                  className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 border shadow-2xs ${
                    confirmModal.type === 'revoke' || confirmModal.type === 'delete'
                      ? 'bg-rose-100 text-rose-900 border-rose-200/70'
                      : confirmModal.type === 'reset'
                      ? 'bg-amber-100 text-amber-900 border-amber-200/70'
                      : 'bg-emerald-100 text-emerald-900 border-emerald-200/70'
                  }`}
                >
                  {confirmModal.enrollment.student_avatar ? (
                    <img
                      src={confirmModal.enrollment.student_avatar}
                      alt={confirmModal.enrollment.student_name || 'Student'}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-7 h-7 text-slate-800 fill-slate-800" />
                  )}
                </div>

                {/* Vertical Divider */}
                <div className="h-10 w-px bg-slate-200 mx-4 shrink-0" />

                {/* Name & Course Pill */}
                <div className="min-w-0 flex-1">
                  <h4 className="text-lg font-black text-slate-900 leading-tight truncate">
                    {confirmModal.enrollment.student_name || 'Student Learner'}
                  </h4>
                  <div className="mt-1">
                    <span 
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                        confirmModal.type === 'revoke' || confirmModal.type === 'delete'
                          ? 'bg-rose-100/90 text-rose-900 border-rose-200/70'
                          : confirmModal.type === 'reset'
                          ? 'bg-amber-100/90 text-amber-900 border-amber-200/70'
                          : 'bg-emerald-100/90 text-emerald-900 border-emerald-200/70'
                      }`}
                    >
                      <span>🎓</span>
                      <span className="truncate max-w-[260px]">
                        {confirmModal.enrollment.course?.title || 'Target Course'}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: Question / Info Confirmation Alert */}
              <div 
                className={`rounded-2xl p-4 flex items-center gap-3.5 relative z-10 border ${
                  confirmModal.type === 'revoke' || confirmModal.type === 'delete'
                    ? 'bg-rose-50/80 border-rose-200/80'
                    : confirmModal.type === 'reset'
                    ? 'bg-amber-50/80 border-amber-200/80'
                    : 'bg-emerald-50/80 border-emerald-200/80'
                }`}
              >
                <div 
                  className={`w-8 h-8 rounded-full text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs ${
                    confirmModal.type === 'revoke' || confirmModal.type === 'delete'
                      ? 'bg-rose-600'
                      : confirmModal.type === 'reset'
                      ? 'bg-amber-600'
                      : 'bg-emerald-600'
                  }`}
                >
                  i
                </div>
                <p className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed">
                  {confirmModal.type === 'reactivate' ? (
                    <>
                      Are you sure you want to restore course access for{' '}
                      <span className="font-bold text-slate-900">"{confirmModal.enrollment.student_name || 'this student'}"</span> to{' '}
                      <span className="font-bold text-slate-900">"{confirmModal.enrollment.course?.title || 'the course'}"</span>?
                    </>
                  ) : confirmModal.type === 'revoke' ? (
                    <>
                      Are you sure you want to revoke course access for{' '}
                      <span className="font-bold text-slate-900">"{confirmModal.enrollment.student_name || 'this student'}"</span> from{' '}
                      <span className="font-bold text-slate-900">"{confirmModal.enrollment.course?.title || 'the course'}"</span>?
                    </>
                  ) : confirmModal.type === 'reset' ? (
                    <>
                      Are you sure you want to reset learning progress for{' '}
                      <span className="font-bold text-slate-900">"{confirmModal.enrollment.student_name || 'this student'}"</span> on{' '}
                      <span className="font-bold text-slate-900">"{confirmModal.enrollment.course?.title || 'the course'}"</span> back to{' '}
                      <span className="font-bold text-slate-900">0%</span>?
                    </>
                  ) : (
                    <>
                      Are you sure you want to permanently delete the enrollment record for{' '}
                      <span className="font-bold text-slate-900">"{confirmModal.enrollment.student_name || 'this student'}"</span>?
                    </>
                  )}
                </p>
              </div>

              {/* Bottom Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 relative z-10">
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={() => setConfirmModal(null)}
                  className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold px-5 py-2.5 rounded-2xl flex items-center gap-2 shadow-2xs transition-all cursor-pointer text-xs sm:text-sm disabled:opacity-50"
                >
                  <X className="w-4 h-4 text-slate-600" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={handleExecuteConfirmedAction}
                  className={`text-white font-bold px-6 py-2.5 rounded-2xl flex items-center gap-2.5 shadow-lg transition-all cursor-pointer text-xs sm:text-sm disabled:opacity-50 ${
                    confirmModal.type === 'revoke' || confirmModal.type === 'delete'
                      ? 'bg-rose-800 hover:bg-rose-900 shadow-rose-900/30'
                      : confirmModal.type === 'reset'
                      ? 'bg-amber-800 hover:bg-amber-900 shadow-amber-900/30'
                      : 'bg-emerald-800 hover:bg-emerald-900 shadow-emerald-800/30'
                  }`}
                >
                  <div className="w-4 h-4 rounded-full bg-white flex items-center justify-center text-[10px] font-black shrink-0 text-slate-900">
                    ✓
                  </div>
                  <span>
                    {submittingAction 
                      ? 'Processing...' 
                      : confirmModal.type === 'reset'
                      ? 'Confirm Reset'
                      : confirmModal.type === 'revoke'
                      ? 'Confirm Revocation'
                      : confirmModal.type === 'reactivate'
                      ? 'Confirm Restoration'
                      : 'Confirm Delete'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Enhanced Manual Student Enrollment Modal */}
      {showManualModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submittingAction) {
              setShowManualModal(false);
            }
          }}
        >
          <div
            ref={manualModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Manual student enrollment"
            className="bg-white rounded-[26px] max-w-lg w-full shadow-2xl overflow-hidden relative border border-slate-100 lms-scale-in"
          >
            {/* Top Wavy Header */}
            <div className="relative px-6 py-5 bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#4338ca] text-white overflow-hidden flex items-center justify-between">
              <svg 
                className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-25" 
                viewBox="0 0 600 120" 
                preserveAspectRatio="none"
              >
                <path d="M0,0 L600,0 L600,60 Q450,110 300,65 Q150,20 0,80 Z" fill="rgba(255,255,255,0.18)" />
                <path d="M0,30 Q180,95 360,55 Q480,25 600,75 L600,120 L0,120 Z" fill="rgba(255,255,255,0.10)" />
              </svg>

              <div className="relative z-10 flex items-center gap-3.5 min-w-0">
                <div className="relative flex items-center justify-center shrink-0">
                  <div className="absolute inset-0 rounded-full bg-teal-400/30 blur-md scale-125" />
                  <div className="w-13 h-13 rounded-full bg-teal-600/20 border-2 border-teal-400/50 p-1 flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.5)]">
                    <div className="w-full h-full rounded-full bg-teal-700/70 border border-white/40 flex items-center justify-center text-white">
                      <UserCheck className="w-6 h-6 text-white" />
                    </div>
                  </div>
                </div>

                <div className="h-9 w-px bg-white/20 shrink-0" />

                <div className="min-w-0">
                  <h3 className="text-xl font-bold text-white tracking-tight leading-tight truncate">
                    Manual Student Admission
                  </h3>
                  <p className="text-xs text-teal-200/80 font-normal mt-0.5 truncate">
                    Administrative catalog seat bypass
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={submittingAction}
                aria-label="Close manual enrollment modal"
                onClick={() => setShowManualModal(false)}
                className="relative z-10 text-white/70 hover:text-white p-1 rounded-lg transition-colors cursor-pointer shrink-0 ml-2 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleManualEnroll} className="p-6 sm:p-7 space-y-4 bg-white relative">
              {(() => {
                const takenIds = new Set(enrolledByCourse[selectedCourse] || []);
                const availableStudents = students.filter((u) => !takenIds.has(u.id));
                return (
                  <>
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 uppercase flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-teal-700" />
                        <span>Select Target Course Track</span>
                      </label>
                      <select
                        value={selectedCourse}
                        onChange={(e) => {
                          const nextCourseId = Number(e.target.value);
                          setSelectedCourse(nextCourseId);
                          const nextTaken = new Set(enrolledByCourse[nextCourseId] || []);
                          const nextFirst = students.find((u) => !nextTaken.has(u.id));
                          setSelectedStudent(nextFirst ? nextFirst.id : 0);
                        }}
                        required
                        className="w-full mt-1.5 px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-semibold text-slate-700 transition-colors shadow-2xs"
                      >
                        {courses.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-700 uppercase flex items-center gap-1.5">
                        <UserIcon className="w-3.5 h-3.5 text-teal-700" />
                        <span>Select Student / Client ({availableStudents.length} available)</span>
                      </label>
                      <select
                        value={selectedStudent}
                        onChange={(e) => setSelectedStudent(Number(e.target.value))}
                        required
                        disabled={availableStudents.length === 0}
                        className="w-full mt-1.5 px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-teal-600 font-semibold text-slate-700 transition-colors shadow-2xs disabled:opacity-60"
                      >
                        {availableStudents.length === 0 ? (
                          <option value={0}>All students are already enrolled in this course</option>
                        ) : (
                          availableStudents.map(u => (
                            <option key={u.id} value={u.id}>
                              {u.first_name || u.last_name ? `${u.first_name} ${u.last_name}`.trim() : u.username} ({u.email})
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  </>
                );
              })()}

              <div className="p-3.5 bg-teal-50/70 rounded-2xl border border-teal-100 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <p className="text-[11px] text-teal-950 leading-relaxed font-medium">
                  Direct admission immediately activates curriculum learning modules, allows progress logging, and provisions diploma verification upon 100% completion.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={() => setShowManualModal(false)}
                  className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold px-5 py-2.5 rounded-2xl flex items-center gap-2 shadow-2xs transition-all cursor-pointer text-xs sm:text-sm disabled:opacity-50"
                >
                  <X className="w-4 h-4 text-slate-600" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={submittingAction || !selectedCourse || !selectedStudent}
                  className="bg-teal-700 hover:bg-teal-800 text-white font-bold px-6 py-2.5 rounded-2xl flex items-center gap-2.5 shadow-lg shadow-teal-700/30 transition-all cursor-pointer text-xs sm:text-sm disabled:opacity-50"
                >
                  <div className="w-4 h-4 rounded-full bg-white flex items-center justify-center text-[10px] font-black shrink-0 text-teal-900">
                    ✓
                  </div>
                  <span>{submittingAction ? 'Enrolling...' : 'Grant Course Access'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
