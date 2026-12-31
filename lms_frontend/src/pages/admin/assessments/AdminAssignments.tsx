import React, { useState, useEffect, useMemo } from 'react';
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
  ArrowRight,
  SlidersHorizontal,
  Info,
  Paperclip,
  FileSpreadsheet,
  File
} from 'lucide-react';
import { api } from '../../../services/api';
import { Assignment, AssignmentsPageStats, AssignmentSubmission, Course, User } from '../../../types';
import { DocumentPreviewModal } from '../../../components/common/DocumentPreviewModal';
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
  const [deleteError, setDeleteError] = useState<string | null>(null);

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
    setDeleteError(null);
    try {
      const success = await api.deleteAssignment(deletingAssignment.id);
      if (success) {
        setAssignments(prev => prev.filter(a => a.id !== deletingAssignment.id));
        setDeletingAssignment(null);
        setReloadKey((k) => k + 1);
      } else {
        setDeleteError('Could not delete this assignment. Please try again.');
      }
    } catch (err) {
      console.error('Failed to delete assignment:', err);
      setDeleteError('Server error while deleting this assignment.');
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
      <header className="flex flex-col gap-3 pt-1 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="mb-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08683a]">
            <span aria-hidden="true" className="inline-block h-3.5 w-1 rounded-full bg-[#0a6d3e]" />
            <span>Submissions governance</span>
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-[30px] sm:leading-tight">
            Assignments &amp; capstone delegation
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600 sm:text-sm">
            Assign deliverables to staff, review submissions, and track grading turnaround.
          </p>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            title="Refresh assignments data"
            aria-label="Refresh assignments"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-200/90 bg-white text-[#08683a] shadow-2xs transition hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-emerald-200/90 bg-[#f4faf6] px-3.5 text-xs font-bold text-[#075832] shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer sm:flex-none sm:px-4"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-4 text-xs font-bold text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.45)] transition hover:from-[#0e8a4e] hover:to-[#066035] cursor-pointer sm:flex-none sm:px-5"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Create assignment</span>
          </button>
        </div>
      </header>

      {/* Wavy KPI Cards */}
      <div aria-label="Assignment metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <div
          className="relative flex min-h-[96px] min-w-0 items-center gap-3 overflow-hidden rounded-2xl border border-emerald-100/90 px-4 py-3.5 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.14)]"
          style={{ background: 'linear-gradient(135deg, #f3fcf7 0%, #ffffff 55%, #dff6e8 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-14 w-32">
            <path d="M0 90 C65 78, 120 26, 220 12 L220 90 Z" fill="#9de5be" opacity="0.45" />
          </svg>
          <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100/90 text-[#0c9452] shadow-inner">
            <BookOpen aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-slate-800">Assignments</p>
            <p className="mt-0.5 text-xl font-extrabold leading-tight text-slate-950">{loading ? '—' : totalAssignmentsCount}</p>
            <p className="truncate text-[10px] font-medium text-slate-600">{courses.length} courses</p>
          </div>
        </div>

        <div
          className="relative flex min-h-[96px] min-w-0 items-center gap-3 overflow-hidden rounded-2xl border border-sky-100/90 px-4 py-3.5 shadow-[0_4px_16px_-6px_rgba(12,123,212,0.14)]"
          style={{ background: 'linear-gradient(135deg, #f0f8ff 0%, #ffffff 52%, #d4efee 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-14 w-32">
            <path d="M0 90 C65 74, 128 28, 220 14 L220 90 Z" fill="#8ad4df" opacity="0.44" />
          </svg>
          <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-100/95 text-[#0c78d1] shadow-inner">
            <FileText aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-slate-800">Submissions</p>
            <p className="mt-0.5 text-xl font-extrabold leading-tight text-slate-950">{loading ? '—' : totalSubmissionsTurnedIn}</p>
            <p className="truncate text-[10px] font-medium text-slate-600">Solutions received</p>
          </div>
        </div>

        <div
          className="relative flex min-h-[96px] min-w-0 items-center gap-3 overflow-hidden rounded-2xl border border-amber-100/90 px-4 py-3.5 shadow-[0_4px_16px_-6px_rgba(180,83,9,0.12)]"
          style={{ background: 'linear-gradient(135deg, #fffdf5 0%, #ffffff 55%, #fef1d3 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-14 w-32">
            <path d="M0 90 C70 72, 130 34, 220 18 L220 90 Z" fill="#fcd34d" opacity="0.34" />
          </svg>
          <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100/90 text-amber-700 shadow-inner">
            <Clock aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-slate-800">Awaiting Review</p>
            <p className="mt-0.5 text-xl font-extrabold leading-tight text-amber-700">{loading ? '—' : totalPendingSubmissions}</p>
            <p className="truncate text-[10px] font-medium text-slate-600">Pending evaluation</p>
          </div>
        </div>

        <div
          className="relative flex min-h-[96px] min-w-0 items-center gap-3 overflow-hidden rounded-2xl border border-emerald-200/80 px-4 py-3.5 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.16)]"
          style={{ background: 'linear-gradient(135deg, #ecfbf1 0%, #f8fef9 48%, #c9efd2 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-14 w-32">
            <path d="M0 90 C60 66, 125 22, 220 10 L220 90 Z" fill="#84dd9b" opacity="0.48" />
          </svg>
          <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100/95 text-[#08683a] shadow-inner">
            <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-slate-800">Graded</p>
            <p className="mt-0.5 text-xl font-extrabold leading-tight text-slate-950">{loading ? '—' : totalGradedSubmissions}</p>
            <p className="truncate text-[10px] font-medium text-slate-600">Marks &amp; feedback</p>
          </div>
        </div>

        <div
          className="relative flex min-h-[96px] min-w-0 items-center gap-3 overflow-hidden rounded-2xl border border-emerald-100/90 px-4 py-3.5 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.14)] sm:col-span-2 lg:col-span-1"
          style={{ background: 'linear-gradient(135deg, #f3fcf7 0%, #ffffff 55%, #dff5e6 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-14 w-32">
            <path d="M0 90 C65 78, 120 26, 220 12 L220 90 Z" fill="#9de5be" opacity="0.45" />
          </svg>
          <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100/90 text-[#0c9452] shadow-inner">
            <Users aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-[11px] font-bold text-slate-800">Staff Evaluators</p>
            <p className="mt-0.5 text-xl font-extrabold leading-tight text-slate-950">{loading ? '—' : activeStaffDelegates}</p>
            <p className="truncate text-[10px] font-medium text-slate-600">Active coordinators</p>
          </div>
          <span aria-hidden="true" className="relative z-10 hidden h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs sm:flex xl:hidden">
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="space-y-3 rounded-2xl border border-emerald-100/90 bg-white p-3.5 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.12)] sm:p-4">
        <div className="flex flex-col items-stretch gap-2.5 lg:flex-row lg:items-center">
          {/* Search Box */}
          <div className="relative min-w-0 flex-1">
            <input
              aria-label="Search assignments, parent courses, or staff coordinators"
              type="search"
              placeholder="Search assignments, parent courses, or staff..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="min-h-10 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-9 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
            />
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0c7a45]/70" />
          </div>

          {/* Filters Group */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <div className="relative min-w-0">
              <select
                value={selectedCourse}
                onChange={(e) => {
                  setSelectedCourse(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-10 w-full appearance-none rounded-xl border border-emerald-100 bg-[#f4faf6] pl-3 pr-8 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#0a6d3e] focus:bg-white sm:w-auto cursor-pointer"
              >
                <option value="all">All Courses ({courses.length})</option>
                {courses.map(c => (
                  <option key={c.id} value={String(c.id)}>
                    {c.title}
                  </option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#08683a]/70" />
            </div>

            <div className="relative min-w-0">
              <select
                value={selectedStaff}
                onChange={(e) => {
                  setSelectedStaff(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-10 w-full appearance-none rounded-xl border border-emerald-100 bg-[#f4faf6] pl-3 pr-8 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#0a6d3e] focus:bg-white sm:w-auto cursor-pointer"
              >
                <option value="all">All Staff ({staffUsers.length})</option>
                {staffUsers.map(u => {
                  const name = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || u.email;
                  return (
                    <option key={u.id} value={String(u.id)}>
                      {name} ({u.role})
                    </option>
                  );
                })}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#08683a]/70" />
            </div>

            <div className="relative min-w-0">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-10 w-full appearance-none rounded-xl border border-emerald-100 bg-[#f4faf6] pl-3 pr-8 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#0a6d3e] focus:bg-white sm:w-auto cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#08683a]/70" />
            </div>

            <div className="relative min-w-0">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="h-10 w-full appearance-none rounded-xl border border-emerald-100 bg-[#f4faf6] pl-3 pr-8 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#0a6d3e] focus:bg-white sm:w-auto cursor-pointer"
              >
                <option value="latest">Sort: Latest</option>
                <option value="due_date">Sort: Due Date</option>
                <option value="submissions">Sort: Submissions</option>
                <option value="points">Sort: Total Marks</option>
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#08683a]/70" />
            </div>
          </div>
        </div>

        {/* Active Filter Tags */}
        {(search || selectedCourse !== 'all' || selectedStaff !== 'all' || statusFilter !== 'all') && (
          <div className="flex flex-wrap items-center gap-2 border-t border-emerald-100 pt-2.5 text-[11px] text-slate-500">
            <span className="font-bold text-[#08683a]">Active filters:</span>
            {search && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-[#075832]">
                Keyword: &ldquo;{search}&rdquo;
              </span>
            )}
            {selectedCourse !== 'all' && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-[#075832]">
                Course: {courses.find(c => String(c.id) === selectedCourse)?.title || selectedCourse}
              </span>
            )}
            {selectedStaff !== 'all' && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-[#075832]">
                Staff: {staffUsers.find(u => String(u.id) === selectedStaff)?.email || selectedStaff}
              </span>
            )}
            {statusFilter !== 'all' && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold capitalize text-[#075832]">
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
              className="ml-1 text-xs font-bold text-rose-600 underline hover:text-rose-700 cursor-pointer"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Main Assignments Table (all screen sizes including mobile) */}
      <div className="overflow-hidden rounded-2xl border border-emerald-100/90 bg-white shadow-[0_8px_28px_-12px_rgba(4,79,43,0.16)]">
        {loading ? (
          <div className="px-6 py-12 text-center text-slate-500" role="status">
            <div className="flex flex-col items-center justify-center gap-2">
              <RefreshCw className="h-6 w-6 animate-spin text-[#0a6d3e]" aria-hidden="true" />
              <p className="text-xs font-semibold">Loading assignments and staff delegations...</p>
            </div>
          </div>
        ) : assignments.length === 0 ? (
          <div className="px-6 py-12 text-center text-slate-400">
            <div className="flex flex-col items-center justify-center gap-2">
              <AlertCircle className="h-8 w-8 text-emerald-200" aria-hidden="true" />
              <p className="text-sm font-bold text-slate-700">No assignments found matching criteria</p>
              <p className="text-xs text-slate-500">Try adjusting your filters or click &ldquo;Create assignment&rdquo; to delegate a new assignment.</p>
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-3 rounded-full bg-gradient-to-r from-[#0c7a45] to-[#044f2b] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:from-[#0e8a4e] hover:to-[#066035] cursor-pointer"
              >
                Create Assignment
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-semibold text-[#08683a] lg:hidden">
              <span>Swipe horizontally to view all columns</span>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
            </div>

            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[1060px] text-left text-xs">
                <thead className="border-b border-emerald-200/80 bg-gradient-to-r from-[#e7f6ee] via-[#f1fbf5] to-[#e1f3e9] text-[10.5px] font-extrabold uppercase tracking-[0.09em] text-[#075832]">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                        <span>Assignment</span>
                      </span>
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                        <span>Course</span>
                      </span>
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                      <span className="inline-flex items-center gap-1.5">
                        <Users aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                        <span>Staff Coordinator</span>
                      </span>
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                        <span>Due Date</span>
                      </span>
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Marks</th>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Submissions</th>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Status</th>
                    <th className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                      <span className="inline-flex items-center justify-end gap-1.5">
                        <SlidersHorizontal aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                        <span>Actions</span>
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100/70 font-medium text-slate-700">
                  {assignments.map((item) => {
                    const isExpanded = expandedAssignmentId === item.id;
                    const rowSubs = inlineSubmissions[item.id] || [];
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
                      <React.Fragment key={item.id}>
                      <tr className={`align-middle transition-colors ${isExpanded ? 'bg-[#eaf8f0]' : 'odd:bg-white even:bg-[#fafdfb] hover:bg-[#eef9f2]'}`}>
                        <td className="max-w-xs px-4 py-3.5 sm:px-5">
                          <div className="space-y-0.5">
                            <p className="line-clamp-1 font-bold text-slate-900">{item.title}</p>
                            <p className="line-clamp-1 text-[11px] font-normal text-slate-500">
                              {item.description || 'No detailed instructions provided.'}
                            </p>
                            {item.attachment_url && (
                              <a
                                href={item.attachment_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-[#08683a] hover:underline"
                              >
                                <span>Starter Spec</span>
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                          <span className="inline-block max-w-[160px] truncate rounded-full border border-emerald-200/70 bg-emerald-50/70 px-2.5 py-1 text-[10px] font-bold text-[#075832]">
                            {item.course_title || 'General Course'}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 sm:px-5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#d9f5e6] to-[#b2e8cb] text-[10px] font-extrabold text-[#065730] ring-2 ring-white shadow-2xs">
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-slate-900">{staffName}</p>
                              <p className="truncate text-[10px] text-slate-500">{item.instructor_email || 'Staff Coordinator'}</p>
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                          <div className="flex flex-col gap-0.5">
                            <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              {formattedDate}
                            </span>
                            {item.due_date && (
                              <span className={`text-[10px] font-bold ${isOverdue ? 'text-rose-600' : 'text-emerald-700'}`}>
                                {isOverdue ? 'Past Deadline' : 'Active Window'}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                          <div className="font-mono text-xs">
                            <span className="font-bold text-slate-900">{item.total_points ?? item.total_marks ?? 100} pts</span>
                            <span className="block font-sans text-[10px] text-slate-500">
                              Pass: {item.passing_marks ?? 40} pts
                            </span>
                          </div>
                        </td>

                        <td className="min-w-[165px] px-4 py-3.5 sm:px-5">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[10px] font-bold">
                              <span className="text-slate-700">{totalSubmissions} turned in</span>
                              <span className="text-emerald-700">{graded} graded</span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-100/70">
                              <div
                                style={{ width: `${percentGraded}%` }}
                                className="h-full rounded-full bg-gradient-to-r from-[#0c7a45] to-emerald-400 transition-all"
                              />
                            </div>
                            {pending > 0 && (
                              <span className="inline-block rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700">
                                {pending} pending grading
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                              item.status === 'published'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : item.status === 'draft'
                                ? 'border-amber-200 bg-amber-50 text-amber-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                item.status === 'published' ? 'bg-emerald-500' : item.status === 'draft' ? 'bg-amber-500' : 'bg-slate-400'
                              }`}
                            />
                            <span>{(item.status || 'published').toUpperCase()}</span>
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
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
                              className="inline-flex min-h-8 items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 text-[10px] font-bold text-[#075832] transition hover:bg-emerald-100 cursor-pointer"
                            >
                              <span>Submissions ({totalSubmissions})</span>
                              {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                            </button>

                            <button
                              type="button"
                              onClick={() => openInspectModal(item)}
                              title="Open Gradebook Modal"
                              aria-label={`Gradebook for ${item.title}`}
                              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-gradient-to-r from-[#0c7a45] to-[#055830] px-3 text-[10px] font-bold text-white shadow-xs transition hover:from-[#0e8a4e] hover:to-[#066638] cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              <span>Grade</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              title="Edit Assignment & Reassign Staff"
                              aria-label={`Edit assignment ${item.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#08683a] cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setDeletingAssignment(item)}
                              title="Delete Assignment"
                              aria-label={`Delete assignment ${item.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={8} className="border-t border-emerald-100 bg-[#f4faf6] px-4 py-4 sm:px-5">
                            {loadingInlineId === item.id ? (
                              <p className="py-4 text-center text-xs text-slate-500">Loading submitted students...</p>
                            ) : rowSubs.length === 0 ? (
                              <div className="rounded-xl border border-dashed border-emerald-200 bg-white px-4 py-5 text-center text-xs text-slate-500">
                                No students have submitted <strong>{item.title}</strong> yet.
                              </div>
                            ) : (
                              <div className="overflow-x-auto rounded-2xl border border-emerald-100 bg-white">
                                <table className="w-full text-left text-xs">
                                  <thead className="border-b border-emerald-100 bg-emerald-50/60 text-[10px] font-bold uppercase tracking-wider text-[#075832]">
                                    <tr>
                                      <th className="px-4 py-2.5">Student</th>
                                      <th className="px-4 py-2.5">Submission</th>
                                      <th className="px-4 py-2.5">Status</th>
                                      <th className="px-4 py-2.5">Score</th>
                                      <th className="px-4 py-2.5">Submitted</th>
                                      <th className="px-4 py-2.5 text-right">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-emerald-100/70">
                                    {rowSubs.map((sub) => (
                                      <tr key={sub.id} className="hover:bg-[#eef9f2]">
                                        <td className="px-4 py-2.5">
                                          <p className="font-bold text-slate-900">{sub.student_name || `Student #${sub.student}`}</p>
                                          <p className="text-[11px] text-slate-500">{sub.student_email || ''}</p>
                                        </td>
                                        <td className="max-w-xs px-4 py-2.5">
                                          <p className="line-clamp-1 text-slate-700">{sub.submission_text || '—'}</p>
                                          {sub.submitted_file && (
                                            <a href={sub.submitted_file} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#08683a] hover:underline">
                                              <span>Open Link</span>
                                              <ExternalLink className="h-3 w-3" />
                                            </a>
                                          )}
                                        </td>
                                        <td className="px-4 py-2.5">
                                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${sub.status === 'graded' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-amber-200 bg-amber-50 text-amber-700'}`}>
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
                                            className="inline-flex rounded-full bg-gradient-to-r from-[#0c7a45] to-[#055830] px-3 py-1 text-[10px] font-bold text-white cursor-pointer"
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
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2.5 border-t border-emerald-100 bg-gradient-to-r from-[#f8fcfa] via-white to-[#f4faf6] px-3 py-3 text-[11px] font-medium text-slate-600 sm:flex-nowrap sm:gap-x-4 sm:px-5 sm:text-xs">
            <span className="order-1 whitespace-nowrap">
              Showing <strong className="font-bold text-slate-800">{startItem}–{endItem}</strong> of <strong className="font-bold text-slate-800">{totalFilteredCount}</strong> entries
            </span>

            <div className="order-3 flex w-full items-center justify-center gap-1 sm:order-2 sm:w-auto">
              <button
                type="button"
                disabled={safeCurrentPage <= 1}
                aria-label="Previous page"
                onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))}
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
                disabled={safeCurrentPage >= totalPages}
                aria-label="Next page"
                onClick={() => setCurrentPage(Math.min(totalPages, safeCurrentPage + 1))}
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

      {/* ========================================================================= */}
      {/* MODAL 1: Create or Edit & Reassign Assignment to Staff                     */}
      {/* ========================================================================= */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5 lms-fade-in"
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
            className="flex max-h-[min(92dvh,880px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-2xl outline-none sm:rounded-3xl lms-scale-in"
          >
            {/* Emerald gradient sticky header */}
            <header
              className="flex shrink-0 items-start justify-between gap-3 border-b border-emerald-200/70 px-5 py-4 sm:px-6 sm:py-5"
              style={{
                background: 'linear-gradient(115deg, #e3f7eb 0%, #f1fbf5 48%, #b9e8cc 78%, #1c9159 100%)',
              }}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-white/80 bg-gradient-to-br from-[#0c7a45] to-[#044f2b] text-white shadow-md">
                  <UserCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="mb-0.5 inline-flex items-center rounded-full border border-emerald-300/70 bg-white/85 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#08683a] shadow-2xs">
                    {editingAssignment ? 'Delegation Update' : 'New Assignment'}
                  </p>
                  <h3 className="text-base font-extrabold leading-snug tracking-tight text-slate-950 sm:text-lg">
                    {editingAssignment ? 'Edit Assignment & Reassign Staff' : 'Create & Delegate Assignment'}
                  </h3>
                  <p className="mt-0.5 text-[11px] font-medium leading-4 text-slate-700 sm:text-xs">
                    {editingAssignment
                      ? 'Modify requirements, due dates, marks rubric, or staff coordinator.'
                      : 'Design a deliverable and assign a staff member to oversee and grade it.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={formSubmitting}
                aria-label="Close assignment modal"
                onClick={() => setShowCreateModal(false)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/85 text-slate-700 shadow-sm backdrop-blur-xs transition hover:bg-white hover:text-slate-950 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            {/* Form */}
            <form onSubmit={handleSubmitAssignment} className="flex min-h-0 flex-1 flex-col text-sm">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
                {formError && (
                  <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Assignment Title */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    Assignment Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Enterprise Microservices Architecture & Docker Deployment"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                    className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                  />
                </div>

                {/* Course & Assigned Staff Pair */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      Parent Course Program <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <select
                        value={formData.course_id}
                        onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
                        required
                        className="h-11 w-full appearance-none rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-3.5 pr-9 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15 cursor-pointer"
                      >
                        <option value="">Select a course...</option>
                        {courses.map(c => (
                          <option key={c.id} value={String(c.id)}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#08683a]/70" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      Assigned Staff / Evaluator <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <select
                        value={formData.instructor_id}
                        onChange={(e) => setFormData({ ...formData, instructor_id: e.target.value })}
                        required
                        className="h-11 w-full appearance-none rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-3.5 pr-9 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15 cursor-pointer"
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
                      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#08683a]/70" />
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    Deliverable Instructions &amp; Evaluation Rubric
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Detail the technical specifications, required branches, diagrams, and submission format..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 py-2.5 text-sm font-medium leading-relaxed text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                  />
                </div>

                {/* Test Case Link */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    Test Case Link <span className="font-normal normal-case text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="url"
                    placeholder="https://github.com/organization/test-cases"
                    value={formData.attachment_url}
                    onChange={(e) => setFormData({ ...formData, attachment_url: e.target.value })}
                    className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 font-mono text-xs font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                  />
                </div>

                {/* Due Date & Marks Rubric */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Due Deadline</label>
                    <input
                      type="datetime-local"
                      value={formData.due_date}
                      onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                      className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Total Marks (Max)</label>
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={formData.total_marks}
                      onChange={(e) => setFormData({ ...formData, total_marks: Number(e.target.value) })}
                      className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-extrabold text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">Passing Threshold</label>
                    <input
                      type="number"
                      min={1}
                      max={formData.total_marks}
                      value={formData.passing_marks}
                      onChange={(e) => setFormData({ ...formData, passing_marks: Number(e.target.value) })}
                      className="h-11 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] px-3.5 text-sm font-extrabold text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                    />
                  </div>
                </div>

                {/* Publication Status */}
                <div className="space-y-2 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-[#f2fbf6] via-[#f7fdf9] to-[#e4f5ec] p-3.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-[#075832]">
                    Publication Status
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label
                      className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
                        formData.status === 'published'
                          ? 'border-[#0a6d3e] bg-white text-[#075832] shadow-2xs ring-2 ring-[#0a6d3e]/15'
                          : 'border-emerald-100 bg-white/70 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="status"
                        value="published"
                        checked={formData.status === 'published'}
                        onChange={() => setFormData({ ...formData, status: 'published' })}
                        className="accent-[#0a6d3e]"
                      />
                      <span>Published (Visible to students)</span>
                    </label>
                    <label
                      className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
                        formData.status === 'draft'
                          ? 'border-[#0a6d3e] bg-white text-[#075832] shadow-2xs ring-2 ring-[#0a6d3e]/15'
                          : 'border-emerald-100 bg-white/70 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="status"
                        value="draft"
                        checked={formData.status === 'draft'}
                        onChange={() => setFormData({ ...formData, status: 'draft' })}
                        className="accent-[#0a6d3e]"
                      />
                      <span>Draft (Admin &amp; Staff only)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Sticky Footer */}
              <footer className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-emerald-100 bg-gradient-to-r from-[#f8fcfa] via-white to-[#f4faf6] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div>
                  {editingAssignment && (
                    <button
                      type="button"
                      disabled={formSubmitting}
                      onClick={() => {
                        const target = editingAssignment;
                        setShowCreateModal(false);
                        setDeleteError(null);
                        setDeletingAssignment(target);
                      }}
                      className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 cursor-pointer sm:w-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    disabled={formSubmitting}
                    className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 cursor-pointer sm:w-auto"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={formSubmitting}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-6 text-xs font-bold text-white shadow-[0_6px_16px_-4px_rgba(4,79,43,0.45)] transition hover:from-[#0e8a4e] hover:to-[#066035] disabled:opacity-50 cursor-pointer sm:w-auto"
                  >
                    {formSubmitting ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        <span>Saving…</span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>{editingAssignment ? 'Save & Update Delegation' : 'Create & Assign to Staff'}</span>
                      </>
                    )}
                  </button>
                </div>
              </footer>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: Inspect Submissions & Evaluation Gradebook                       */}
      {/* ========================================================================= */}
      {inspectAssignment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-sm sm:p-5 lms-fade-in"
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
            className="flex max-h-[min(92dvh,880px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-2xl outline-none sm:rounded-3xl lms-scale-in"
          >
            {/* Emerald gradient sticky header */}
            <header
              className="flex shrink-0 items-start justify-between gap-4 border-b border-emerald-200/70 px-5 py-4 sm:px-6 sm:py-5"
              style={{
                background: 'linear-gradient(115deg, #e3f7eb 0%, #f1fbf5 48%, #b9e8cc 78%, #1c9159 100%)',
              }}
            >
              <div className="flex min-w-0 items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-white/80 bg-gradient-to-br from-[#0c7a45] to-[#044f2b] text-white shadow-md">
                  <Award className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex rounded-full border border-emerald-300/70 bg-white/85 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#08683a] shadow-2xs">
                      {inspectAssignment.course_title || 'General Course'}
                    </span>
                    <span className="text-[11px] font-medium text-slate-700">
                      Staff: <strong className="font-bold text-slate-900">{inspectAssignment.instructor_name || 'Unassigned'}</strong>
                    </span>
                  </div>
                  <h3 className="truncate text-lg font-extrabold tracking-tight text-slate-950 sm:text-xl">
                    {inspectAssignment.title}
                  </h3>
                  <p className="text-xs font-medium text-slate-700">
                    Max Marks: <strong className="text-slate-900">{inspectAssignment.total_points ?? inspectAssignment.total_marks ?? 100}</strong> &bull; Passing: <strong className="text-slate-900">{inspectAssignment.passing_marks ?? 40}</strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={savingGrade}
                aria-label="Close submissions modal"
                onClick={() => setInspectAssignment(null)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/85 text-slate-700 shadow-sm backdrop-blur-xs transition hover:bg-white hover:text-slate-950 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-[#f7fbf9] p-4 sm:p-6">
              {/* Success message banner if updated */}
              {gradeSuccessMsg && (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 shadow-2xs">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{gradeSuccessMsg}</span>
                </div>
              )}

              {/* Submissions Search & Stats Bar */}
              <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-emerald-100/90 bg-white p-3.5 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.12)] sm:flex-row sm:items-center">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-bold text-slate-700">
                    Total <strong className="text-slate-950">{submissions.length}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-bold text-emerald-800">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Evaluated <strong>{submissions.filter(s => s.status === 'graded' || (s.status !== 'resubmit' && s.marks_obtained !== null)).length}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-bold text-amber-800">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    Pending <strong>{submissions.filter(s => s.status === 'resubmit' || (s.status !== 'graded' && s.marks_obtained === null)).length}</strong>
                  </span>
                </div>

                <div className="relative w-full sm:w-64">
                  <input
                    type="search"
                    placeholder="Filter by student name or email..."
                    value={submissionSearch}
                    onChange={(e) => setSubmissionSearch(e.target.value)}
                    className="h-10 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-9 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
                  />
                  <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#0c7a45]/70" />
                </div>
              </div>

              {/* Submissions List Content */}
              <div className="space-y-4">
                {loadingSubmissions ? (
                  <div className="space-y-2 rounded-2xl border border-emerald-100 bg-white py-12 text-center text-slate-500">
                    <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#0a6d3e]" />
                    <p className="text-xs font-semibold">Loading student submissions &amp; deliverables...</p>
                  </div>
                ) : submissions.length === 0 ? (
                  <div className="space-y-2 rounded-2xl border border-dashed border-emerald-200 bg-white py-12 text-center">
                    <FileText className="mx-auto h-8 w-8 text-emerald-200" />
                    <h4 className="text-sm font-bold text-slate-700">No Student Submissions Yet</h4>
                    <p className="mx-auto max-w-sm text-xs text-slate-500">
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
                          className="space-y-3.5 rounded-2xl border border-emerald-100/90 bg-white p-4 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.12)] transition hover:border-emerald-200 sm:p-5"
                        >
                          {/* Student Row */}
                          <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
                            <div className="flex min-w-0 items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#d9f5e6] to-[#b2e8cb] text-xs font-extrabold text-[#065730] ring-2 ring-white shadow-2xs">
                                {studentInitials}
                              </div>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-slate-900">{sub.student_name || 'Enrolled Student'}</p>
                                <p className="truncate text-[11px] text-slate-500">{sub.student_email}</p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                                <Clock className="h-3.5 w-3.5 text-slate-400" />
                                {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                              </span>

                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${
                                  isResubmit
                                    ? 'border-rose-200 bg-rose-50 text-rose-700'
                                    : isGraded
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-amber-200 bg-amber-50 text-amber-700'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    isResubmit ? 'bg-rose-500' : isGraded ? 'bg-emerald-500' : 'bg-amber-500'
                                  }`}
                                />
                                <span>
                                  {isResubmit ? 'Resubmit' : isGraded ? 'Graded' : 'Awaiting Review'}
                                </span>
                              </span>
                            </div>
                          </div>

                          {/* Deliverables */}
                          <div className="space-y-2.5 rounded-xl border border-emerald-100/80 bg-[#f7fbf9] p-3.5 text-xs">
                            {sub.submitted_file ? (
                              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                <span className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                                  <Paperclip className="h-3.5 w-3.5 text-[#0c7a45]" />
                                  <span>Student Deliverable:</span>
                                </span>

                                {isDirectDocument(sub.submitted_file) ? (
                                  <div className="inline-flex items-center overflow-hidden rounded-full border border-emerald-200 shadow-2xs">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewFile({
                                          url: sub.submitted_file || '',
                                          name: sub.submitted_file?.split('/').pop(),
                                          title: `${inspectAssignment.title} - ${sub.student_name || 'Student Deliverable'}`
                                        })
                                      }
                                      className={`inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition-colors ${
                                        getFileMetadata(sub.submitted_file).badgeClass
                                      }`}
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      <span>Preview {getFileMetadata(sub.submitted_file).label}</span>
                                    </button>
                                    <a
                                      href={sub.submitted_file}
                                      target="_blank"
                                      rel="noreferrer"
                                      download
                                      title="Download file directly"
                                      className="border-l border-emerald-200 bg-white px-2.5 py-1.5 text-slate-600 transition-colors hover:text-[#08683a]"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </a>
                                  </div>
                                ) : (
                                  <a
                                    href={sub.submitted_file}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 font-mono text-[11px] font-bold text-[#08683a] shadow-2xs transition hover:bg-emerald-50"
                                  >
                                    <span>View Repository / Live URL</span>
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                            ) : (
                              <p className="italic text-slate-400">No external file or URL submitted.</p>
                            )}

                            {sub.files && sub.files.length > 0 && (
                              <div className="space-y-1.5 border-t border-emerald-100/80 pt-2">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#08683a]">
                                  Attached Documents ({sub.files.length}):
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  {sub.files.map(f => {
                                    const meta = getFileMetadata(f.file_name || f.file_url);
                                    return (
                                      <div key={f.id} className="inline-flex items-center overflow-hidden rounded-full border border-emerald-200 shadow-2xs">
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
                                          className={`inline-flex cursor-pointer items-center gap-1.5 px-3 py-1 text-[11px] font-bold ${meta.badgeClass}`}
                                        >
                                          <Eye className="h-3 w-3" />
                                          <span className="max-w-[140px] truncate">{f.file_name}</span>
                                        </button>
                                        <a
                                          href={f.file_url}
                                          target="_blank"
                                          rel="noreferrer"
                                          download
                                          title="Download directly"
                                          className="border-l border-emerald-200 bg-white px-2 py-1 text-slate-600 hover:text-[#08683a]"
                                        >
                                          <Download className="h-3 w-3" />
                                        </a>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {sub.submission_text && (
                              <div className="space-y-1.5 border-t border-emerald-100/80 pt-2">
                                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#08683a]">Student Notes:</span>
                                <p className="rounded-xl border border-emerald-100 bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-700">
                                  {sub.submission_text}
                                </p>
                              </div>
                            )}
                          </div>

                          {/* Grade & Feedback Section */}
                          {isEditingThis ? (
                            <div className="space-y-3 rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-[#f2fbf6] via-[#f7fdf9] to-[#e4f5ec] p-4 text-xs">
                              <h5 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#075832]">
                                <span aria-hidden="true" className="inline-block h-3 w-1 rounded-full bg-[#0a6d3e]" />
                                <span>Direct Evaluation &amp; Grade Override</span>
                              </h5>
                              <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end">
                                <div className="space-y-1.5">
                                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                                    Marks (Out of {maxMarks})
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={maxMarks}
                                    value={gradeInput}
                                    onChange={(e) => setGradeInput(e.target.value)}
                                    className="h-11 w-full rounded-xl border border-emerald-200 bg-white px-3.5 text-sm font-extrabold text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:ring-2 focus:ring-[#0a6d3e]/15 sm:w-32"
                                  />
                                </div>
                                <div className="flex-1 space-y-1.5">
                                  <label className="block text-[11px] font-bold uppercase tracking-wide text-slate-600">
                                    Feedback / Evaluation Comment
                                  </label>
                                  <input
                                    type="text"
                                    placeholder="Provide constructive feedback..."
                                    value={feedbackInput}
                                    onChange={(e) => setFeedbackInput(e.target.value)}
                                    className="h-11 w-full rounded-xl border border-emerald-200 bg-white px-3.5 text-sm font-medium text-slate-900 outline-none transition focus:border-[#0a6d3e] focus:ring-2 focus:ring-[#0a6d3e]/15"
                                  />
                                </div>
                              </div>
                              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
                                <button
                                  type="button"
                                  onClick={() => setGradingSubmissionId(null)}
                                  className="inline-flex min-h-9 items-center justify-center rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveQuickGrade(sub.id)}
                                  disabled={savingGrade || !gradeInput}
                                  className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-5 text-xs font-bold text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.45)] transition hover:from-[#0e8a4e] hover:to-[#066035] disabled:opacity-50 cursor-pointer"
                                >
                                  <Send className="h-3.5 w-3.5" />
                                  <span>{savingGrade ? 'Saving…' : 'Record Grade'}</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col justify-between gap-3 border-t border-emerald-100/80 pt-3 sm:flex-row sm:items-center">
                              <div>
                                {isGraded ? (
                                  <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-sm font-extrabold text-slate-950">
                                        {sub.marks_obtained} / {maxMarks} Marks
                                      </span>
                                      <span
                                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                                          isPassed
                                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                            : 'border-rose-200 bg-rose-50 text-rose-700'
                                        }`}
                                      >
                                        {isPassed ? 'Passed' : 'Needs Improvement'}
                                      </span>
                                      {sub.graded_by_name && (
                                        <span className="text-[10px] font-medium text-slate-500">
                                          by {sub.graded_by_name}
                                        </span>
                                      )}
                                    </div>
                                    {sub.feedback && (
                                      <p className="text-xs italic text-slate-600">
                                        &ldquo;{sub.feedback}&rdquo;
                                      </p>
                                    )}
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                                    <AlertCircle className="h-3.5 w-3.5" />
                                    Awaiting evaluator review from staff coordinator.
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => startQuickGrade(sub)}
                                className={`inline-flex min-h-9 shrink-0 items-center justify-center rounded-full px-4 text-xs font-bold transition cursor-pointer sm:self-auto ${
                                  isGraded
                                    ? 'border border-emerald-200 bg-emerald-50 text-[#075832] hover:bg-emerald-100'
                                    : 'bg-gradient-to-r from-[#0c7a45] to-[#055830] text-white shadow-xs hover:from-[#0e8a4e] hover:to-[#066638]'
                                }`}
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
            </div>

            {/* Sticky Footer */}
            <footer className="flex shrink-0 items-center justify-end border-t border-emerald-100 bg-gradient-to-r from-[#f8fcfa] via-white to-[#f4faf6] px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() => setInspectAssignment(null)}
                className="inline-flex min-h-10 items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 cursor-pointer"
              >
                Close Gradebook
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: Delete Assignment Confirmation Modal                             */}
      {/* ========================================================================= */}
      {deletingAssignment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4 lms-fade-in"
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
            className="w-full max-w-md overflow-hidden rounded-2xl border border-rose-100 bg-white shadow-2xl outline-none sm:rounded-3xl lms-scale-in"
          >
            <header className="flex items-start justify-between gap-3 bg-gradient-to-r from-rose-700 to-rose-600 px-5 py-4 text-white sm:px-6 sm:py-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15">
                  <Trash2 className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold tracking-tight">Delete Assignment</h3>
                  <p className="mt-0.5 text-[11px] font-medium text-rose-100">Permanent database removal</p>
                </div>
              </div>
              <button
                type="button"
                disabled={deleteSubmitting}
                onClick={() => setDeletingAssignment(null)}
                aria-label="Close delete confirmation"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 disabled:opacity-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="space-y-4 p-5 sm:p-6">
              {deleteError && (
                <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{deleteError}</span>
                </div>
              )}

              <div className="rounded-2xl border border-rose-100 bg-rose-50/40 p-3.5 text-xs">
                <p className="truncate font-bold text-slate-900">{deletingAssignment.title}</p>
                <p className="mt-0.5 truncate text-slate-600">{deletingAssignment.course_title || 'General Course'}</p>
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                Are you sure you want to permanently delete this assignment? All associated student deliverables and grade records will also be removed. This action cannot be undone.
              </p>

              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  onClick={() => setDeletingAssignment(null)}
                  disabled={deleteSubmitting}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer disabled:opacity-50 sm:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAssignment}
                  disabled={deleteSubmitting}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-rose-600 to-rose-700 px-5 text-xs font-bold text-white shadow-md shadow-rose-200 transition hover:from-rose-700 hover:to-rose-800 disabled:opacity-50 cursor-pointer sm:w-auto"
                >
                  {deleteSubmitting ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      <span>Deleting…</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Confirm Delete</span>
                    </>
                  )}
                </button>
              </div>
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
