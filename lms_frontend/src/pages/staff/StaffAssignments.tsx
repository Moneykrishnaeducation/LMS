import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckSquare,
  Award,
  CheckCircle2,
  Clock,
  Send,
  FileText,
  User,
  AlertCircle,
  ExternalLink,
  Plus,
  RefreshCw,
  Search,
  BookOpen,
  Calendar,
  X,
  Upload,
  ChevronRight,
  Filter,
  Download,
  Paperclip,
  FileSpreadsheet,
  File,
  Eye,
  Lock
} from 'lucide-react';
import { api } from '../../services/api';
import { Assignment, AssignmentSubmission, Course } from '../../types';
import { DocumentPreviewModal } from '../../components/common/DocumentPreviewModal';
import { useAuth } from '../../context/AuthContext';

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
      badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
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

export const StaffAssignments: React.FC = () => {
  const { user, role } = useAuth();
  const isAdmin = role === 'admin' || Boolean(user?.is_superuser);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [submissions, setSubmissions] = useState<AssignmentSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);
  const [gradeErrors, setGradeErrors] = useState<{ [subId: number]: string }>({});
  const [search, setSearch] = useState('');
  const [filterCourse, setFilterCourse] = useState('all');

  // Document Preview Modal State
  const [previewFile, setPreviewFile] = useState<{
    url: string;
    name?: string;
    size?: number | string;
    title?: string;
  } | null>(null);

  // Submissions Grading State (keyed by submission id)
  const [activeSubmissionId, setActiveSubmissionId] = useState<number | null>(null);
  const [gradeInput, setGradeInput] = useState<{ [subId: number]: string }>({});
  const [feedbackInput, setFeedbackInput] = useState<{ [subId: number]: string }>({});
  const [statusInput, setStatusInput] = useState<{ [subId: number]: string }>({});
  const [savingSubId, setSavingSubId] = useState<number | null>(null);
  const [savedSuccessSubId, setSavedSuccessSubId] = useState<number | null>(null);

  // Create Assignment Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createCourseId, setCreateCourseId] = useState('');
  const [createTitle, setCreateTitle] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [createAttachmentUrl, setCreateAttachmentUrl] = useState('');
  const [createDueDate, setCreateDueDate] = useState('');
  const [createTotalMarks, setCreateTotalMarks] = useState(100);
  const [createPassingMarks, setCreatePassingMarks] = useState(40);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Load staff assignments & courses
  const loadData = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const [assignmentsData, coursesData] = await Promise.all([
        api.getStaffAssignments(),
        api.getCourses()
      ]);
      setAssignments(assignmentsData);
      setCourses(coursesData);
      if (assignmentsData.length > 0) {
        // Select first assignment by default if none selected or if previous no longer exists
        const current = selectedAssignment
          ? assignmentsData.find(a => a.id === selectedAssignment.id) || assignmentsData[0]
          : assignmentsData[0];
        setSelectedAssignment(current);
        loadSubmissions(current.id);
      } else {
        setSelectedAssignment(null);
        setSubmissions([]);
      }
    } catch (err) {
      console.error('Failed to load staff assignments:', err);
      setLoadError('Could not load assignments and courses. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Fetch submissions for a specific assignment
  const loadSubmissions = async (assignmentId: number) => {
    try {
      setLoadingSubmissions(true);
      setSubmissionsError(null);
      const data = await api.getAssignmentSubmissions(assignmentId, { throwOnError: true });
      setSubmissions(data);

      // Initialize inputs for each submission
      const newGrades: { [id: number]: string } = {};
      const newFeedback: { [id: number]: string } = {};
      const newStatus: { [id: number]: string } = {};
      data.forEach(s => {
        newGrades[s.id] = s.marks_obtained !== null && s.marks_obtained !== undefined ? String(s.marks_obtained) : '';
        newFeedback[s.id] = s.feedback || '';
        newStatus[s.id] = s.status === 'resubmit' ? 'resubmit' : 'graded';
      });
      setGradeInput(newGrades);
      setFeedbackInput(newFeedback);
      setStatusInput(newStatus);
    } catch (err) {
      console.error('Failed to load submissions for assignment:', err);
      setSubmissions([]);
      setSubmissionsError('Could not load student submissions for this assignment. Please try again.');
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const handleSelectAssignment = (assignment: Assignment) => {
    setSelectedAssignment(assignment);
    setActiveSubmissionId(null);
    loadSubmissions(assignment.id);
  };

  // Save / Record Grade for a specific submission
  const handleSaveGrade = async (subId: number) => {
    if (!selectedAssignment) return;
    setSavingSubId(subId);
    setGradeErrors(prev => ({ ...prev, [subId]: '' }));
    try {
      const rawGrade = gradeInput[subId];
      const hasGrade = rawGrade !== undefined && rawGrade !== '';
      const marks = hasGrade ? Number(rawGrade) : null;
      const feedback = feedbackInput[subId] || '';
      const status = statusInput[subId] || 'graded';

      const payload: { marks_obtained?: number | null; feedback: string; status?: string } = {
        feedback,
        status,
      };
      if (hasGrade || status !== 'resubmit') {
        payload.marks_obtained = marks ?? 0;
      } else {
        payload.marks_obtained = null;
      }

      const res = await api.gradeAssignmentSubmission(subId, payload);

      if (res) {
        setSubmissions(prev =>
          prev.map(s =>
            s.id === subId
              ? {
                  ...s,
                  marks_obtained: payload.marks_obtained ?? null,
                  feedback: feedback,
                  status: status as any
                }
              : s
          )
        );
        setSavedSuccessSubId(subId);
        setTimeout(() => setSavedSuccessSubId(null), 3500);
        // Refresh root list to update counters
        const freshAssignments = await api.getStaffAssignments();
        setAssignments(freshAssignments);
      } else {
        setGradeErrors(prev => ({ ...prev, [subId]: 'Could not save the grade. Please try again.' }));
      }
    } catch (err) {
      console.error('Failed to save grade:', err);
      setGradeErrors(prev => ({ ...prev, [subId]: 'Could not save the grade. Please try again.' }));
    } finally {
      setSavingSubId(null);
    }
  };

  // Open Create Modal
  const openCreateModal = () => {
    setCreateCourseId(courses.length > 0 ? String(courses[0].id) : '');
    setCreateTitle('');
    setCreateDescription('');
    setCreateAttachmentUrl('');
    setCreateDueDate('');
    setCreateTotalMarks(100);
    setCreatePassingMarks(40);
    setCreateError(null);
    setShowCreateModal(true);
  };

  // Submit Create Assignment
  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!createTitle.trim()) {
      setCreateError('Please enter an assignment title.');
      return;
    }
    if (!createCourseId) {
      setCreateError('Please select a course.');
      return;
    }

    setCreating(true);
    try {
      const payload: any = {
        title: createTitle.trim(),
        course: Number(createCourseId),
        course_id: Number(createCourseId),
        description: createDescription.trim(),
        attachment_url: createAttachmentUrl.trim() || null,
        total_marks: Number(createTotalMarks) || 100,
        passing_marks: Number(createPassingMarks) || 40,
        due_date: createDueDate ? new Date(createDueDate).toISOString() : null,
        status: 'published'
      };

      const created = await api.createAssignment(payload);
      if (created) {
        await loadData();
        setShowCreateModal(false);
      } else {
        setCreateError('Failed to publish assignment. Please check all fields.');
      }
    } catch (err: any) {
      console.error(err);
      setCreateError(err?.response?.data?.detail || 'An error occurred while creating assignment.');
    } finally {
      setCreating(false);
    }
  };

  // Filtered assignments
  const filteredAssignments = useMemo(() => {
    return assignments.filter(a => {
      const q = search.toLowerCase();
      const matchesSearch =
        !search ||
        (a.title || '').toLowerCase().includes(q) ||
        (a.course_title || '').toLowerCase().includes(q) ||
        (a.description || '').toLowerCase().includes(q);

      const matchesCourse = filterCourse === 'all' || String(a.course_id) === filterCourse;
      return matchesSearch && matchesCourse;
    });
  }, [assignments, search, filterCourse]);

  // KPIs
  const totalSubmissionsInAll = assignments.reduce((acc, a) => acc + (a.submissions_count || 0), 0);
  const totalPendingInAll = assignments.reduce((acc, a) => acc + (a.pending_count || 0), 0);
  const totalGradedInAll = assignments.reduce((acc, a) => acc + (a.graded_count || 0), 0);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-semibold mb-2 border border-teal-100">
            <CheckSquare className="w-3.5 h-3.5" />
            <span>Staff Evaluation Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Assignment & Capstone Gradebook
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
            {isAdmin
              ? 'Review submitted student code repositories, award marks according to evaluation rubrics, provide constructive feedback, and upload new assignments.'
              : 'Review submitted student deliverables, award marks according to evaluation rubrics, and provide constructive feedback. Only Administrators can create or edit assignments.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            title="Refresh gradebook"
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors shadow-2xs cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          {isAdmin ? (
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-200 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Upload New Assignment</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              <span>Grading Only • Admin Manages Tasks</span>
            </div>
          )}
        </div>
      </div>

      {loadError && (
        <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Assigned Tasks</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{assignments.length}</p>
          <span className="text-[11px] text-teal-700 font-semibold mt-1 block">Active course deliverables</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Total Turn-ins</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{totalSubmissionsInAll}</p>
          <span className="text-[11px] text-slate-400 mt-1 block">Received deliverables</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Needs Your Grading</span>
          <p className="text-2xl font-black text-amber-600 mt-1">{totalPendingInAll}</p>
          <span className="text-[11px] text-amber-700 font-semibold mt-1 block">Pending evaluation</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500 font-medium">Completed Reviews</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{totalGradedInAll}</p>
          <span className="text-[11px] text-emerald-700 font-semibold mt-1 block">Graded & verified</span>
        </div>
      </div>

      {/* Main Content Layout */}
      {loading ? (
        <div className="p-16 text-center text-slate-500 space-y-2">
          <RefreshCw className="w-8 h-8 animate-spin text-teal-700 mx-auto" />
          <p className="text-xs font-semibold">Loading assignments & submissions gradebook...</p>
        </div>
      ) : assignments.length === 0 ? (
        <div className="p-16 text-center bg-white rounded-3xl border border-slate-200 space-y-3">
          <AlertCircle className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-700 text-base">No Assignments Assigned Yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {isAdmin
              ? "Admins have not delegated assignments to your account yet, or you haven't uploaded an assignment for your courses."
              : 'Administrators have not delegated any assignments yet. Check back once an assignment is published.'}
          </p>
          {isAdmin && (
            <button
              onClick={openCreateModal}
              className="px-4 py-2 bg-teal-700 text-white rounded-xl text-xs font-bold hover:bg-teal-800 transition-colors inline-flex items-center gap-2 cursor-pointer mt-2"
            >
              <Plus className="w-4 h-4" />
              <span>Upload Your First Assignment</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Assignments List (4 cols) */}
          <div className="lg:col-span-5 space-y-3">
            {/* Search & Filter inside sidebar */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Filter assignments..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
              </div>

              {courses.length > 1 && (
                <select
                  value={filterCourse}
                  onChange={(e) => setFilterCourse(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium outline-none focus:border-teal-600"
                >
                  <option value="all">All Courses ({assignments.length})</option>
                  {courses.map(c => (
                    <option key={c.id} value={String(c.id)}>
                      {c.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Assignments List */}
            <div className="space-y-2.5 max-h-[700px] overflow-y-auto pr-1">
              {filteredAssignments.map((a) => {
                const isSelected = selectedAssignment?.id === a.id;
                const pendingCount = a.pending_count || 0;
                const totalCount = a.submissions_count || 0;

                return (
                  <div
                    key={a.id}
                    onClick={() => handleSelectAssignment(a)}
                    className={`p-4 rounded-2xl bg-white border cursor-pointer transition-all space-y-2 ${
                      isSelected
                        ? 'border-teal-600 shadow-md ring-2 ring-teal-100 bg-teal-50/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 border border-teal-100 uppercase truncate max-w-[170px]">
                        {a.course_title || 'Course'}
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-700">
                        {a.total_points ?? a.total_marks ?? 100} Pts
                      </span>
                    </div>

                    <div>
                      <h4 className="font-bold text-slate-900 text-sm leading-snug line-clamp-1">
                        {a.title}
                      </h4>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                        {a.description || 'No detailed instructions.'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px]">
                      <span className="text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" />
                        {a.due_date ? new Date(a.due_date).toLocaleDateString([], { month: 'short', day: 'numeric' }) : 'Flexible'}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-600">{totalCount} turned in</span>
                        {pendingCount > 0 && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                            {pendingCount} review
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Selected Assignment Details & Student Submissions (7 cols) */}
          <div className="lg:col-span-7 space-y-5">
            {selectedAssignment ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-2xs space-y-6">
                {/* Assignment Title & Specs */}
                <div className="border-b border-slate-100 pb-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-100">
                      {selectedAssignment.course_title}
                    </span>
                    <span className="text-xs text-slate-500 font-medium flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      Due:{' '}
                      {selectedAssignment.due_date
                        ? new Date(selectedAssignment.due_date).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric' })
                        : 'Flexible'}
                    </span>
                  </div>

                  <h3 className="text-xl font-black text-slate-900 tracking-tight">
                    {selectedAssignment.title}
                  </h3>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {selectedAssignment.description || 'No detailed instructions provided.'}
                  </p>

                  {/* Rubric details bar */}
                  <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-500 font-medium">
                    <span>
                      Max Score: <strong className="text-slate-800">{selectedAssignment.total_points ?? selectedAssignment.total_marks ?? 100} Pts</strong>
                    </span>
                    <span>
                      Passing Threshold: <strong className="text-slate-800">{selectedAssignment.passing_marks ?? 40} Pts</strong>
                    </span>
                    {selectedAssignment.attachment_url && (
                      <a
                        href={selectedAssignment.attachment_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-teal-700 hover:text-teal-900 font-bold underline inline-flex items-center gap-1"
                      >
                        <span>Starter Specifications</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Submissions Section */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">
                        Student Deliverables ({submissions.length})
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Review repositories, verify rubric requirements, and submit grades.
                      </p>
                    </div>

                    <button
                      onClick={() => loadSubmissions(selectedAssignment.id)}
                      disabled={loadingSubmissions}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 transition-colors"
                      title="Reload student submissions"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingSubmissions ? 'animate-spin text-teal-700' : ''}`} />
                    </button>
                  </div>

                  {submissionsError && (
                    <div role="alert" className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                        <span>{submissionsError}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => loadSubmissions(selectedAssignment.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Retry</span>
                      </button>
                    </div>
                  )}

                  {loadingSubmissions ? (
                    <div className="py-12 text-center text-slate-400 space-y-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-teal-600 mx-auto" />
                      <p className="text-xs">Fetching student deliverables...</p>
                    </div>
                  ) : submissions.length === 0 ? (
                    <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                      <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="font-bold text-slate-700 text-xs">No Submissions Received Yet</p>
                      <p className="text-[11px] text-slate-400">
                        When enrolled students turn in their code repositories or notes, they will appear here for grading.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {submissions.map((sub) => {
                        const isResubmit = sub.status === 'resubmit';
                        const isGraded = !isResubmit && (sub.status === 'graded' || (sub.marks_obtained !== null && sub.marks_obtained !== undefined));
                        const isSaving = savingSubId === sub.id;
                        const isSaved = savedSuccessSubId === sub.id;
                        const maxMarks = selectedAssignment.total_points ?? selectedAssignment.total_marks ?? 100;
                        const passingMarks = selectedAssignment.passing_marks ?? 40;
                        const isPassed = sub.marks_obtained !== null && sub.marks_obtained !== undefined && sub.marks_obtained >= passingMarks;

                        return (
                          <div
                            key={sub.id}
                            className="p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-4 hover:border-slate-300 transition-all"
                          >
                            {/* Student Header */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-800 font-bold text-xs flex items-center justify-center shrink-0">
                                  {(sub.student_name || 'ST')
                                    .split(' ')
                                    .map(n => n[0])
                                    .join('')
                                    .toUpperCase()
                                    .slice(0, 2)}
                                </div>
                                <div>
                                  <p className="font-bold text-slate-900 text-xs">{sub.student_name || 'Student'}</p>
                                  <p className="text-[10px] text-slate-400">{sub.student_email}</p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-slate-400">
                                  {sub.submitted_at ? new Date(sub.submitted_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                    isResubmit
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                      : isGraded
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                                  }`}
                                >
                                  {isResubmit ? 'Requires Resubmission' : isGraded ? 'Graded' : 'Pending Review'}
                                </span>
                              </div>
                            </div>

                            {/* Deliverable: Document Attachment(s) or Repository Link & Notes */}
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
                                            title: `${selectedAssignment.title} - ${sub.student_name || 'Student Deliverable'}`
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
                                      <span>Open Solution Link</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              ) : (
                                <p className="text-slate-400 italic">No external file or URL attached.</p>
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
                                                title: `${selectedAssignment.title} - ${f.file_name}`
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
                                  <span className="text-[10px] uppercase font-bold text-slate-400">Student Remarks:</span>
                                  <p className="text-slate-700 text-xs bg-white p-2.5 rounded-lg border border-slate-200 font-mono text-[11px] leading-relaxed">
                                    {sub.submission_text}
                                  </p>
                                </div>
                              )}
                            </div>

                            {/* Current Grade / Resubmission Badge if already evaluated */}
                            {(isGraded || isResubmit) && !isSaved && (
                              <div className={`flex flex-wrap items-center gap-3 p-2.5 rounded-xl border text-xs ${
                                isResubmit
                                  ? 'bg-rose-50/70 border-rose-200'
                                  : 'bg-slate-50 border-slate-100'
                              }`}>
                                {sub.marks_obtained !== null && sub.marks_obtained !== undefined ? (
                                  <span className="font-black text-slate-900">
                                    Recorded Score: {sub.marks_obtained} / {maxMarks} Pts
                                  </span>
                                ) : (
                                  <span className="font-black text-rose-800">
                                    Awaiting Student Re-upload
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    isResubmit
                                      ? 'bg-rose-100 text-rose-800'
                                      : isPassed
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {isResubmit ? 'Resubmission Requested' : isPassed ? 'Passing' : 'Needs Work'}
                                </span>
                                {sub.feedback && (
                                  <span className="text-slate-600 italic truncate max-w-xs">
                                    "{sub.feedback}"
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Grading Inputs */}
                            <div className="space-y-3 pt-2">
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="space-y-1">
                                  <label className="text-xs font-bold text-slate-800">
                                    Award Score (Max {maxMarks})
                                  </label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={maxMarks}
                                    placeholder="e.g. 85"
                                    value={gradeInput[sub.id] || ''}
                                    onChange={(e) =>
                                      setGradeInput({ ...gradeInput, [sub.id]: e.target.value })
                                    }
                                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none font-bold text-slate-900"
                                  />
                                </div>

                                <div className="space-y-1 sm:col-span-2">
                                  <label className="text-xs font-bold text-slate-800">
                                    Status
                                  </label>
                                  <select
                                    value={statusInput[sub.id] || 'graded'}
                                    onChange={(e) =>
                                      setStatusInput({ ...statusInput, [sub.id]: e.target.value })
                                    }
                                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none font-medium text-slate-700"
                                  >
                                    <option value="graded">Graded & Accepted</option>
                                    {isAdmin && <option value="resubmit">Requires Resubmission</option>}
                                  </select>
                                </div>
                              </div>

                              <div className="space-y-1">
                                <label className="text-xs font-bold text-slate-800">
                                  Evaluator Feedback & Code Review Comments
                                </label>
                                <textarea
                                  rows={2}
                                  placeholder="Leave constructive guidance on architecture, edge cases, tests, or styling..."
                                  value={feedbackInput[sub.id] || ''}
                                  onChange={(e) =>
                                    setFeedbackInput({ ...feedbackInput, [sub.id]: e.target.value })
                                  }
                                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none leading-relaxed"
                                />
                              </div>

                              {gradeErrors[sub.id] && (
                                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 flex items-center gap-1.5">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>{gradeErrors[sub.id]}</span>
                                </p>
                              )}

                              {/* Save Button & Confirmation */}
                              <div className="flex items-center justify-between pt-1">
                                <div>
                                  {isSaved && (
                                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1.5">
                                      <CheckCircle2 className="w-4 h-4" />
                                      Grade and feedback published successfully!
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleSaveGrade(sub.id)}
                                  disabled={isSaving || (statusInput[sub.id] !== 'resubmit' && (gradeInput[sub.id] === undefined || gradeInput[sub.id] === ''))}
                                  className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-teal-200 transition-all flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>
                                    {isSaving
                                      ? 'Recording...'
                                      : statusInput[sub.id] === 'resubmit'
                                      ? isResubmit
                                        ? 'Update Resubmission Request'
                                        : 'Request Resubmission'
                                      : isGraded
                                      ? 'Update Grade'
                                      : 'Publish Grade'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-slate-400">
                <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-600">Select an assignment to view and grade deliverables</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: Upload / Create Assignment for Course (Staff view)                 */}
      {/* ========================================================================= */}
      {isAdmin && showCreateModal && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-slate-200 my-8 lms-scale-in">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-700">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">Upload Course Assignment</h3>
                  <p className="text-xs text-slate-500">Publish a new deliverable task for your course cohort.</p>
                </div>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="space-y-4 text-xs">
              {createError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-bold text-slate-800">Parent Course Program</label>
                <select
                  value={createCourseId}
                  onChange={(e) => setCreateCourseId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none font-medium text-slate-900"
                >
                  <option value="">Select course...</option>
                  {courses.map(c => (
                    <option key={c.id} value={String(c.id)}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-800">Assignment Title</label>
                <input
                  type="text"
                  placeholder="e.g. Redux Toolkit State Machine Implementation"
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none font-medium text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-800">Instructions & Rubric</label>
                <textarea
                  rows={4}
                  placeholder="Detail what students must build, deliverable requirements, and rubric marks..."
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none leading-relaxed"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-slate-800">Starter Repo / Resource Link</label>
                <input
                  type="url"
                  placeholder="https://github.com/org/repo-starter"
                  value={createAttachmentUrl}
                  onChange={(e) => setCreateAttachmentUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none font-mono text-[11px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Due Deadline</label>
                  <input
                    type="datetime-local"
                    value={createDueDate}
                    onChange={(e) => setCreateDueDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Total Marks</label>
                  <input
                    type="number"
                    min={1}
                    value={createTotalMarks}
                    onChange={(e) => setCreateTotalMarks(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-800">Passing Threshold</label>
                  <input
                    type="number"
                    min={1}
                    value={createPassingMarks}
                    onChange={(e) => setCreatePassingMarks(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creating}
                  className="px-4 py-2.5 rounded-xl text-slate-600 font-bold hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold shadow-md shadow-teal-200 transition-all flex items-center gap-2"
                >
                  {creating ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Publishing...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5" />
                      <span>Publish Assignment</span>
                    </>
                  )}
                </button>
              </div>
            </form>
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
