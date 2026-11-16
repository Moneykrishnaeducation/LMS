import React, { useState, useEffect } from 'react';
import { 
  HelpCircle, 
  Search, 
  Clock, 
  Award, 
  CheckCircle2, 
  BookOpen, 
  Eye, 
  Layers, 
  AlertTriangle 
} from 'lucide-react';
import { api } from '../../services/api';
import { Quiz } from '../../types';

export const AdminQuizzes: React.FC = () => {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);

  useEffect(() => {
    api.getQuizzes()
      .then((data) => {
        const mapped = data.map((q: any) => ({
          id: q.id,
          course_id: q.course?.id || q.course_id || null,
          course_title: q.course?.title || q.course_title || 'General Curriculum',
          title: q.title || 'Untitled Assessment',
          description: q.description || '',
          total_marks: Number(q.total_marks) || 0,
          pass_percentage: Number(q.pass_percentage) || 0,
          duration_minutes: Number(q.duration_minutes) || 0,
          attempts_allowed: Number(q.attempts_allowed) || 1,
          questions: Array.isArray(q.questions) ? q.questions : []
        }));
        setQuizzes(mapped);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = quizzes.filter(q => 
    (q.title || '').toLowerCase().includes(search.toLowerCase()) || 
    (q.course_title && q.course_title.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-semibold mb-2">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Assessment & Knowledge Verification</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Quizzes & Assessment Bank
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Audit automated exam banks, monitor global passing distributions, and analyze question difficulty curves.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Quizzes Published</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{quizzes.length}</p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Graded modules</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Total Questions Bank</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {quizzes.reduce((acc, q) => acc + (q.questions?.length || 0), 0)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">MCQ & True/False</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Average Passing Score</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {quizzes.length > 0 
              ? `${Math.round(quizzes.reduce((sum, q) => sum + (q.pass_percentage || 0), 0) / quizzes.length)}%` 
              : '0%'}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Certification criteria</span>
        </div>
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-xs text-slate-500">Avg Questions / Exam</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {quizzes.length > 0 
              ? (quizzes.reduce((acc, q) => acc + (q.questions?.length || 0), 0) / quizzes.length).toFixed(1) 
              : '0'}
          </p>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">Question density</span>
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input
            type="text"
            placeholder="Search quizzes by title or course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-6 py-3.5">Quiz Assessment</th>
                <th className="px-6 py-3.5">Course Program</th>
                <th className="px-6 py-3.5">Questions</th>
                <th className="px-6 py-3.5">Duration</th>
                <th className="px-6 py-3.5">Pass Requirement</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">Loading quizzes from database...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">No quizzes found.</td>
                </tr>
              ) : (
                filtered.map((quiz) => (
                  <tr key={quiz.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-900">{quiz.title}</p>
                      <p className="text-[11px] text-slate-400 font-normal line-clamp-1 mt-0.5">
                        {quiz.description}
                      </p>
                    </td>

                    <td className="px-6 py-4 font-bold text-slate-800">
                      {quiz.course_title || 'General Curriculum'}
                    </td>

                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-bold text-[10px]">
                        {(quiz.questions || []).length} Items ({quiz.total_marks || 0} Marks)
                      </span>
                    </td>

                    <td className="px-6 py-4 text-slate-600">
                      <span className="flex items-center gap-1 font-semibold">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {quiz.duration_minutes || 0} Minutes
                      </span>
                    </td>

                    <td className="px-6 py-4 font-bold text-emerald-600">
                      {quiz.pass_percentage}% Score
                    </td>

                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedQuiz(quiz)}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Inspect Bank</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Questions Modal */}
      {selectedQuiz && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-slate-100 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedQuiz.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {(selectedQuiz.questions || []).length} Verified questions in this bank
                </p>
              </div>
              <button
                onClick={() => setSelectedQuiz(null)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="mt-6 space-y-4">
              {(selectedQuiz.questions || []).length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No questions added to this quiz bank yet.</p>
              ) : (
                selectedQuiz.questions.map((q, i) => (
                  <div key={q.id || i} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-bold text-slate-900 text-xs">
                        Question {i + 1}: {q.question_text}
                      </p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                        {q.marks} Marks
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {(q.options || []).map((opt) => (
                        <div
                          key={opt.id}
                          className={`p-2.5 rounded-xl text-xs border flex items-center justify-between ${
                            opt.is_correct
                              ? 'bg-emerald-50 border-emerald-300 font-bold text-emerald-800'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <span>{opt.option_text}</span>
                          {opt.is_correct && (
                            <span className="text-[10px] text-emerald-700 font-black uppercase">
                              Correct Choice
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {q.explanation && (
                      <p className="text-[11px] text-slate-500 bg-white p-2.5 rounded-xl border border-slate-100">
                        <strong className="text-slate-700">Explanation:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
