import React, { useEffect, useState, useRef, useCallback } from 'react';
import { 
  CheckSquare, 
  Clock, 
  CheckCircle2, 
  Send, 
  FileText, 
  ExternalLink,
  Award,
  AlertCircle,
  Search,
  BookOpen,
  Code2,
  Calendar,
  User,
  Paperclip,
  Upload,
  Download,
  FileSpreadsheet,
  File,
  X,
  Eye
} from 'lucide-react';
import { api } from '../../services/api';
import { Assignment, AssignmentTabSummary, AssignmentSubmissionFile } from '../../types';
import { DocumentPreviewModal } from '../../components/common/DocumentPreviewModal';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

// Helper to determine document metadata from filename or URL
const getFileMetadata = (urlOrName: string) => {
  const clean = (urlOrName || '').toLowerCase();
  if (clean.endsWith('.pdf')) {
    return {
      type: 'pdf',
      label: 'PDF Document',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      iconClass: 'text-rose-600',
    };
  }
  if (clean.endsWith('.doc') || clean.endsWith('.docx')) {
    return {
      type: 'word',
      label: 'Word Document',
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
      iconClass: 'text-blue-600',
    };
  }
  if (clean.endsWith('.xls') || clean.endsWith('.xlsx') || clean.endsWith('.csv')) {
    return {
      type: 'excel',
      label: 'Excel Spreadsheet',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      iconClass: 'text-emerald-600',
    };
  }
  if (clean.endsWith('.ppt') || clean.endsWith('.pptx')) {
    return {
      type: 'ppt',
      label: 'PowerPoint Slide',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      iconClass: 'text-amber-600',
    };
  }
  if (clean.endsWith('.zip') || clean.endsWith('.rar')) {
    return {
      type: 'zip',
      label: 'Archive Package',
      badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
      iconClass: 'text-purple-600',
    };
  }
  return {
    type: 'other',
    label: 'Attached Document',
    badgeClass: 'bg-slate-50 text-slate-700 border-slate-200',
    iconClass: 'text-slate-600',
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

export const StudentAssignments: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'pending' | 'submitted' | 'graded'>('all');
  const [search, setSearch] = useState('');
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [tabCounts, setTabCounts] = useState<AssignmentTabSummary>({
    all: 0,
    pending: 0,
    submitted: 0,
    graded: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Modal State
  const [activeModal, setActiveModal] = useState<Assignment | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Document Preview Modal State
  const [previewFile, setPreviewFile] = useState<{
    url: string;
    name?: string;
    size?: number | string;
    title?: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);

  const submitModalRef = useFocusTrap<HTMLDivElement>(Boolean(activeModal && !previewFile));
  useEscapeKey(Boolean(activeModal && !previewFile), () => {
    if (!isSubmitting) setActiveModal(null);
  });

  // Active-tab-based API call: triggers whenever filter (active tab) or search changes
  const fetchAssignments = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    try {
      setLoading(true);
      setLoadError(null);
      const [data, summary] = await Promise.all([
        api.getStudentAssignments({
          tab: filter,
          search: search.trim() ? search.trim() : undefined,
        }, { throwOnError: true }),
        api.getAssignmentTabSummary(),
      ]);

      if (reqId === requestIdRef.current) {
        setAssignments(data);
        setTabCounts(summary);
      }
    } catch (err: any) {
      if (reqId === requestIdRef.current) {
        setLoadError(
          err?.response?.data?.detail ||
            err?.response?.data?.error ||
            'Failed to load assignments. Please try again.'
        );
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [filter, search]);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  const handleOpenModal = (assignment: Assignment) => {
    setActiveModal(assignment);
    setSelectedFile(null);
    // If previous submission was a web link (not direct document upload), preload in repoUrl
    const prevFile = assignment.submitted_file || '';
    if (prevFile && !isDirectDocument(prevFile)) {
      setRepoUrl(prevFile);
    } else {
      setRepoUrl('');
    }
    setNotes(assignment.submission_text || '');
    setSubmitError(null);
    setSubmittedSuccess(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
      setSubmitError(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setSelectedFile(e.dataTransfer.files[0]);
      setSubmitError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModal) return;

    const isResubmitting = activeModal.submission_status === 'resubmit';
    if (isResubmitting) {
      const trimmedRepo = repoUrl.trim();
      const hasUpdatedRepo = Boolean(trimmedRepo && trimmedRepo !== (activeModal.submitted_file || ''));
      if (!selectedFile && !hasUpdatedRepo) {
        setSubmitError('Please upload a new Word/PDF/Excel document or provide an updated repository link to resubmit.');
        return;
      }
    } else if (!selectedFile && !repoUrl.trim() && !activeModal.submitted_file) {
      setSubmitError('Please attach a Word/PDF/Excel document or provide a repository project link.');
      return;
    }

    try {
      setIsSubmitting(true);
      setSubmitError(null);

      const formData = new FormData();
      if (selectedFile) {
        formData.append('file', selectedFile);
      }
      if (repoUrl.trim()) {
        formData.append('repo_url', repoUrl.trim());
      }
      if (notes.trim()) {
        formData.append('notes', notes.trim());
      }

      const updated = await api.submitAssignment(activeModal.id, formData);

      if (updated) {
        setSubmittedSuccess(true);
        // Refresh active list and summary counts from backend
        const [freshList, freshSummary] = await Promise.all([
          api.getStudentAssignments({
            tab: filter,
            search: search.trim() ? search.trim() : undefined,
          }, { throwOnError: true }),
          api.getAssignmentTabSummary(),
        ]);
        setAssignments(freshList);
        setTabCounts(freshSummary);

        setTimeout(() => {
          setSubmittedSuccess(false);
          setActiveModal(null);
          setSelectedFile(null);
          setRepoUrl('');
          setNotes('');
        }, 1500);
      } else {
        setSubmitError('Failed to record submission. Please check your network and try again.');
      }
    } catch (err: any) {
      setSubmitError(err?.response?.data?.error || err?.response?.data?.detail || 'Submission failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6 min-w-0">
      {/* Header */}
      <div className="pb-4 sm:pb-6 border-b border-slate-200">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold mb-2">
          <CheckSquare className="w-3.5 h-3.5 shrink-0" />
          <span>Practical Capstones</span>
        </div>
        <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Assignments &amp; Project Submissions
        </h1>
        <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
          Attach Word, PDF, or Excel documents, submit code repositories, and track instructor reviews.
        </p>
      </div>

      {/* Active Tab Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs">
        {/* Tab Buttons */}
        <div className="flex items-center gap-2 w-full lg:w-auto overflow-x-auto pb-1 lg:pb-0">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'all'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>All Assignments</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                filter === 'all' ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {tabCounts.all}
            </span>
          </button>

          <button
            onClick={() => setFilter('pending')}
            className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'pending'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>To Do / Pending</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                filter === 'pending' ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {tabCounts.pending}
            </span>
          </button>

          <button
            onClick={() => setFilter('submitted')}
            className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'submitted'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>Under Review</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                filter === 'submitted' ? 'bg-teal-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {tabCounts.submitted}
            </span>
          </button>

          <button
            onClick={() => setFilter('graded')}
            className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              filter === 'graded'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>Graded &amp; Verified</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                filter === 'graded' ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {tabCounts.graded}
            </span>
          </button>
        </div>

        {/* Search input with live API query */}
        <div className="w-full lg:w-72 relative shrink-0">
          <input
            type="text"
            placeholder="Search assignments or courses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none transition-colors"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={fetchAssignments}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-colors shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Assignments List */}
      <div className="space-y-4">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 bg-slate-100 rounded-3xl animate-pulse" />
            ))}
          </div>
        ) : assignments.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-3">
            <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">
              {search
                ? `No assignments matching "${search}"`
                : filter === 'pending'
                ? 'All caught up! No pending assignments.'
                : filter === 'submitted'
                ? 'No assignments currently awaiting review.'
                : filter === 'graded'
                ? 'No graded assignments yet.'
                : 'No assignments found.'}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {search
                ? 'Try altering your search term or switch to another tab.'
                : filter === 'pending'
                ? 'You have submitted all required capstones for your enrolled programs!'
                : filter === 'submitted'
                ? 'Submit your pending projects or documents to have instructors review your deliverables.'
                : filter === 'graded'
                ? 'Once instructors evaluate your code or documents, your marks and feedback will appear here.'
                : 'Assignments will appear here as you progress through enrolled courses.'}
            </p>
          </div>
        ) : (
          assignments.map((assignment) => {
            const isResubmit = assignment.submission_status === 'resubmit';
            const isGraded = !isResubmit && (assignment.submission_status === 'graded' || assignment.grade !== undefined);
            const isSubmitted = assignment.submission_status === 'submitted';
            const submittedFile = assignment.submitted_file;
            const isFile = isDirectDocument(submittedFile);
            const fileMeta = submittedFile ? getFileMetadata(submittedFile) : null;
            const attachedFiles = assignment.submission_files || [];

            return (
              <div
                key={assignment.id}
                className={`bg-white rounded-2xl sm:rounded-3xl border p-4 sm:p-8 shadow-2xs space-y-4 sm:space-y-5 transition-all ${
                  isResubmit ? 'border-rose-300 ring-1 ring-rose-100 hover:border-rose-400' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <span className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                      {assignment.course_title}
                    </span>
                    <h3 className="text-base sm:text-xl font-bold text-slate-900 mt-1 leading-snug">
                      {assignment.title}
                    </h3>
                    <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                      {assignment.description}
                    </p>
                  </div>

                  {/* Status Badge */}
                  <div className="shrink-0 self-start">
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold border uppercase inline-flex items-center gap-1.5 whitespace-nowrap ${
                        isResubmit
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : isGraded
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : isSubmitted
                          ? 'bg-teal-50 text-teal-700 border-teal-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {isResubmit ? (
                        <>
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Resubmission Required</span>
                        </>
                      ) : isGraded ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Graded: {assignment.grade}/{assignment.total_points}</span>
                        </>
                      ) : isSubmitted ? (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>Under Review</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Action Required</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* Due Date, Evaluator, Points & Starter Spec Bar */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 text-xs text-slate-500 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>
                      Due: {assignment.due_date ? new Date(assignment.due_date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'Flexible'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-emerald-600" />
                    <span>Score: {assignment.total_points} Pts (Pass: {assignment.passing_marks ?? 40} Pts)</span>
                  </div>
                  {assignment.instructor_name && (
                    <div className="flex items-center gap-1.5">
                      <User className="w-4 h-4 text-slate-400" />
                      <span>Reviewer: <strong className="text-slate-700">{assignment.instructor_name}</strong></span>
                    </div>
                  )}
                  {assignment.attachment_url && (
                    <div className="flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-indigo-500" />
                      <a
                        href={assignment.attachment_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-600 hover:text-indigo-800 font-bold underline flex items-center gap-1"
                      >
                        <span>Starter Specifications</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  {/* Submitted Document or Repository Deliverable */}
                  {submittedFile && (
                    <div className="flex items-center gap-2">
                      {isFile ? (
                        <div className="inline-flex items-center rounded-lg border shadow-2xs overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewFile({
                                url: submittedFile,
                                name: submittedFile.split('/').pop(),
                                title: `${assignment.title} - Your Submitted Deliverable`
                              })
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                              fileMeta?.badgeClass || 'bg-slate-50 text-slate-700'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview {fileMeta?.label || 'Document'}</span>
                          </button>
                          <a
                            href={submittedFile}
                            target="_blank"
                            rel="noreferrer"
                            download
                            title="Download document directly"
                            className="px-2 py-1 bg-white border-l border-slate-200 text-slate-600 hover:text-emerald-700 transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <Code2 className="w-4 h-4 text-slate-600" />
                          <a
                            href={submittedFile}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-600 hover:text-emerald-800 font-medium underline flex items-center gap-1"
                          >
                            <span>Submitted Repository</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Multiple attached files if present */}
                  {attachedFiles.length > 0 && attachedFiles.map(af => {
                    const meta = getFileMetadata(af.file_name || af.file_url);
                    return (
                      <div key={af.id} className="inline-flex items-center rounded-lg border shadow-2xs overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewFile({
                              url: af.file_url,
                              name: af.file_name,
                              size: af.file_size,
                              title: `${assignment.title} - Attached Document`
                            })
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold cursor-pointer ${meta.badgeClass}`}
                        >
                          <Eye className="w-3 h-3" />
                          <span className="truncate max-w-[130px]">{af.file_name}</span>
                        </button>
                        <a
                          href={af.file_url}
                          target="_blank"
                          rel="noreferrer"
                          download
                          title="Download directly"
                          className="px-1.5 py-1 bg-white border-l border-slate-200 text-slate-600 hover:text-emerald-700"
                        >
                          <Download className="w-3 h-3" />
                        </a>
                      </div>
                    );
                  })}
                </div>

                {/* Feedback banner if resubmission requested or graded */}
                {isResubmit && (
                  <div className="p-4 rounded-2xl bg-rose-50/80 border border-rose-200 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold text-rose-900">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>Resubmission Requested by Instructor</span>
                      </div>
                      {assignment.grade !== undefined && (
                        <span className="px-2 py-0.5 rounded-md bg-white border border-rose-200 text-rose-700 font-bold text-[11px]">
                          Previous Score: {assignment.grade}/{assignment.total_points}
                        </span>
                      )}
                    </div>
                    <p className="text-rose-800 leading-relaxed font-medium">
                      {assignment.feedback
                        ? `"${assignment.feedback}"`
                        : 'Your instructor requested changes to this deliverable. Please review and re-upload an updated file.'}
                    </p>
                  </div>
                )}

                {isGraded && assignment.feedback && (
                  <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-1 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-900">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Instructor Evaluation & Feedback</span>
                    </div>
                    <p className="text-emerald-800 leading-relaxed font-medium">
                      "{assignment.feedback}"
                    </p>
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex items-center justify-end gap-3 pt-1 sm:pt-2">
                  <button
                    onClick={() => handleOpenModal(assignment)}
                    className={`w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl text-white text-xs font-bold shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                      isResubmit
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {isResubmit ? <Upload className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                    <span>
                      {isResubmit
                        ? 'Re-upload & Resubmit Assignment'
                        : isSubmitted || isGraded
                        ? 'Update Submission'
                        : 'Submit Assignment'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Submission Modal */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <div
            ref={submitModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Assignment submission dialog"
            className="bg-white rounded-2xl sm:rounded-3xl max-w-lg w-full p-5 sm:p-8 space-y-5 shadow-2xl border border-slate-200 my-auto max-h-[92vh] overflow-y-auto lms-scale-in outline-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase mb-1">
                  {activeModal.course_title}
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {activeModal.submission_status === 'resubmit'
                    ? 'Re-upload & Resubmit Assignment'
                    : 'Submit Deliverable & Documents'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeModal.title}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeModal.submission_status === 'resubmit' && !submittedSuccess && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-1">
                <p className="font-bold text-rose-900 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>Instructor Resubmission Feedback</span>
                </p>
                <p className="text-rose-800 leading-relaxed">
                  {activeModal.feedback || 'Please upload a corrected document or updated repository link.'}
                </p>
              </div>
            )}

            {submittedSuccess ? (
              <div className="p-6 text-center space-y-2 bg-emerald-50 rounded-2xl border border-emerald-200">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-sm font-bold text-emerald-900">Submission Recorded Successfully!</p>
                <p className="text-xs text-emerald-700">Your documents have been submitted to your instructor for review.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                {submitError && (
                  <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* File Attachment Dropzone (Word, PDF, Excel, etc.) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800 flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Attach Document (Word, PDF, Excel)</span>
                    </label>
                    <span className="text-[10px] text-slate-400 font-medium">
                      .pdf, .doc, .docx, .xls, .xlsx, .zip
                    </span>
                  </div>

                  {selectedFile ? (
                    /* Selected File Card */
                    <div className="p-3.5 bg-emerald-50/60 rounded-2xl border border-emerald-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-white border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0 shadow-2xs">
                          {selectedFile.name.endsWith('.pdf') ? (
                            <FileText className="w-4 h-4 text-rose-600" />
                          ) : selectedFile.name.endsWith('.xls') || selectedFile.name.endsWith('.xlsx') ? (
                            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <File className="w-4 h-4 text-blue-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-xs truncate">
                            {selectedFile.name}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to upload
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedFile(null)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white transition-colors cursor-pointer"
                        title="Remove file"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    /* Upload Drag & Drop Trigger */
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragOver(true);
                      }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`p-5 rounded-2xl border-2 border-dashed text-center cursor-pointer transition-all space-y-2 ${
                        isDragOver
                          ? 'border-emerald-500 bg-emerald-50/50'
                          : 'border-slate-200 hover:border-emerald-400 bg-slate-50/50 hover:bg-white'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        onChange={handleFileChange}
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.zip"
                        className="hidden"
                      />

                      <div className="w-10 h-10 rounded-2xl bg-emerald-100/70 text-emerald-700 flex items-center justify-center mx-auto shadow-2xs">
                        <Upload className="w-5 h-5" />
                      </div>

                      <div>
                        <p className="font-bold text-slate-800 text-xs">
                          Click to browse or drag & drop documents here
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Upload Microsoft Word (.doc, .docx), PDF (.pdf), Excel (.xls, .xlsx) files
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Previous submission reminder if document already uploaded */}
                  {activeModal.submitted_file && isDirectDocument(activeModal.submitted_file) && !selectedFile && (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px]">
                      <span className="text-slate-600 flex items-center gap-1.5">
                        <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                        <span>Previously attached file exists.</span>
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewFile({
                              url: activeModal.submitted_file || '',
                              name: activeModal.submitted_file?.split('/').pop(),
                              title: `${activeModal.title} - Your Previous Deliverable`
                            })
                          }
                          className="text-emerald-700 hover:text-emerald-900 font-bold underline flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Preview File</span>
                        </button>
                        <a
                          href={activeModal.submitted_file}
                          target="_blank"
                          rel="noreferrer"
                          download
                          className="text-slate-500 hover:text-slate-800"
                          title="Download file"
                        >
                          <Download className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* Project or Repository Link (Optional) */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 flex items-center justify-between">
                    <span>GitHub / Live Project URL (Optional)</span>
                    <span className="text-[10px] text-slate-400 font-normal">If applicable</span>
                  </label>
                  <input
                    type="url"
                    placeholder="https://github.com/username/project-repo"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none font-mono text-[11px]"
                  />
                </div>

                {/* Submission Notes & Remarks */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Submission Notes & Implementation Highlights</label>
                  <textarea
                    rows={3}
                    placeholder="Provide details about test accounts, key findings in your spreadsheet, or report conclusions..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 sm:gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    disabled={isSubmitting}
                    className="flex-1 sm:flex-initial px-4 py-2.5 sm:py-2 rounded-xl text-slate-600 font-bold bg-slate-100 sm:bg-transparent hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold shadow-md shadow-emerald-200 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSubmitting ? 'Uploading...' : 'Confirm & Submit'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Reusable Document Preview Modal */}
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
