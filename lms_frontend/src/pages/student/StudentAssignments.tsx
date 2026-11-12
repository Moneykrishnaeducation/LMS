import React, { useEffect, useState } from 'react';
import { 
  CheckSquare, 
  Clock, 
  CheckCircle2, 
  Send, 
  FileText, 
  ExternalLink,
  Award,
  AlertCircle
} from 'lucide-react';
import { api } from '../../services/api';
import { Assignment } from '../../types';

export const StudentAssignments: React.FC = () => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeModal, setActiveModal] = useState<Assignment | null>(null);
  const [repoUrl, setRepoUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    const load = async () => {
      const data = await api.getStudentAssignments();
      setAssignments(data);
      setLoading(false);
    };
    load();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModal) return;

    setAssignments(prev => prev.map(a => 
      a.id === activeModal.id 
        ? { ...a, submission_status: 'submitted' as const } 
        : a
    ));
    setSubmittedSuccess(true);
    setTimeout(() => {
      setSubmittedSuccess(false);
      setActiveModal(null);
      setRepoUrl('');
      setNotes('');
    }, 2000);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
          <CheckSquare className="w-3.5 h-3.5" />
          <span>Practical Capstones</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Assignments & Project Submissions
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Submit capstone architectures, hands-on code repositories, and view instructor evaluations.
        </p>
      </div>

      {/* Assignments List */}
      <div className="space-y-4">
        {loading ? (
          <div className="h-48 bg-slate-200 rounded-3xl animate-pulse"></div>
        ) : (
          assignments.map((assignment) => (
            <div
              key={assignment.id}
              className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 uppercase">
                    {assignment.course_title}
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">{assignment.title}</h3>
                  <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
                    {assignment.description}
                  </p>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold border uppercase ${
                    assignment.submission_status === 'graded' || assignment.grade
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : assignment.submission_status === 'submitted'
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}>
                    {assignment.grade ? `Graded: ${assignment.grade}/${assignment.total_points}` : assignment.submission_status || 'Pending'}
                  </span>
                </div>
              </div>

              {/* Due Date & Points */}
              <div className="flex items-center gap-6 text-xs text-slate-500 pt-3 border-t border-slate-100">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-slate-400" />
                  <span>Due by: {new Date(assignment.due_date).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-indigo-600" />
                  <span>Max Score: {assignment.total_points} Points</span>
                </div>
              </div>

              {/* Feedback banner if graded */}
              {assignment.grade !== undefined && assignment.feedback && (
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
                  onClick={() => setActiveModal(assignment)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{assignment.submission_status === 'submitted' || assignment.grade ? 'Update Submission' : 'Submit Assignment'}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Submission Modal */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Submit Capstone Project
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeModal.title}
              </p>
            </div>

            {submittedSuccess ? (
              <div className="p-6 text-center space-y-2 bg-emerald-50 rounded-2xl border border-emerald-200">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-sm font-bold text-emerald-900">Submission Recorded Successfully!</p>
                <p className="text-xs text-emerald-700">Your instructor has been notified for evaluation.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">GitHub / Code Repository URL</label>
                  <input
                    type="url"
                    placeholder="https://github.com/username/project-repo"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-mono text-[11px]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Student Notes & Instructions</label>
                  <textarea
                    rows={4}
                    placeholder="Provide details about test accounts, environment configs, or architectural highlights..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-4 py-2 rounded-xl text-slate-600 font-bold hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-200"
                  >
                    Confirm & Send for Grading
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
