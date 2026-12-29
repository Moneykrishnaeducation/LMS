import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  HelpCircle, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  RotateCcw, 
  Award,
  ArrowRight,
  BookOpen,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { api } from '../../services/api';
import { Quiz } from '../../types';

export const StudentQuiz: React.FC = () => {
  const { quizId } = useParams<{ quizId?: string }>();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number | number[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [passed, setPassed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      try {
        setLoading(true);
        setLoadError(null);
        const list = await api.getQuizzes({ throwOnError: true });
        if (!isMounted) return;
        setQuizzes(list);
        if (quizId) {
          const found = list.find(q => q.id === Number(quizId));
          if (found) setSelectedQuiz(found);
        }
      } catch (err: any) {
        if (isMounted) {
          setLoadError(
            err?.response?.data?.detail ||
              'Failed to load quizzes. Please check your connection and try again.'
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };
    load();
    return () => {
      isMounted = false;
    };
  }, [quizId, reloadKey]);

  const handleStartQuiz = (q: Quiz) => {
    setSelectedQuiz(q);
    setSelectedAnswers({});
    setSubmitted(false);
    setScore(0);
    setPassed(false);
    setSubmitError(null);
  };

  const handleSelectOption = (questionId: number, optionId: number, multiple: boolean) => {
    if (submitted || submitting) return;
    setSubmitError(null);
    setSelectedAnswers(prev => {
      if (!multiple) return { ...prev, [questionId]: optionId };
      const current = Array.isArray(prev[questionId]) ? prev[questionId] as number[] : [];
      const next = current.includes(optionId) ? current.filter(id => id !== optionId) : [...current, optionId];
      const updated = { ...prev };
      if (next.length) updated[questionId] = next;
      else delete updated[questionId];
      return updated;
    });
  };

  const handleSubmit = async () => {
    if (!selectedQuiz || submitting) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await api.submitQuiz(selectedQuiz.id, selectedAnswers);
      if (res && res.success) {
        setScore(Number(res.score) || 0);
        setPassed(Boolean(res.passed));
        setSubmitted(true);
      } else {
        setSubmitError(
          res?.error ||
            'Could not submit your quiz answers. Your attempt was not scored—please try again.'
        );
      }
    } catch (err: any) {
      setSubmitError(
        err?.response?.data?.detail ||
          err?.response?.data?.error ||
          'Failed to submit quiz answers to the server. Your attempt was not scored—please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-xs text-slate-400">Loading quizzes...</div>;
  }

  // If a quiz is selected for taking
  if (selectedQuiz) {
    const answeredCount = Object.keys(selectedAnswers).length;
    const hasUnsupportedQuestions = selectedQuiz.questions.some(q => q.question_type === 'short_answer' || !q.options.length);
    const totalPossibleMarks = (selectedQuiz.questions || []).reduce((sum, q) => sum + (Number(q.marks) || 0), 0) || Number(selectedQuiz.total_marks) || 100;
    const percentage = totalPossibleMarks > 0 ? Math.round((score / totalPossibleMarks) * 100) : 0;

    return (
      <div className="max-w-3xl mx-auto space-y-5 sm:space-y-6 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 sm:pb-4 border-b border-slate-200">
          <button
            onClick={() => {
              setSelectedQuiz(null);
              setSubmitError(null);
            }}
            className="text-xs font-bold text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            ← Back to Quiz Directory
          </button>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
            <Clock className="w-4 h-4 text-teal-700 shrink-0" />
            <span>{selectedQuiz.duration_minutes} Minutes Allowed</span>
          </div>
        </div>

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="min-w-0">
              <p className="font-semibold">Quiz submission failed</p>
              <p className="mt-0.5 text-xs text-rose-700">{submitError}</p>
            </div>
          </div>
        )}

        <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-3">
          <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-md">
            {selectedQuiz.course_title}
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900">{selectedQuiz.title}</h1>
          <p className="text-xs text-slate-500 leading-relaxed">{selectedQuiz.description}</p>
        </div>

        {/* Results banner */}
        {submitted && (
          <div className={`p-4 sm:p-6 rounded-2xl sm:rounded-3xl border shadow-md space-y-3 ${
            passed ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900' : 'bg-rose-50/80 border-rose-200 text-rose-900'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {passed ? <CheckCircle2 className="w-7 h-7 sm:w-8 sm:h-8 text-emerald-600 shrink-0" /> : <XCircle className="w-7 h-7 sm:w-8 sm:h-8 text-rose-600 shrink-0" />}
                <div>
                  <h3 className="text-base sm:text-lg font-bold">{passed ? 'Passed Assessment!' : 'Assessment Not Passed'}</h3>
                  <p className="text-xs opacity-80">You scored {score} of {totalPossibleMarks} ({percentage}%)</p>
                </div>
              </div>
              <button
                onClick={() => { setSelectedAnswers({}); setSubmitted(false); setSubmitError(null); }}
                className="w-full sm:w-auto px-4 py-2 bg-white rounded-xl text-xs font-bold text-slate-800 border border-slate-200 shadow-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        )}

        {/* Questions */}
        <div className="space-y-4 sm:space-y-6">
          {(selectedQuiz.questions || []).map((question, qIdx) => {
            const chosenOptionId = selectedAnswers[question.id];

            return (
              <div key={question.id} className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-start justify-between gap-2.5 sm:gap-4">
                  <span className="w-6 h-6 rounded-lg bg-teal-50 text-teal-800 text-xs font-bold flex items-center justify-center shrink-0">
                    {qIdx + 1}
                  </span>
                  <p className="font-bold text-slate-900 text-sm flex-1 leading-snug min-w-0">
                    {question.question_text}
                  </p>
                  <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                    {question.marks} pts
                  </span>
                </div>

                <div className="space-y-2.5 pt-1 sm:pt-2">
                  {question.options.map((opt) => {
                    const isSelected = Array.isArray(chosenOptionId) ? chosenOptionId.includes(opt.id) : chosenOptionId === opt.id;
                    let optStyle = 'border-slate-200 hover:border-slate-300';
                    if (isSelected) {
                      optStyle = 'border-teal-700 bg-teal-50 text-teal-950 font-semibold';
                    }

                    return (
                      <button
                        type="button"
                        key={opt.id}
                        aria-pressed={isSelected}
                        disabled={submitted || submitting}
                        onClick={() => handleSelectOption(question.id, opt.id, question.question_type === 'multiple_select')}
                        className={`w-full p-3 sm:p-3.5 rounded-xl border text-left text-xs transition-all flex items-center justify-between gap-2.5 focus-visible:ring-2 focus-visible:ring-teal-600 ${optStyle}`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${isSelected ? 'border-teal-700 bg-teal-700' : 'border-slate-300'}`}>
                            {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white"></div>}
                          </div>
                          <span className="break-words">{opt.option_text}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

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

        {!submitted && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-xs text-slate-500 text-center sm:text-left">
              Answered {answeredCount} of {(selectedQuiz.questions || []).length} questions
            </span>
            <button
              onClick={handleSubmit}
              disabled={answeredCount === 0 || submitting || hasUnsupportedQuestions}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-200 disabled:opacity-50 transition-all text-center cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Quiz Answers'}
            </button>
          </div>
        )}
        {hasUnsupportedQuestions && !submitted && <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">This quiz contains a question type that cannot be submitted here. Contact your instructor.</p>}
      </div>
    );
  }

  // Default: Quizzes Directory List
  return (
    <div className="space-y-6 sm:space-y-8 min-w-0">
      <div className="pb-4 sm:pb-6 border-b border-slate-200">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold mb-2">
          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Knowledge Checks</span>
        </div>
        <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Quizzes & Course Assessments
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Assess your theoretical knowledge and reinforce programming principles.
        </p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div className="min-w-0">
              <p className="font-semibold">Unable to load quizzes</p>
              <p className="mt-0.5 text-xs text-rose-700">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold shrink-0 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {quizzes.length === 0 ? (
        <div className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-12 text-center border border-slate-200 space-y-3">
          <HelpCircle className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-800">No Assessments Available</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Quizzes and exams will appear here once published by your course instructors.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {quizzes.map((quiz) => (
            <div
              key={quiz.id}
              className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-8 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-5 sm:space-y-6 min-w-0"
            >
              <div className="space-y-3">
                <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 uppercase">
                  {quiz.course_title}
                </span>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">{quiz.title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{quiz.description}</p>

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-slate-500">
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    {quiz.duration_minutes || 0} Mins
                  </span>
                  <span className="whitespace-nowrap">{(quiz.questions || []).length} Questions</span>
                  <span className="font-bold text-emerald-600 whitespace-nowrap">Pass: {quiz.pass_percentage || 0}%</span>
                </div>
              </div>

              <button
                onClick={() => handleStartQuiz(quiz)}
                className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-200 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span>Take Assessment</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
