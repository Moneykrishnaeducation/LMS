import React, { useState } from 'react';
import { CheckSquare, Award, CheckCircle2, Clock, Send, FileText, User } from 'lucide-react';
import { mockAssignments } from '../../services/mockData';

export const StaffAssignments: React.FC = () => {
  const [assignments, setAssignments] = useState(mockAssignments);
  const [selectedAssignment, setSelectedAssignment] = useState(mockAssignments[0]);
  const [gradeInput, setGradeInput] = useState('95');
  const [feedbackInput, setFeedbackInput] = useState('Outstanding architecture! Clean separation of concerns and robust error handling.');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSaveGrade = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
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
              className="p-4 rounded-2xl bg-white border border-indigo-600 shadow-sm cursor-pointer space-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                  {a.submission_status?.toUpperCase()}
                </span>
                <span className="text-xs font-bold text-indigo-600">{a.total_points} Max Pts</span>
              </div>
              <h4 className="font-bold text-slate-900 text-sm mt-1">{a.title}</h4>
              <p className="text-xs text-slate-500">{a.course_title}</p>
            </div>
          ))}
        </div>

        {/* Grading details */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-lg font-bold text-slate-900">{selectedAssignment.title}</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {selectedAssignment.description}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-500">
              <span className="font-bold text-slate-800">Submitted by: Alex Morgan (alex_student)</span>
              <span>Due: {new Date(selectedAssignment.due_date).toLocaleDateString()}</span>
            </div>
            <p className="text-slate-600 font-mono text-[11px] bg-white p-3 rounded-xl border border-slate-200">
              Repository: github.com/alex-student/lms-capstone-saas<br />
              Docker Compose: Configured with Django 5 + SimpleJWT + PostgreSQL 16.<br />
              All 48 unit and integration tests passing.
            </p>
          </div>

          <form onSubmit={handleSaveGrade} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Award Score (Out of {selectedAssignment.total_points})</label>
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
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish Grade & Record Marks</span>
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
      </div>
    </div>
  );
};
