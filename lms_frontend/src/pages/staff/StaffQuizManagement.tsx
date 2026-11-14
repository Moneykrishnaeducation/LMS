import React, { useEffect, useState } from 'react';
import { 
  HelpCircle, 
  Plus, 
  Trash2, 
  Edit2, 
  CheckCircle, 
  Clock, 
  Award, 
  ArrowRight,
  BookOpen
} from 'lucide-react';
import { api } from '../../services/api';
import { Quiz, Course } from '../../types';

export const StaffQuizManagement: React.FC = () => {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>(undefined);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [passPercentage, setPassPercentage] = useState(70);
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const [qList, cList] = await Promise.all([
        api.getQuizzes(),
        api.getCourses(),
      ]);
      setQuizzes(qList);
      setCourses(cList);
      if (cList.length > 0) {
        setSelectedCourseId(cList[0].id);
      }
      setLoading(false);
    };
    load();
  }, []);

  const handleCreateQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const matchedCourse = courses.find(c => c.id === selectedCourseId) || courses[0];

    const newQuiz: Quiz = {
      id: Date.now(),
      course_id: matchedCourse?.id || 0,
      course_title: matchedCourse?.title || 'General Curriculum',
      title: title.trim(),
      description: description.trim(),
      total_marks: 100,
      pass_percentage: passPercentage,
      duration_minutes: durationMinutes,
      attempts_allowed: 3,
      questions: []
    };

    setQuizzes([newQuiz, ...quizzes]);
    setTitle('');
    setDescription('');
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold mb-2">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Question Bank</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Quiz & Assessment Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create automated grading evaluations, define passing thresholds, and edit question banks.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Assessment</span>
        </button>
      </div>

      {/* Quizzes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {quizzes.map((quiz) => (
          <div
            key={quiz.id}
            className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-6"
          >
            <div className="space-y-3">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 uppercase">
                {quiz.course_title}
              </span>
              <h3 className="text-xl font-bold text-slate-900 leading-snug">{quiz.title}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{quiz.description}</p>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1 font-medium">
                  <Clock className="w-3.5 h-3.5" />
                  {quiz.duration_minutes} Mins
                </span>
                <span className="font-medium">{(quiz.questions || []).length} Questions</span>
                <span className="font-bold text-emerald-600">Pass: {quiz.pass_percentage}%</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <span className="text-xs text-slate-400">Total Points: {quiz.total_marks}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => alert(`Opening question editor for ${quiz.title}`)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs"
                >
                  Edit Questions
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Create New Assessment Module</h3>
              <p className="text-xs text-slate-500 mt-0.5">Define quiz parameters and automated grading criteria.</p>
            </div>

            <form onSubmit={handleCreateQuiz} className="space-y-4 text-xs">
              {courses.length > 0 && (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Associated Course</label>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => setSelectedCourseId(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                  >
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Quiz Title</label>
                <input
                  type="text"
                  placeholder="e.g. Django ORM Query Optimization Assessment"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  placeholder="Outline the scope and topics covered..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Pass Percentage (%)</label>
                  <input
                    type="number"
                    min={40}
                    max={100}
                    value={passPercentage}
                    onChange={(e) => setPassPercentage(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Duration (Minutes)</label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 font-bold hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md shadow-indigo-200"
                >
                  Create Quiz
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
