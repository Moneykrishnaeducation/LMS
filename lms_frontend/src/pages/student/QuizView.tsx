import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  HelpCircle, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ArrowRight, 
  RotateCcw, 
  Award,
  ArrowLeft
} from 'lucide-react';
import { api } from '../../services/api';
import { Quiz } from '../../types';

export const QuizView: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [passed, setPassed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const q = await api.getQuiz(Number(quizId || 1));
      setQuiz(q);
      setLoading(false);
    };
    load();
  }, [quizId]);

  const handleSelectOption = (questionId: number, optionId: number) => {
    if (submitted) return;
    setSelectedAnswers(prev => ({ ...prev, [questionId]: optionId }));
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    let earned = 0;
    const questions = quiz.questions || [];
    questions.forEach((q) => {
      const chosenId = selectedAnswers[q.id];
      const correctOption = (q.options || []).find(o => o.is_correct);
      if (chosenId && correctOption && chosenId === correctOption.id) {
        earned += Number(q.marks) || 0;
      }
    });

    const totalPossible = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0) || Number(quiz.total_marks) || 100;
    const percent = totalPossible > 0 ? Math.round((earned / totalPossible) * 100) : 0;
    const isPassed = percent >= (Number(quiz.pass_percentage) || 50);

    setScore(earned);
    setPassed(isPassed);
    setSubmitted(true);

    try {
      const res = await api.submitQuiz(quiz.id, selectedAnswers);
      if (res && res.success) {
        setScore(Number(res.score));
        setPassed(Boolean(res.passed));
      }
    } catch {
      // Local scoring fallback active
    }
  };

  const handleRetry = () => {
    setSelectedAnswers({});
    setSubmitted(false);
    setScore(0);
  };

  if (loading || !quiz) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto"></div>
      </div>
    );
  }

  const answeredCount = Object.keys(selectedAnswers).length;
  const totalPossibleMarks = (quiz.questions || []).reduce((sum, q) => sum + (Number(q.marks) || 0), 0) || Number(quiz.total_marks) || 100;
  const percentage = totalPossibleMarks > 0 ? Math.round((score / totalPossibleMarks) * 100) : 0;

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 space-y-6">
      {/* Quiz Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <Link
          to="/student/dashboard"
          className="flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Dashboard</span>
        </Link>
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
          <Clock className="w-4 h-4 text-emerald-600" />
          <span>{quiz.duration_minutes} Mins Time Limit</span>
        </div>
      </div>

      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
            Assessment Module
          </span>
          <h1 className="text-2xl font-black text-slate-900 mt-2">{quiz.title}</h1>
          <p className="text-xs text-slate-500 mt-1">{quiz.description}</p>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span>{(quiz.questions || []).length} Questions</span>
          <span>Pass Score: {quiz.pass_percentage || 50}%</span>
          <span>Total Points: {quiz.total_marks || 100}</span>
        </div>
      </div>

      {/* Result Card if submitted */}
      {submitted && (
        <div className={`p-6 rounded-3xl border shadow-md space-y-3 ${
          passed ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900' : 'bg-rose-50/80 border-rose-200 text-rose-900'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {passed ? (
                <CheckCircle2 className="w-8 h-8 text-emerald-600" />
              ) : (
                <XCircle className="w-8 h-8 text-rose-600" />
              )}
              <div>
                <h3 className="text-lg font-bold">
                  {passed ? 'Congratulations! You Passed!' : 'Assessment Not Passed'}
                </h3>
                <p className="text-xs opacity-80">
                  You scored {score} of {totalPossibleMarks} points ({percentage}%)
                </p>
              </div>
            </div>

            <button
              onClick={handleRetry}
              className="px-4 py-2 bg-white rounded-xl text-xs font-bold text-slate-800 border border-slate-200 shadow-xs flex items-center gap-1.5 hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}

      {/* Questions List */}
      <div className="space-y-6">
        {(quiz.questions || []).map((question, qIdx) => {
          const chosenOptionId = selectedAnswers[question.id];

          return (
            <div
              key={question.id}
              className="bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center justify-center shrink-0">
                  {qIdx + 1}
                </span>
                <p className="font-bold text-slate-900 text-sm flex-1 leading-snug">
                  {question.question_text}
                </p>
                <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                  {question.marks} pts
                </span>
              </div>

              {/* Options */}
              <div className="space-y-2.5 pt-2">
                {question.options.map((opt) => {
                  const isSelected = chosenOptionId === opt.id;
                  let optStyle = 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50';

                  if (submitted) {
                    if (opt.is_correct) {
                      optStyle = 'border-emerald-500 bg-emerald-50/60 text-emerald-900 font-semibold';
                    } else if (isSelected && !opt.is_correct) {
                      optStyle = 'border-rose-400 bg-rose-50/60 text-rose-900';
                    }
                  } else if (isSelected) {
                    optStyle = 'border-emerald-600 bg-emerald-50/50 text-emerald-950 font-semibold';
                  }

                  return (
                    <div
                      key={opt.id}
                      onClick={() => handleSelectOption(question.id, opt.id)}
                      className={`p-3.5 rounded-xl border text-xs cursor-pointer transition-all flex items-center justify-between ${optStyle}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                          isSelected ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300'
                        }`}>
                          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white"></div>}
                        </div>
                        <span>{opt.option_text}</span>
                      </div>

                      {submitted && opt.is_correct && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Explanation after submission */}
              {submitted && question.explanation && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 leading-relaxed">
                  <span className="font-bold text-slate-800">Explanation: </span>
                  {question.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Submit Action */}
      {!submitted && (
        <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-xs text-slate-500">
            Answered {answeredCount} of {(quiz.questions || []).length} questions
          </span>
          <button
            onClick={handleSubmit}
            disabled={answeredCount === 0}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-200 disabled:opacity-50 transition-all"
          >
            Submit Assessment
          </button>
        </div>
      )}
    </div>
  );
};
