import { AdminMetricGrid } from '../../../components/admin';
﻿import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckSquare,
  Search,
  Calendar,
  Clock,
  FileText,
  Users,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Plus,
  RefreshCw,
  Download,
  Edit3,
  Trash2,
  X,
  UserCheck,
  Award,
  BookOpen,
  Filter,
  Send,
  Eye,
  Layers,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  Paperclip,
  FileSpreadsheet,
  File
} from 'lucide-react';
import { api } from '../../../services/api';
import { Assignment, AssignmentsPageStats, AssignmentSubmission, Course, User } from '../../../types';
import { DocumentPreviewModal } from '../../../components/common/DocumentPreviewModal';
import { AdminSectionHeader } from '../../../components/admin';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { useFocusTrap } from '../../../hooks/useFocusTrap';

const getFileMetadata = (urlOrName: string) => {
  const clean = (urlOrName || '').toLowerCase();
  if (clean.endsWith('.pdf')) {
    return {
      type: 'pdf',
      label: 'PDF Document',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }
  if (clean.endsWith('.doc') || clean.endsWith('.docx')) {
    return {
      type: 'word',
      label: 'Word Document',
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    };
  }
  if (clean.endsWith('.xls') || clean.endsWith('.xlsx') || clean.endsWith('.csv')) {
    return {
      type: 'excel',
      label: 'Excel Spreadsheet',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (clean.endsWith('.ppt') || clean.endsWith('.pptx')) {
    return {
      type: 'ppt',
      label: 'PowerPoint Slide',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    };
  }
  if (clean.endsWith('.zip') || clean.endsWith('.rar')) {
    return {
      type: 'zip',
      label: 'Archive Package',
      badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    };
  }
  return {
    type: 'other',
    label: 'Document Attachment',
    badgeClass: 'bg-slate-50 text-slate-700 border-slate-200',
  };
};

const isDirectDocument = (url?: string) => {
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes('/media/') ||
    lower.endsWith('.pdf') ||
    lower.endsWith('.doc') ||
    lower.endsWith('.docx') ||
    lower.endsWith('.xls') ||
    lower.endsWith('.xlsx') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.ppt') ||
    lower.endsWith('.pptx') ||
    lower.endsWith('.zip')
  );
};

export const AdminAssignments: React.FC = () => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [staffUsers, setStaffUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters, Search & Backend Pagination
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [selectedStaff, setSelectedStaff] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'latest' | 'due_date' | 'submissions' | 'points'>('latest');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalFilteredCount, setTotalFilteredCount] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [stats, setStats] = useState<AssignmentsPageStats>({
    total_count: 0,
    submissions_count: 0,
    graded_count: 0,
    pending_count: 0,
    active_staff_count: 0,
  });

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [deletingAssignment, setDeletingAssignment] = useState<Assignment | null>(null);
  const [inspectAssignment, setInspectAssignment] = useState<Assignment | null>(null);

  // Submissions inspection state
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [expandedAssignmentId, setExpandedAssignmentId] = useState<number | null>(null);
  const [inlineSubmissions, setInlineSubmissions] = useState<Record<number, AssignmentSubmission[]>>({});
  const [loadingInlineId, setLoadingInlineId] = useState<number | null>(null);
  const [submissionSearch, setSubmissionSearch] = useState('');
  const [gradingSubmissionId, setGradingSubmissionId] = useState<number | null>(null);
  const [gradeInput, setGradeInput] = useState<string>('');
  const [feedbackInput, setFeedbackInput] = useState<string>('');
  const [savingGrade, setSavingGrade] = useState(false);
  const [gradeSuccessMsg, setGradeSuccessMsg] = useState<string | null>(null);

  // Document Preview Modal State
  const [previewFile, setPreviewFile] = useState<{
    url: string;
    name?: string;
    size?: number | string;
    title?: string;
  } | null>(null);

  // Assignment Form State (Create / Edit)
  const [formData, setFormData] = useState({
    title: '',
    course_id: '',
    instructor_id: '',
    description: '',
    attachment_url: '',
    due_date: '',
    total_marks: 100,
    passing_marks: 40,
    status: 'published'
  });
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  // Load reference courses and staff coordinators
  const fetchReferenceData = async () => {
    try {
      const [coursesPage, usersPage] = await Promise.all([
        api.getCoursesPaginated({ page: 1, page_size: 100 }),
        api.getUsersPaginated({ page: 1, page_size: 100 }),
      ]);
      setCourses(coursesPage.results);
      const eligibleStaff = usersPage.results.filter(
        u => u.role === 'instructor' || u.role === 'staff' || u.role === 'admin' || u.is_staff
      );
      setStaffUsers(eligibleStaff);
    } catch (err) {
      console.error('Error fetching reference data:', err);
    }
  };

  const fetchData = async () => {
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    fetchReferenceData();
  }, []);

  useEscapeKey(Boolean(showCreateModal || deletingAssignment || inspectAssignment), () => {
    if (formSubmitting || deleteSubmitting) return;
    setShowCreateModal(false);
    setDeletingAssignment(null);
    setInspectAssignment(null);
  });

  const createEditModalRef = useFocusTrap<HTMLDivElement>(showCreateModal);
  const inspectModalRef = useFocusTrap<HTMLDivElement>(Boolean(inspectAssignment && !previewFile));
  const deleteModalRef = useFocusTrap<HTMLDivElement>(Boolean(deletingAssignment));

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const loadAssignmentsPage = async () => {
      setLoading(true);
      try {
        const data = await api.getAssignmentsPaginated({
          page: currentPage,
          page_size: itemsPerPage,
          search: debouncedSearch,
          course: selectedCourse,
          instructor: selectedStaff,
          status: statusFilter,
          sort_by: sortBy,
          include_stats: true,
        });
        if (!active) return;
        const nextTotalPages = Math.max(1, Math.ceil(data.count / itemsPerPage));
        if (currentPage > nextTotalPages && data.count > 0) {
          setCurrentPage(nextTotalPages);
          return;
        }
        setAssignments(data.results);
        setTotalFilteredCount(data.count);
        if (data.stats) {
          setStats(data.stats);
        }
      } catch (err) {
        if (!active) return;
        console.error('Error fetching assignment governance data:', err);
        setAssignments([]);
        setTotalFilteredCount(0);
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };
    loadAssignmentsPage();
    return () => {
      active = false;
    };
  }, [currentPage, itemsPerPage, debouncedSearch, selectedCourse, selectedStaff, statusFilter, sortBy, reloadKey]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchReferenceData();
    setReloadKey((k) => k + 1);
  };

  // Open Create Modal
  const openCreateModal = () => {
    setFormData({
      title: '',
      course_id: courses.length > 0 ? String(courses[0].id) : '',
      instructor_id: staffUsers.length > 0 ? String(staffUsers[0].id) : '',
      description: '',
      attachment_url: '',
      due_date: '',
      total_marks: 100,
      passing_marks: 40,
      status: 'published'
    });
    setFormError(null);
    setEditingAssignment(null);
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const openEditModal = (assignment: Assignment) => {
    let formattedDueDate = '';
    if (assignment.due_date) {
      const d = new Date(assignment.due_date);
      if (!isNaN(d.getTime())) {
        formattedDueDate = d.toISOString().slice(0, 16);
      }
    }

    setFormData({
      title: assignment.title || '',
      course_id: String(assignment.course_id || ''),
      instructor_id: assignment.instructor_id ? String(assignment.instructor_id) : '',
      description: assignment.description || '',
      attachment_url: assignment.attachment_url || '',
      due_date: formattedDueDate,
      total_marks: Number(assignment.total_marks || assignment.total_points || 100),
      passing_marks: Number(assignment.passing_marks || 40),
      status: assignment.status || 'published'
    });
    setFormError(null);
    setEditingAssignment(assignment);
    setShowCreateModal(true);
  };

  // Handle Form Submit (Create or Update)
  const handleSubmitAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.title.trim()) {
      setFormError('Please provide an assignment title.');
      return;
    }
    if (!formData.course_id) {
      setFormError('Please select a parent course.');
      return;
    }
    if (!formData.instructor_id) {
      setFormError('Please select a staff coordinator to assign this to.');
      return;
    }

    setFormSubmitting(true);
    try {
      const payload: any = {
        title: formData.title.trim(),
        course_id: Number(formData.course_id),
        course: Number(formData.course_id),
        instructor_id: Number(formData.instructor_id),
        instructor: Number(formData.instructor_id),
        description: formData.description.trim(),
        attachment_url: formData.attachment_url.trim() || null,
        total_marks: Number(formData.total_marks) || 100,
        passing_marks: Number(formData.passing_marks) || 40,
        due_date: formData.due_date ? new Date(formData.due_date).toISOString() : null,
        status: formData.status
      };

      if (editingAssignment) {
        const updated = await api.updateAssignment(editingAssignment.id, payload);
        if (updated) {
          await fetchData();
          setShowCreateModal(false);
          setEditingAssignment(null);
        } else {
          setFormError('Failed to update assignment. Please try again.');
        }
      } else {
        const created = await api.createAssignment(payload);
        if (created) {
          await fetchData();
          setShowCreateModal(false);
        } else {
          setFormError('Failed to create assignment. Please try again.');
        }
      }
    } catch (err: any) {
      console.error(err);
      setFormError(err?.response?.data?.detail || 'An error occurred while saving the assignment.');
    } finally {
      setFormSubmitting(false);
    }
  };

  // Handle Delete
  const handleDeleteAssignment = async () => {
    if (!deletingAssignment) return;
    setDeleteSubmitting(true);
    try {
      const success = await api.deleteAssignment(deletingAssignment.id);
      if (success) {
        setAssignments(prev => prev.filter(a => a.id !== deletingAssignment.id));
        setDeletingAssignment(null);
        setReloadKey((k) => k + 1);
      }
    } catch (err) {
      console.error('Failed to delete assignment:', err);
    } finally {
      setDeleteSubmitting(false);
    }
  };

  // Open Submissions Inspection Modal
  const openInspectModal = async (assignment: Assignment) => {
    setInspectAssignment(assignment);
    setLoadingSubmissions(true);
    setGradingSubmissionId(null);
    setGradeSuccessMsg(null);
    try {
      const subs = await api.getAssignmentSubmissions(assignment.id);
      setSubmissions(subs);
    } catch (err) {
      console.error('Failed to load submissions:', err);
      setSubmissions([]);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  // Start Quick Grade in Modal
  const startQuickGrade = (sub: AssignmentSubmission) => {
    setGradingSubmissionId(sub.id);
    setGradeInput(sub.marks_obtained !== null && sub.marks_obtained !== undefined ? String(sub.marks_obtained) : '');
    setFeedbackInput(sub.feedback || '');
    setGradeSuccessMsg(null);
  };

  // Save Quick Grade
  const handleSaveQuickGrade = async (subId: number) => {
    setSavingGrade(true);
    setGradeSuccessMsg(null);
    try {
      const marks = Number(gradeInput);
      const res = await api.gradeAssignmentSubmission(subId, {
        marks_obtained: marks,
        feedback: feedbackInput,
        status: 'graded'
      });
      if (res) {
        setSubmissions(prev =>
          prev.map(s =>
            s.id === subId
              ? {
                  ...s,
                  marks_obtained: marks,
                  feedback: feedbackInput,
                  status: 'graded'
                }
              : s
          )
        );
        setGradingSubmissionId(null);
        setGradeSuccessMsg('Evaluation recorded successfully!');
        setTimeout(() => setGradeSuccessMsg(null), 3500);
        // Refresh root list to update counters
        fetchData();
      }
    } catch (err) {
      console.error('Failed to grade submission:', err);
    } finally {
      setSavingGrade(false);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (assignments.length === 0) return;
    const headers = ['ID', 'Title', 'Course', 'Assigned Staff', 'Staff Email', 'Total Marks', 'Passing Marks', 'Due Date', 'Status', 'Submissions Count', 'Graded Count'];
    const rows = assignments.map(a => [
      a.id,
      `"${(a.title || '').replace(/"/g, '""')}"`,
      `"${(a.course_title || '').replace(/"/g, '""')}"`,
      `"${(a.instructor_name || '').replace(/"/g, '""')}"`,
      `"${(a.instructor_email || '').replace(/"/g, '""')}"`,
      a.total_points ?? a.total_marks ?? 100,
      a.passing_marks ?? 40,
      a.due_date ? new Date(a.due_date).toLocaleString() : 'No Deadline',
      a.status || 'published',
      a.submissions_count || 0,
      a.graded_count || 0
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `assignments_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Overall KPIs (from backend stats) & Pagination bounds
  const totalAssignmentsCount = stats.total_count;
  const totalSubmissionsTurnedIn = stats.submissions_count;
  const totalGradedSubmissions = stats.graded_count;
  const totalPendingSubmissions = stats.pending_count;
  const activeStaffDelegates = stats.active_staff_count;

  const totalPages = Math.max(1, Math.ceil(totalFilteredCount / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startItem = totalFilteredCount === 0 ? 0 : (safeCurrentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min((safeCurrentPage - 1) * itemsPerPage + assignments.length, totalFilteredCount);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <AdminSectionHeader
        eyebrow="Submissions governance"
        title="Assignments & capstone delegation"
        description="Assign deliverables to staff, review submissions, and track grading turnaround."
        actions={
          <>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              title="Refresh assignments data"
              aria-label="Refresh assignments"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-teal-700' : ''}`} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create assignment</span>
            </button>
          </>
        }
      />

      <AdminMetricGrid label="Assignment metrics" metrics={[
        { label: "Assignments", value: loading ? "—" : (totalAssignmentsCount), detail: `Across ${courses.length} courses`, icon: BookOpen, tone: "teal" },
        { label: "Submissions", value: loading ? "—" : (totalSubmissionsTurnedIn), detail: "Solutions received", icon: FileText, tone: "blue" },
        { label: "Awaiting review", value: loading ? "—" : (totalPendingSubmissions), detail: "Pending evaluation", icon: Clock, tone: "amber" },
        { label: "Graded", value: loading ? "—" : (totalGradedSubmissions), detail: "Marks and feedback", icon: CheckCircle2, tone: "violet" },
        { label: "Staff evaluators", value: loading ? "—" : (activeStaffDelegates), detail: "Active coordinators", icon: Users, tone: "teal" }
      ]} />

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <input aria-label="Search assignments, parent courses, or staff coordinators"
              type="text"
              placeholder="Search assignments, parent courses, or staff coordinators..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none transition-colors"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          </div>

          {/* Filters Group */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Course Filter */}
            <select
              value={selectedCourse}
              onChange={(e) => {
                setSelectedCourse(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700 outline-none focus:border-teal-600"
            >
              <option value="all">All Courses ({courses.length})</option>
              {courses.map(c => (
                <option key={c.id} value={String(c.id)}>
                  {c.title}
                </option>
              ))}
            </select>

            {/* Staff Filter */}
            <select
              value={selectedStaff}
              onChange={(e) => {
                setSelectedStaff(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700 outline-none focus:border-teal-600"
            >
              <option value="all">All Staff Coordinators ({staffUsers.length})</option>
              {staffUsers.map(u => {
                const name = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || u.email;
                return (
                  <option key={u.id} value={String(u.id)}>
                    {name} ({u.role})
                  </option>
                );
              })}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700 outline-none focus:border-teal-600"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>

            {/* Sort Filter */}
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as any);
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700 outline-none focus:border-teal-600"
            >
              <option value="latest">Sort: Latest Added</option>
              <option value="due_date">Sort: Due Date</option>
              <option value="submissions">Sort: Submissions Count</option>
              <option value="points">Sort: Total Marks</option>
            </select>
          </div>
        </div>

        {/* Active Filter Tags */}
        {(search || selectedCourse !== 'all' || selectedStaff !== 'all' || statusFilter !== 'all') && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
            <span className="font-semibold text-slate-600">Active filters:</span>
            {search && (
              <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-medium">
                Keyword: "{search}"
              </span>
            )}
            {selectedCourse !== 'all' && (
              <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-medium">
                Course: {courses.find(c => String(c.id) === selectedCourse)?.title || selectedCourse}
              </span>
            )}
            {selectedStaff !== 'all' && (
              <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-medium">
                Staff: {staffUsers.find(u => String(u.id) === selectedStaff)?.email || selectedStaff}
              </span>
            )}
            {statusFilter !== 'all' && (
              <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-medium capitalize">
                Status: {statusFilter}
              </span>
            )}
            <button
              onClick={() => {
                setSearch('');
                setSelectedCourse('all');
                setSelectedStaff('all');
                setStatusFilter('all');
                setCurrentPage(1);
              }}
              className="text-xs font-bold text-rose-600 hover:text-rose-700 underline ml-2 cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Main Assignments Table / Mobile Cards */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="px-6 py-12 text-center text-slate-400" role="status">
            <div className="flex flex-col items-center justify-center gap-2">
              <RefreshCw className="w-6 h-6 animate-spin text-teal-600" aria-hidden="true" />
              <p className="text-xs font-semibold">Loading assignments and staff delegations...</p>
            </div>
          </div>
        ) : assignments.length === 0 ? (
          <div className="px-6 py-12 text-center text-slate-400">
            <div className="flex flex-col items-center justify-center gap-2">
              <AlertCircle className="w-8 h-8 text-slate-300" aria-hidden="true" />
              <p className="font-bold text-slate-700 text-sm">No assignments found matching criteria</p>
              <p className="text-xs text-slate-400">Try adjusting your filters or click "Create assignment" to delegate a new assignment.</p>
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-3 px-4 py-2 bg-teal-700 text-white rounded-xl text-xs font-bold hover:bg-teal-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
              >
                Create Assignment
              </button>
            </div>
          </div>
        ) : (
          <div>
            {/* Mobile & Tablet Cards */}
            <div className="space-y-3 p-3 lg:hidden">
              {assignments.map((item) => {
                const totalSubmissions = item.submissions_count || 0;
                const graded = item.graded_count || 0;
                const pending = item.pending_count || 0;
                const percentGraded = totalSubmissions > 0 ? Math.round((graded / totalSubmissions) * 100) : 0;

                let isOverdue = false;
                let formattedDate = 'Flexible';
                if (item.due_date) {
                  const dueDateObj = new Date(item.due_date);
                  if (!isNaN(dueDateObj.getTime())) {
                    formattedDate = dueDateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
                    isOverdue = dueDateObj.getTime() < Date.now();
                  }
                }

                const staffName = item.instructor_name || 'Unassigned Staff';
                const initials = staffName
                  .split(' ')
                  .map(n => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2) || 'ST';

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
                  >
                    {/* Header: Title + Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">{item.title}</h3>
                        <p className="text-xs text-slate-500 line-clamp-2">
                          {item.description || 'No detailed instructions provided.'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <span className="inline-block max-w-full truncate rounded-lg border border-teal-100 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                            {item.course_title || 'General Course'}
                          </span>
                          {item.attachment_url && (
                            <a
                              href={item.attachment_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-700 hover:text-teal-900"
                            >
                              <span>Starter Spec</span>
                              <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          item.status === 'published'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : item.status === 'draft'
                            ? 'border-amber-200 bg-amber-50 text-amber-700'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        {(item.status || 'published').toUpperCase()}
                      </span>
                    </div>

                    {/* Assigned Staff */}
                    <div className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
                      <div
                        aria-hidden="true"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700 text-[10px] font-bold text-white"
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-800">{staffName}</p>
                        <p className="truncate text-[10px] text-slate-500">{item.instructor_email || 'Staff Coordinator'}</p>
                      </div>
                    </div>

                    {/* Due Date & Rubric */}
                    <dl className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Due deadline</dt>
                        <dd className="mt-0.5 flex items-center gap-1 font-semibold text-slate-700">
                          <Calendar className="h-3 w-3 text-slate-400" aria-hidden="true" />
                          <span>{formattedDate}</span>
                        </dd>
                        {item.due_date && (
                          <dd className={`mt-0.5 text-[10px] font-bold ${isOverdue ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {isOverdue ? 'Past Deadline' : 'Active Window'}
                          </dd>
                        )}
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Rubric / marks</dt>
                        <dd className="mt-0.5 font-mono font-bold text-slate-900">
                          {item.total_points ?? item.total_marks ?? 100} pts
                        </dd>
                        <dd className="mt-0.5 text-[10px] text-slate-500">
                          Pass: {item.passing_marks ?? 40} pts
                        </dd>
                      </div>
                    </dl>

                    {/* Submissions Progress */}
                    <div className="space-y-1.5 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-slate-700">{totalSubmissions} turned in</span>
                        <span className="text-emerald-700">{graded} graded ({percentGraded}%)</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          style={{ width: `${percentGraded}%` }}
                          className="h-full rounded-full bg-emerald-500 transition-all"
                        />
                      </div>
                      {pending > 0 && (
                        <span className="inline-block rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                          {pending} pending staff grading
                        </span>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => openInspectModal(item)}
                        aria-label={`Inspect submissions for ${item.title}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-teal-50 px-3 text-xs font-bold text-teal-800 transition-colors hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Inspect ({totalSubmissions})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label={`Edit assignment ${item.title}`}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingAssignment(item)}
                        aria-label={`Delete assignment ${item.title}`}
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
                <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4">Assignment & Topic</th>
                    <th className="px-6 py-4">Parent Course</th>
                    <th className="px-6 py-4">Assigned Staff Coordinator</th>
                    <th className="px-6 py-4">Due Deadline</th>
                    <th className="px-6 py-4">Rubric / Marks</th>
                    <th className="px-6 py-4">Submissions Progress</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {assignments.map((item) => {
                    const isExpanded = expandedAssignmentId === item.id;
                    const rowSubs = inlineSubmissions[item.id] || [];
                    const totalSubmissions = item.submissions_count || 0;
                    const graded = item.graded_count || 0;
                    const pending = item.pending_count || 0;
                    const percentGraded = totalSubmissions > 0 ? Math.round((graded / totalSubmissions) * 100) : 0;

                    // Deadline check
                    let isOverdue = false;
                    let formattedDate = 'Flexible';
                    if (item.due_date) {
                      const dueDateObj = new Date(item.due_date);
                      if (!isNaN(dueDateObj.getTime())) {
                        formattedDate = dueDateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
                        isOverdue = dueDateObj.getTime() < Date.now();
                      }
                    }

                    // Staff name & initials
                    const staffName = item.instructor_name || 'Unassigned Staff';
                    const initials = staffName
                      .split(' ')
                      .map(n => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2) || 'ST';

                    return (
                      <React.Fragment key={item.id}>
                      <tr className={`transition-colors ${isExpanded ? 'bg-teal-50/40' : 'hover:bg-slate-50/70'}`}>
                        {/* Title & Description */}
                        <td className="px-6 py-4 max-w-xs">
                          <div className="space-y-1">
                            <p className="font-bold text-slate-900 line-clamp-1">{item.title}</p>
                            <p className="text-[11px] text-slate-500 font-normal line-clamp-2">
                              {item.description || 'No detailed instructions provided.'}
                            </p>
                            {item.attachment_url && (
                              <a
                                href={item.attachment_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] text-teal-700 hover:text-teal-900 font-semibold"
                              >
                                <span>Starter Spec Link</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        </td>

                        {/* Course */}
                        <td className="px-6 py-4">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 font-bold text-[11px] border border-teal-100 max-w-[160px] truncate">
                            {item.course_title || 'General Course'}
                          </span>
                        </td>

                        {/* Assigned Staff Coordinator */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-teal-600 to-purple-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-800 text-xs truncate">{staffName}</p>
                              <p className="text-[10px] text-slate-400 truncate">{item.instructor_email || 'Staff Coordinator'}</p>
                            </div>
                          </div>
                        </td>

                        {/* Due Date */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex flex-col gap-0.5">
                            <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              {formattedDate}
                            </span>
                            {item.due_date && (
                              <span className={`text-[10px] font-bold ${isOverdue ? 'text-rose-600' : 'text-emerald-600'}`}>
                                {isOverdue ? 'Past Deadline' : 'Active Window'}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Rubric / Marks */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="font-mono text-xs">
                            <span className="font-bold text-slate-900">{item.total_points ?? item.total_marks ?? 100} pts</span>
                            <span className="text-[10px] text-slate-400 block font-sans">
                              Pass: {item.passing_marks ?? 40} pts
                            </span>
                          </div>
                        </td>

                        {/* Submissions Progress */}
                        <td className="px-6 py-4 min-w-[170px]">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[10px] font-bold">
                              <span className="text-slate-700">{totalSubmissions} turned in</span>
                              <span className="text-emerald-700">{graded} graded</span>
                            </div>
                            {/* Progress bar */}
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden flex">
                              <div
                                style={{ width: `${percentGraded}%` }}
                                className="h-full bg-emerald-500 rounded-full transition-all"
                              />
                            </div>
                            {pending > 0 && (
                              <span className="inline-block px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 text-[9px] font-bold border border-amber-200">
                                {pending} pending staff grading
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-full font-bold text-[10px] border ${
                              item.status === 'published'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : item.status === 'draft'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                          >
                            {(item.status || 'published').toUpperCase()}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                if (isExpanded) {
                                  setExpandedAssignmentId(null);
                                  return;
                                }
                                setExpandedAssignmentId(item.id);
                                if (!inlineSubmissions[item.id]) {
                                  setLoadingInlineId(item.id);
                                  try {
                                    const subs = await api.getAssignmentSubmissions(item.id);
                                    setInlineSubmissions((prev) => ({ ...prev, [item.id]: subs }));
                                  } finally {
                                    setLoadingInlineId(null);
                                  }
                                }
                              }}
                              title="View Submitted Students"
                              aria-label={`View submissions for ${item.title}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 transition-colors cursor-pointer"
                            >
                              <span>Submissions ({totalSubmissions})</span>
                              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            </button>

                            <button
                              type="button"
                              onClick={() => openInspectModal(item)}
                              title="Open Gradebook Modal"
                              aria-label={`Gradebook for ${item.title}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Grade</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              title="Edit Assignment & Reassign Staff"
                              aria-label={`Edit assignment ${item.title}`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeletingAssignment(item)}
                              title="Delete Assignment"
                              aria-label={`Delete assignment ${item.title}`}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={8} className="bg-slate-50/90 px-5 py-4 border-t border-slate-200/80">
                            {loadingInlineId === item.id ? (
                              <p className="py-4 text-center text-xs text-slate-500">Loading submitted students...</p>
                            ) : rowSubs.length === 0 ? (
                              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center text-xs text-slate-500">
                                No students have submitted <strong>{item.title}</strong> yet.
                              </div>
                            ) : (
                              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                                <table className="w-full text-left text-xs">
                                  <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                                    <tr>
                                      <th className="px-4 py-2.5">Student</th>
                                      <th className="px-4 py-2.5">Submission</th>
                                      <th className="px-4 py-2.5">Status</th>
                                      <th className="px-4 py-2.5">Score</th>
                                      <th className="px-4 py-2.5">Submitted</th>
                                      <th className="px-4 py-2.5 text-right">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {rowSubs.map((sub) => (
                                      <tr key={sub.id} className="hover:bg-slate-50/70">
                                        <td className="px-4 py-2.5">
                                          <p className="font-bold text-slate-900">{sub.student_name || `Student #${sub.student}`}</p>
                                          <p className="text-[11px] text-slate-500">{sub.student_email || ''}</p>
                                        </td>
                                        <td className="px-4 py-2.5 max-w-xs">
                                          <p className="text-slate-700 line-clamp-1">{sub.submission_text || '—'}</p>
                                          {sub.submitted_file && (
                                            <a href={sub.submitted_file} target="_blank" rel="noreferrer" className="text-[11px] text-teal-700 hover:underline inline-flex items-center gap-1">
                                              <span>Open Link</span>
                                              <ExternalLink className="w-3 h-3" />
                                            </a>
                                          )}
                                        </td>
                                        <td className="px-4 py-2.5">
                                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${sub.status === 'graded' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                                            {(sub.status || 'submitted').toUpperCase()}
                                          </span>
                                        </td>
                                        <td className="px-4 py-2.5 font-mono font-bold text-slate-900">
                                          {sub.marks_obtained !== undefined && sub.marks_obtained !== null ? `${sub.marks_obtained} pts` : 'Pending'}
                                        </td>
                                        <td className="px-4 py-2.5 text-[11px] text-slate-500">
                                          {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString() : '—'}
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                          <button
                                            type="button"
                                            onClick={() => openInspectModal(item)}
                                            className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-[11px] font-bold cursor-pointer"
                                          >
                                            Grade
                                          </button>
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

      {/* ========================================================================= */}
      {/* MODAL 1: Create or Edit & Reassign Assignment to Staff                     */}
      {/* ========================================================================= */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !formSubmitting) {
              setShowCreateModal(false);
            }
          }}
        >
          <div
            ref={createEditModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={editingAssignment ? 'Edit assignment' : 'Create assignment'}
            className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl lms-scale-in sm:rounded-3xl"
          >
            {/* Modal Header */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-8">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-teal-100 bg-teal-50 text-teal-700">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    {editingAssignment ? 'Edit Assignment & Reassign Staff' : 'Create & Delegate Assignment to Staff'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {editingAssignment
                      ? 'Modify assignment requirements, due dates, marks rubric, or staff coordinator.'
                      : 'Design a project or capstone deliverable and assign an instructor/staff member to oversee and grade it.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={formSubmitting}
                aria-label="Close assignment modal"
                onClick={() => setShowCreateModal(false)}
                className="shrink-0 rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmitAssignment} className="flex min-h-0 flex-col text-sm">
              <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 py-5 sm:px-8">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Assignment Title */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-800">
                  Assignment Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g., Enterprise Microservices Architecture & Docker Deployment"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none text-slate-900 font-medium"
                />
              </div>

              {/* Course & Assigned Staff Pair */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Parent Course */}
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-800">
                    Parent Course Program <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.course_id}
                    onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none text-slate-900 font-medium"
                  >
                    <option value="">Select a course...</option>
                    {courses.map(c => (
                      <option key={c.id} value={String(c.id)}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Assigned Staff Coordinator */}
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-800">
                    Assigned Staff / Evaluator <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.instructor_id}
                    onChange={(e) => setFormData({ ...formData, instructor_id: e.target.value })}
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none text-slate-900 font-medium"
                  >
                    <option value="">Select an instructor or staff...</option>
                    {staffUsers.map(u => {
                      const name = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || u.email;
                      return (
                        <option key={u.id} value={String(u.id)}>
                          {name} — {u.email} ({u.role})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Description & Deliverables Rubric */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-800">
                  Deliverable Instructions & Evaluation Rubric
                </label>
                <textarea
                  rows={4}
                  placeholder="Detail the technical specifications, required GitHub branches, architecture diagrams, testing standards, and submission format..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none leading-relaxed text-slate-900"
                />
              </div>

              {/* Test Case Link */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-800">
                  Test Case Link (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://github.com/organization/test-cases or cloud doc link"
                  value={formData.attachment_url}
                  onChange={(e) => setFormData({ ...formData, attachment_url: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none text-slate-900 font-mono text-[11px]"
                />
              </div>

              {/* Due Date & Marks Rubric */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Due Date */}
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-800">Due Deadline</label>
                  <input
                    type="datetime-local"
                    value={formData.due_date}
                    onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none text-slate-900"
                  />
                </div>

                {/* Total Marks */}
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-800">Total Marks (Max)</label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={formData.total_marks}
                    onChange={(e) => setFormData({ ...formData, total_marks: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none text-slate-900 font-bold"
                  />
                </div>

                {/* Passing Marks */}
                <div className="space-y-1.5">
                  <label className="font-bold text-slate-800">Passing Threshold</label>
                  <input
                    type="number"
                    min={1}
                    max={formData.total_marks}
                    value={formData.passing_marks}
                    onChange={(e) => setFormData({ ...formData, passing_marks: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none text-slate-900 font-bold"
                  />
                </div>
              </div>

              {/* Status */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-800">Publication Status</label>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input
                      type="radio"
                      name="status"
                      value="published"
                      checked={formData.status === 'published'}
                      onChange={() => setFormData({ ...formData, status: 'published' })}
                      className="text-teal-700 focus:ring-teal-600"
                    />
                    <span>Published (Visible to students)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                    <input
                      type="radio"
                      name="status"
                      value="draft"
                      checked={formData.status === 'draft'}
                      onChange={() => setFormData({ ...formData, status: 'draft' })}
                      className="text-teal-700 focus:ring-teal-600"
                    />
                    <span>Draft (Admin & Staff preview only)</span>
                  </label>
                </div>
              </div>

              </div>
              {/* Modal Buttons */}
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-8">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={formSubmitting}
                  className="px-4 py-2.5 rounded-xl text-slate-600 font-bold hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold shadow-md shadow-teal-200 transition-all flex items-center gap-2 cursor-pointer"
                >
                  {formSubmitting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Assignment...</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{editingAssignment ? 'Save & Update Delegation' : 'Create & Assign to Staff'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: Inspect Submissions & Evaluation Gradebook                       */}
      {/* ========================================================================= */}
      {inspectAssignment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingGrade) {
              setInspectAssignment(null);
            }
          }}
        >
          <div
            ref={inspectModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Assignment submissions"
            className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-slate-200 my-8 lms-scale-in max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-teal-50 text-teal-800 font-bold text-[10px] uppercase border border-teal-100">
                    {inspectAssignment.course_title}
                  </span>
                  <span className="text-xs text-slate-400 font-medium">
                    Assigned Staff: <strong className="text-slate-800">{inspectAssignment.instructor_name}</strong>
                  </span>
                </div>
                <h3 className="text-xl font-black text-slate-900">{inspectAssignment.title}</h3>
                <p className="text-xs text-slate-500">
                  Rubric: {inspectAssignment.total_points ?? inspectAssignment.total_marks ?? 100} Max Marks | Passing: {inspectAssignment.passing_marks ?? 40} Marks
                </p>
              </div>

              <button
                type="button"
                disabled={savingGrade}
                aria-label="Close submissions modal"
                onClick={() => setInspectAssignment(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Success message banner if updated */}
            {gradeSuccessMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{gradeSuccessMsg}</span>
              </div>
            )}

            {/* Submissions Search & Stats Header */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
              <div className="flex items-center gap-4 text-xs">
                <div>
                  <span className="text-slate-400">Total Submissions:</span>{' '}
                  <strong className="text-slate-800 font-bold">{submissions.length}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Evaluated:</span>{' '}
                  <strong className="text-emerald-700 font-bold">
                    {submissions.filter(s => s.status === 'graded' || (s.status !== 'resubmit' && s.marks_obtained !== null)).length}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Pending / Resubmit:</span>{' '}
                  <strong className="text-amber-700 font-bold">
                    {submissions.filter(s => s.status === 'resubmit' || (s.status !== 'graded' && s.marks_obtained === null)).length}
                  </strong>
                </div>
              </div>

              <div className="relative w-full sm:w-64">
                <input
                  type="text"
                  placeholder="Filter by student name or email..."
                  value={submissionSearch}
                  onChange={(e) => setSubmissionSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-teal-600 outline-none"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
              </div>
            </div>

            {/* Submissions List Content */}
            <div className="overflow-y-auto space-y-4 pr-1 flex-1">
              {loadingSubmissions ? (
                <div className="py-12 text-center text-slate-400 space-y-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-teal-600 mx-auto" />
                  <p className="text-xs font-semibold">Loading student submissions & deliverables...</p>
                </div>
              ) : submissions.length === 0 ? (
                <div className="py-12 text-center bg-slate-50/60 rounded-2xl border border-dashed border-slate-200 space-y-2">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                  <h4 className="font-bold text-slate-700 text-sm">No Student Submissions Yet</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Students enrolled in this course have not turned in deliverables for this assignment yet.
                  </p>
                </div>
              ) : (
                submissions
                  .filter(s => {
                    const q = submissionSearch.toLowerCase();
                    return (
                      !submissionSearch ||
                      (s.student_name || '').toLowerCase().includes(q) ||
                      (s.student_email || '').toLowerCase().includes(q)
                    );
                  })
                  .map((sub) => {
                    const isResubmit = sub.status === 'resubmit';
                    const isGraded = !isResubmit && (sub.status === 'graded' || (sub.marks_obtained !== null && sub.marks_obtained !== undefined));
                    const maxMarks = inspectAssignment.total_points ?? inspectAssignment.total_marks ?? 100;
                    const isPassed = sub.marks_obtained !== null && sub.marks_obtained !== undefined && sub.marks_obtained >= (inspectAssignment.passing_marks ?? 40);
                    const isEditingThis = gradingSubmissionId === sub.id;

                    const studentInitials = (sub.student_name || 'ST')
                      .split(' ')
                      .map(n => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2);

                    return (
                      <div
                        key={sub.id}
                        className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3.5 hover:border-slate-300 transition-all"
                      >
                        {/* Student Row */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                              {studentInitials}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900 text-sm">{sub.student_name || 'Enrolled Student'}</p>
                              <p className="text-[11px] text-slate-400">{sub.student_email}</p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-[11px] text-slate-400 flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                            </span>

                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase flex items-center gap-1 ${
                                isResubmit
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : isGraded
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              {isResubmit ? (
                                <AlertCircle className="w-3 h-3" />
                              ) : isGraded ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <Clock className="w-3 h-3" />
                              )}
                              <span>
                                {isResubmit ? 'Requires Resubmission' : isGraded ? 'Graded' : 'Awaiting Review'}
                              </span>
                            </span>
                          </div>
                        </div>

                        {/* Deliverables: Document Attachment(s) or Repository Link & Notes */}
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                          {sub.submitted_file ? (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                                <Paperclip className="w-3.5 h-3.5 text-teal-700" />
                                <span>Student Deliverable:</span>
                              </span>

                              {isDirectDocument(sub.submitted_file) ? (
                                <div className="inline-flex items-center rounded-lg border shadow-2xs overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewFile({
                                        url: sub.submitted_file || '',
                                        name: sub.submitted_file?.split('/').pop(),
                                        title: `${inspectAssignment.title} - ${sub.student_name || 'Student Deliverable'}`
                                      })
                                    }
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-bold text-xs cursor-pointer transition-colors ${
                                      getFileMetadata(sub.submitted_file).badgeClass
                                    }`}
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Preview {getFileMetadata(sub.submitted_file).label}</span>
                                  </button>
                                  <a
                                    href={sub.submitted_file}
                                    target="_blank"
                                    rel="noreferrer"
                                    download
                                    title="Download file directly"
                                    className="px-2 py-1.5 bg-white border-l border-slate-200 text-slate-600 hover:text-teal-800 transition-colors"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </a>
                                </div>
                              ) : (
                                <a
                                  href={sub.submitted_file}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-slate-200 rounded-lg text-teal-700 hover:text-teal-900 font-bold font-mono text-[11px] transition-colors shadow-2xs"
                                >
                                  <span>View Repository / Live URL</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                            </div>
                          ) : (
                            <p className="text-slate-400 italic">No external file or URL submitted.</p>
                          )}

                          {/* Additional attached files list if present */}
                          {sub.files && sub.files.length > 0 && (
                            <div className="space-y-1 pt-1 border-t border-slate-200/60">
                              <span className="text-[10px] uppercase font-bold text-slate-500">
                                Attached Documents ({sub.files.length}):
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {sub.files.map(f => {
                                  const meta = getFileMetadata(f.file_name || f.file_url);
                                  return (
                                    <div key={f.id} className="inline-flex items-center rounded-lg border shadow-2xs overflow-hidden">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPreviewFile({
                                            url: f.file_url,
                                            name: f.file_name,
                                            size: f.file_size,
                                            title: `${inspectAssignment.title} - ${f.file_name}`
                                          })
                                        }
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold cursor-pointer ${meta.badgeClass}`}
                                      >
                                        <Eye className="w-3 h-3" />
                                        <span className="truncate max-w-[140px]">{f.file_name}</span>
                                      </button>
                                      <a
                                        href={f.file_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        download
                                        title="Download directly"
                                        className="px-1.5 py-1 bg-white border-l border-slate-200 text-slate-600 hover:text-teal-800"
                                      >
                                        <Download className="w-3 h-3" />
                                      </a>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {sub.submission_text && (
                            <div className="space-y-1 pt-1 border-t border-slate-200/60">
                              <span className="text-[10px] uppercase font-bold text-slate-400">Student Notes:</span>
                              <p className="text-slate-700 text-xs bg-white p-2.5 rounded-lg border border-slate-200 font-mono text-[11px] leading-relaxed">
                                {sub.submission_text}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Grade and Feedback Section */}
                        {isEditingThis ? (
                          /* Quick Grade Edit Form */
                          <div className="p-4 bg-teal-50/50 rounded-xl border border-teal-200 space-y-3 text-xs">
                            <h5 className="font-bold text-teal-900">Direct Evaluation & Grade Override</h5>
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                              <div className="space-y-1">
                                <label className="font-bold text-slate-700">Marks (Out of {maxMarks})</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={maxMarks}
                                  value={gradeInput}
                                  onChange={(e) => setGradeInput(e.target.value)}
                                  className="w-28 px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-900 outline-none focus:border-teal-600"
                                />
                              </div>
                              <div className="flex-1 space-y-1">
                                <label className="font-bold text-slate-700">Feedback / Evaluation Comment</label>
                                <input
                                  type="text"
                                  placeholder="Provide constructive code feedback..."
                                  value={feedbackInput}
                                  onChange={(e) => setFeedbackInput(e.target.value)}
                                  className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-900 outline-none focus:border-teal-600"
                                />
                              </div>
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setGradingSubmissionId(null)}
                                className="px-3 py-1.5 rounded-lg text-slate-600 font-bold hover:bg-slate-200 transition-colors"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveQuickGrade(sub.id)}
                                disabled={savingGrade || !gradeInput}
                                className="px-4 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold transition-all flex items-center gap-1.5"
                              >
                                <Send className="w-3 h-3" />
                                <span>{savingGrade ? 'Saving...' : 'Record Grade'}</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          /* Current Marks Display */
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                            <div>
                              {isGraded ? (
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-black text-sm text-slate-900">
                                      {sub.marks_obtained} / {maxMarks} Marks
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                        isPassed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                      }`}
                                    >
                                      {isPassed ? 'Passed' : 'Needs Improvement'}
                                    </span>
                                    {sub.graded_by_name && (
                                      <span className="text-[10px] text-slate-400">
                                        (Evaluated by {sub.graded_by_name})
                                      </span>
                                    )}
                                  </div>
                                  {sub.feedback && (
                                    <p className="text-xs text-slate-600 italic">
                                      "{sub.feedback}"
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-amber-600 font-semibold flex items-center gap-1">
                                  <AlertCircle className="w-3.5 h-3.5" />
                                  Awaiting evaluator review from staff coordinator.
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => startQuickGrade(sub)}
                              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 hover:text-teal-800 text-slate-700 text-xs font-bold transition-colors cursor-pointer self-start sm:self-auto"
                            >
                              {isGraded ? 'Adjust Grade' : 'Grade Submission'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
              )}
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setInspectAssignment(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Close Gradebook
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: Delete Assignment Confirmation Modal                             */}
      {/* ========================================================================= */}
      {deletingAssignment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleteSubmitting) {
              setDeletingAssignment(null);
            }
          }}
        >
          <div
            ref={deleteModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Delete assignment"
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-slate-200 lms-scale-in"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-lg font-black text-slate-900">Delete Assignment?</h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to permanently delete <strong className="text-slate-800">"{deletingAssignment.title}"</strong>?
              </p>
              <p className="text-[11px] text-rose-600 font-semibold pt-1">
                This will also erase all associated student deliverables and grade records.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingAssignment(null)}
                disabled={deleteSubmitting}
                className="w-1/2 py-2.5 rounded-xl text-slate-600 font-bold hover:bg-slate-100 transition-colors text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAssignment}
                disabled={deleteSubmitting}
                className="w-1/2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-rose-200 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {deleteSubmitting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Confirm Delete</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document Preview Modal */}
      {previewFile && (
        <DocumentPreviewModal
          isOpen={Boolean(previewFile)}
          onClose={() => setPreviewFile(null)}
          fileUrl={previewFile.url}
          fileName={previewFile.name}
          fileSize={previewFile.size}
          title={previewFile.title}
        />
      )}
    </div>
  );
};
