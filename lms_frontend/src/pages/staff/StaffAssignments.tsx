import React, { useState, useEffect } from 'react';
import { CheckSquare, Award, CheckCircle2, Clock, Send, FileText, User, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';
import { Assignment } from '../../types';

export const StaffAssignments: React.FC = () => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [gradeInput, setGradeInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    api.getStaffAssignments()
      .then((data) => {
        setAssignments(data);
        if (data && data.length > 0) {
          setSelectedAssignment(data[0]);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (selectedAssignment) {
      setGradeInput(selectedAssignment.grade !== undefined && selectedAssignment.grade !== null ? String(selectedAssignment.grade) : '');
      setFeedbackInput(selectedAssignment.feedback || '');
    }
  }, [selectedAssignment]);

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssignment) return;
    setSaving(true);
    try {
      await api.gradeAssignmentSubmission(selectedAssignment.id, {
        marks_obtained: Number(gradeInput),
        feedback: feedbackInput,
        status: 'graded'
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-semibold mb-2">
          <CheckSquare className="w-3.5 h-3.5" />
          <span>Evaluation Center</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Assignment & Capstone Gradebook
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Review student code submissions, evaluate architectural capstones, and award marks.
        </p>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-500 text-sm">
          Loading assignments and gradebook...
        </div>
      ) : assignments.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-slate-200">
          <AlertCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <h3 className="font-bold text-slate-700">No Assignments Found</h3>
          <p className="text-xs text-slate-500 mt-1">Student submissions will appear here once submitted.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Submissions List */}
          <div className="lg:col-span-1 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Pending Submissions
            </h3>
            {assignments.map(a => (
              <div
                key={a.id}
                onClick={() => setSelectedAssignment(a)}
                className={`p-4 rounded-2xl bg-white border cursor-pointer space-y-1 transition-all ${
                  selectedAssignment?.id === a.id
                    ? 'border-indigo-600 shadow-md ring-2 ring-indigo-50'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                    {(a.submission_status || 'PENDING').toUpperCase()}
                  </span>
                  <span className="text-xs font-bold text-indigo-600">
                    {a.total_points ?? (a as any).total_marks ?? 0} Max Pts
                  </span>
                </div>
                <h4 className="font-bold text-slate-900 text-sm mt-1">{a.title}</h4>
                <p className="text-xs text-slate-500">{a.course_title || 'Course Assignment'}</p>
              </div>
            ))}
          </div>

          {/* Grading details */}
          {selectedAssignment && (
            <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h3 className="text-lg font-bold text-slate-900">{selectedAssignment.title}</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {selectedAssignment.description || 'No description provided.'}
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="font-bold text-slate-800">Assigned Deliverable</span>
                  <span>
                    Due:{' '}
                    {selectedAssignment.due_date
                      ? new Date(selectedAssignment.due_date).toLocaleDateString()
                      : 'N/A'}
                  </span>
                </div>
                <p className="text-slate-600 font-mono text-[11px] bg-white p-3 rounded-xl border border-slate-200">
                  Total Marks: {selectedAssignment.total_points ?? (selectedAssignment as any).total_marks ?? 0} | Status: {selectedAssignment.submission_status || (selectedAssignment as any).status || 'Published'}
                </p>
              </div>

              <form onSubmit={handleSaveGrade} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800">
                    Award Score (Out of {selectedAssignment.total_points ?? (selectedAssignment as any).total_marks ?? 100})
                  </label>
                  <input
                    type="number"
                    max={100}
                    min={0}
                    value={gradeInput}
                    onChange={(e) => setGradeInput(e.target.value)}
                    className="w-32 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-bold text-slate-900"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-800">Instructor Evaluation Feedback</label>
                  <textarea
                    rows={3}
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none leading-relaxed"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{saving ? 'Publishing...' : 'Publish Grade & Record Marks'}</span>
                  </button>

                  {savedSuccess && (
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      Grade recorded successfully!
                    </span>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
