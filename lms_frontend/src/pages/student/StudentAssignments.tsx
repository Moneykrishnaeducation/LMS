import React, { useEffect, useState } from 'react';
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
  Calendar
} from 'lucide-react';
import { api } from '../../services/api';
import { Assignment, AssignmentTabSummary } from '../../types';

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

  // Modal State
  const [activeModal, setActiveModal] = useState<Assignment | null>(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Active-tab-based API call: triggers whenever filter (active tab) or search changes
  useEffect(() => {
    let isMounted = true;
    const fetchAssignments = async () => {
      try {
        setLoading(true);
        const [data, summary] = await Promise.all([
          api.getStudentAssignments({
            tab: filter,
            search: search.trim() ? search.trim() : undefined,
          }),
          api.getAssignmentTabSummary(),
        ]);

        if (isMounted) {
          setAssignments(data);
          setTabCounts(summary);
        }
      } catch (err) {
        console.error('Failed to load assignments:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchAssignments();

    return () => {
      isMounted = false;
    };
  }, [filter, search]);

  const handleOpenModal = (assignment: Assignment) => {
    setActiveModal(assignment);
    setRepoUrl(assignment.submitted_file || '');
    setNotes(assignment.submission_text || '');
    setSubmitError(null);
    setSubmittedSuccess(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModal) return;

    try {
      setIsSubmitting(true);
      setSubmitError(null);

      const updated = await api.submitAssignment(activeModal.id, {
        repo_url: repoUrl,
        notes: notes,
      });

      if (updated) {
        setSubmittedSuccess(true);
        // Refresh active list and summary counts from backend
        const [freshList, freshSummary] = await Promise.all([
          api.getStudentAssignments({
            tab: filter,
            search: search.trim() ? search.trim() : undefined,
          }),
          api.getAssignmentTabSummary(),
        ]);
        setAssignments(freshList);
        setTabCounts(freshSummary);

        setTimeout(() => {
          setSubmittedSuccess(false);
          setActiveModal(null);
          setRepoUrl('');
          setNotes('');
        }, 1500);
      } else {
        setSubmitError('Failed to record submission. Please check your network and try again.');
      }
    } catch (err: any) {
      setSubmitError(err?.response?.data?.error || 'Submission failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold mb-2">
          <CheckSquare className="w-3.5 h-3.5" />
          <span>Practical Capstones</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Assignments & Project Submissions
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Submit capstone architectures, hands-on code repositories, and track instructor reviews.
        </p>
      </div>

      {/* Active Tab Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        {/* Tab Buttons */}
        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto">
          <button
            onClick={() => setFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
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
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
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
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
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
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              filter === 'graded'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>Graded & Verified</span>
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
        <div className="w-full sm:w-72 relative">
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
                ? 'Submit your pending projects to have instructors review your repository.'
                : filter === 'graded'
                ? 'Once instructors evaluate your code, your marks and feedback will appear here.'
                : 'Assignments will appear here as you progress through enrolled courses.'}
            </p>
          </div>
        ) : (
          assignments.map((assignment) => {
            const isGraded = assignment.submission_status === 'graded' || assignment.grade !== undefined;
            const isSubmitted = assignment.submission_status === 'submitted';

            return (
              <div
                key={assignment.id}
                className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-5 hover:border-slate-300 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                      {assignment.course_title}
                    </span>
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
                      {assignment.title}
                    </h3>
                    <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                      {assignment.description}
                    </p>
                  </div>

                  {/* Status Badge */}
                  <div className="shrink-0">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold border uppercase flex items-center gap-1.5 ${
                        isGraded
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : isSubmitted
                          ? 'bg-teal-50 text-teal-700 border-teal-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {isGraded ? (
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

                {/* Due Date & Points Bar */}
                <div className="flex flex-wrap items-center gap-6 text-xs text-slate-500 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>
                      Due date: {assignment.due_date ? new Date(assignment.due_date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'Flexible'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-emerald-600" />
                    <span>Total Score: {assignment.total_points} Points</span>
                  </div>
                  {assignment.submitted_file && (
                    <div className="flex items-center gap-1.5">
                      <Code2 className="w-4 h-4 text-slate-600" />
                      <a
                        href={assignment.submitted_file}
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

                {/* Feedback banner if graded */}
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
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    onClick={() => handleOpenModal(assignment)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-2"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSubmitted || isGraded ? 'Update Submission' : 'Submit Assignment'}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Submission Modal */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div>
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase mb-1">
                {activeModal.course_title}
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Submit Capstone Assignment
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeModal.title}
              </p>
            </div>

            {submittedSuccess ? (
              <div className="p-6 text-center space-y-2 bg-emerald-50 rounded-2xl border border-emerald-200">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-sm font-bold text-emerald-900">Submission Recorded Successfully!</p>
                <p className="text-xs text-emerald-700">Your instructor has been notified for code review.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                {submitError && (
                  <div className="p-3 rounded-xl bg-rose-50 text-rose-700 font-medium">
                    {submitError}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">GitHub / Code Repository URL</label>
                  <input
                    type="url"
                    placeholder="https://github.com/username/project-repo"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none font-mono text-[11px]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Submission Notes & Implementation Highlights</label>
                  <textarea
                    rows={4}
                    placeholder="Provide details about test accounts, deployment endpoints, or architecture decisions..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    disabled={isSubmitting}
                    className="px-4 py-2 rounded-xl text-slate-600 font-bold hover:bg-slate-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold shadow-md shadow-emerald-200 transition-all flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSubmitting ? 'Sending...' : 'Confirm & Send for Grading'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
