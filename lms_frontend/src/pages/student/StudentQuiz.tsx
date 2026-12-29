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
    return <div className="mx-auto w-full max-w-6xl space-y-6" aria-busy="true" aria-label="Loading quizzes"><div className="h-40 animate-pulse rounded-3xl bg-slate-200" /><div className="grid gap-4 sm:grid-cols-2"><div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" /><div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" /></div></div>;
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
    <div className="mx-auto w-full max-w-6xl min-w-0 space-y-6 pb-10 sm:space-y-7">
      <header className="relative isolate overflow-hidden rounded-[26px] bg-gradient-to-br from-teal-950 via-teal-900 to-teal-700 px-5 py-7 text-white shadow-lg shadow-teal-950/10 sm:px-7 sm:py-8">
        <div className="pointer-events-none absolute -right-14 -top-20 h-64 w-64 rounded-full border-[34px] border-white/[0.06]" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl"><div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold tracking-[0.16em] text-teal-50"><HelpCircle className="h-3.5 w-3.5" /> KNOWLEDGE CHECKS</div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Quizzes & assessments</h1><p className="mt-2 max-w-xl text-sm leading-6 text-teal-50/85">Test your understanding, strengthen what you’ve learned and track your progress across courses.</p></div>
          <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white/90"><BookOpen className="h-4 w-4" /> Your learning workspace</div>
        </div>
      </header>
      <section aria-label="Quiz overview" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-600">Available quizzes</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><HelpCircle className="h-[18px] w-[18px]" /></span></div><p className="mt-3 text-2xl font-bold text-slate-950">{quizzes.length}</p><p className="mt-1 text-xs text-slate-500">Ready when you are</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-600">Total questions</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700"><BookOpen className="h-[18px] w-[18px]" /></span></div><p className="mt-3 text-2xl font-bold text-slate-950">{quizzes.reduce((sum, quiz) => sum + (quiz.questions || []).length, 0)}</p><p className="mt-1 text-xs text-slate-500">Across available assessments</p></article>
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-600">Learning focus</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Award className="h-[18px] w-[18px]" /></span></div><p className="mt-3 text-lg font-bold text-slate-950">Keep progressing</p><p className="mt-1 text-xs text-slate-500">Every attempt builds confidence</p></article>
      </section>
      {loadError ? <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center"><AlertCircle className="h-5 w-5 shrink-0 text-rose-700" /><div className="flex-1"><p className="text-sm font-semibold text-rose-900">Quizzes could not be loaded</p><p className="mt-1 text-sm text-rose-700">{loadError}</p></div><button type="button" onClick={() => setReloadKey(k => k + 1)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-800 hover:bg-rose-100"><RefreshCw className="h-4 w-4" /> Try again</button></div> : quizzes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-teal-200 bg-gradient-to-br from-white via-teal-50/50 to-amber-50/30 px-5 py-10 text-center sm:py-12"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-100 bg-white text-teal-800 shadow-sm"><HelpCircle className="h-7 w-7" /></span><h2 className="mt-4 text-base font-bold text-slate-900">No quizzes available yet</h2><p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">Your instructors haven’t published any assessments for your courses. New quizzes will appear here when they’re ready.</p></div>
      ) : <section className="space-y-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-900">Available assessments</h2><p className="mt-1 text-sm text-slate-500">Review the details before starting a quiz.</p></div><span className="text-xs font-semibold text-slate-500">{quizzes.length} {quizzes.length === 1 ? "assessment" : "assessments"}</span></div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{quizzes.map(quiz => <article key={quiz.id} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-lg">
          <div className="h-1.5 bg-gradient-to-r from-teal-800 via-teal-600 to-amber-400" /><div className="flex flex-1 flex-col p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3"><span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-1.5 text-[11px] font-semibold text-teal-900"><BookOpen className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{quiz.course_title || "Course assessment"}</span></span><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Award className="h-[18px] w-[18px]" /></span></div>
            <h3 className="mt-4 text-base font-bold leading-snug text-slate-950 sm:text-lg">{quiz.title}</h3><p className="mt-2 line-clamp-3 min-h-[3.75rem] text-sm leading-5 text-slate-500">{quiz.description || "Review your course knowledge with this assessment."}</p>
            <div className="mt-4 grid grid-cols-2 gap-2"><div className="rounded-xl bg-slate-50 px-3 py-2.5"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Duration</p><p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-800"><Clock className="h-3.5 w-3.5 text-teal-700" />{quiz.duration_minutes || 0} mins</p></div><div className="rounded-xl bg-slate-50 px-3 py-2.5"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Questions</p><p className="mt-1 text-sm font-bold text-slate-800">{(quiz.questions || []).length}</p></div></div>
            <div className="mt-3 flex items-center justify-between gap-2 text-xs"><span className="text-slate-500">Passing score</span><span className="font-bold text-emerald-700">{quiz.pass_percentage || 0}%</span></div>
            <button onClick={() => handleStartQuiz(quiz)} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">Start quiz <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></button>
          </div></article>)}</div></section>}
    </div>
  );
};
