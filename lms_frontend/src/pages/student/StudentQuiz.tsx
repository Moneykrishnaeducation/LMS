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
        setQuizzes(current => current.map(quiz => quiz.id === selectedQuiz.id ? {
          ...quiz,
          has_attempted: true,
          completed: true,
          latest_score: Number(res.score) || 0,
          latest_percentage: Number(res.percentage) || 0,
          latest_passed: Boolean(res.passed),
          attempt_count: (Number(quiz.attempt_count) || 0) + 1,
        } : quiz));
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
    const questions = selectedQuiz.questions || [];
    const answeredCount = Object.keys(selectedAnswers).length;
    const hasUnsupportedQuestions = questions.some(q => q.question_type === 'short_answer' || !q.options.length);
    const totalPossibleMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0) || Number(selectedQuiz.total_marks) || 100;
    const percentage = totalPossibleMarks > 0 ? Math.round((score / totalPossibleMarks) * 100) : 0;
    const progress = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;

    return (
      <div className="mx-auto w-full max-w-4xl min-w-0 space-y-5 pb-32 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => { setSelectedQuiz(null); setSubmitError(null); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700">
            <ArrowRight className="h-4 w-4 rotate-180" /> Back to quiz directory
          </button>
          <span className="inline-flex items-center gap-2 rounded-full border border-teal-100 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-sm"><Clock className="h-4 w-4 text-teal-700" /> {selectedQuiz.duration_minutes} minutes allowed</span>
        </div>

        <header className="relative isolate overflow-hidden rounded-[26px] bg-gradient-to-br from-teal-950 via-teal-900 to-teal-700 p-5 text-white shadow-lg shadow-teal-950/10 sm:p-7">
          <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border-[30px] border-white/[0.06]" />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-teal-50">{selectedQuiz.course_title || 'Course assessment'}</span>
              <span className="rounded-lg bg-amber-300/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-100">Knowledge check</span>
            </div>
            <h1 className="mt-4 max-w-3xl text-2xl font-bold tracking-tight sm:text-3xl">{selectedQuiz.title}</h1>
            {selectedQuiz.description && <p className="mt-2 max-w-2xl text-sm leading-6 text-teal-50/85">{selectedQuiz.description}</p>}
            <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium text-white/90">
              <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-2">{questions.length} {questions.length === 1 ? 'question' : 'questions'}</span>
              <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-2">{totalPossibleMarks} total points</span>
              <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-2">Pass mark {selectedQuiz.pass_percentage || 0}%</span>
            </div>
          </div>
        </header>

        {!submitted && <section aria-label="Quiz progress" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-bold text-slate-900">Your progress</p><p className="mt-0.5 text-xs text-slate-500">Answer each question before submitting.</p></div><span className="text-sm font-bold tabular-nums text-teal-800">{answeredCount} / {questions.length} answered</span></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-teal-700 to-emerald-500 transition-all duration-300" style={{ width: progress + '%' }} /></div>
          <div className="mt-2 flex items-center justify-between text-[10px] font-medium text-slate-400"><span>Not started</span><span>{progress}% complete</span></div>
        </section>}

        {submitError && <div role="alert" className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" /><div className="min-w-0"><p className="font-semibold">Quiz submission failed</p><p className="mt-0.5 text-xs leading-5 text-rose-700">{submitError}</p></div></div>}

        {submitted && <section aria-live="polite" className={`overflow-hidden rounded-2xl border p-5 shadow-sm sm:p-6 ${passed ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'border-rose-200 bg-rose-50 text-rose-950'}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">{passed ? <CheckCircle2 className="h-9 w-9 shrink-0 text-emerald-600" /> : <XCircle className="h-9 w-9 shrink-0 text-rose-600" />}<div><p className="text-xs font-bold uppercase tracking-wider opacity-70">Assessment result</p><h2 className="mt-0.5 text-xl font-bold">{passed ? 'You passed!' : 'Keep practising'}</h2><p className="mt-1 text-sm opacity-80">You scored {score} of {totalPossibleMarks} points.</p></div></div>
            <div className="rounded-2xl bg-white/75 px-4 py-3 text-center"><p className="text-3xl font-black tabular-nums">{percentage}%</p><p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Your score</p></div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-current/10 pt-4"><p className="text-xs opacity-75">Review the explanations below to reinforce your learning.</p><button type="button" onClick={() => { setSelectedAnswers({}); setSubmitted(false); setSubmitError(null); }} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-current/15 bg-white px-4 text-xs font-bold text-slate-800 shadow-sm transition hover:bg-slate-50"><RotateCcw className="h-3.5 w-3.5" /> Retry quiz</button></div>
        </section>}

        <section className="space-y-4" aria-label="Quiz questions">
          <div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-lg font-bold text-slate-900">Questions</h2><p className="mt-1 text-xs text-slate-500">{submitted ? 'Your submitted answers and feedback' : 'Choose the best answer for each question'}</p></div><span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600">{questions.length} total</span></div>
          {questions.map((question, qIdx) => {
            const chosenOptionId = selectedAnswers[question.id];
            const multiple = question.question_type === 'multiple_select';
            return <article key={question.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300">
              <div className="flex items-start gap-3 p-4 sm:p-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-sm font-extrabold text-teal-800">{String(qIdx + 1).padStart(2, '0')}</span>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Question {qIdx + 1}</span>{multiple && <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">Select all that apply</span>}</div><h3 className="mt-1.5 text-sm font-bold leading-6 text-slate-900 sm:text-base">{question.question_text}</h3></div>
                <span className="shrink-0 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-500">{question.marks} pts</span>
              </div>
              <div className="space-y-2 px-4 pb-4 sm:px-5 sm:pb-5">
                {question.options.map((opt, optIdx) => {
                  const isSelected = Array.isArray(chosenOptionId) ? chosenOptionId.includes(opt.id) : chosenOptionId === opt.id;
                  return <button type="button" key={opt.id} aria-pressed={isSelected} disabled={submitted || submitting} onClick={() => handleSelectOption(question.id, opt.id, multiple)} className={`group flex min-h-12 w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1 disabled:cursor-default ${isSelected ? 'border-teal-600 bg-teal-50 text-teal-950 shadow-sm' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/40'}`}>
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-[10px] font-bold ${isSelected ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-200 bg-slate-50 text-slate-500 group-hover:border-teal-300'}`}>{String.fromCharCode(65 + optIdx)}</span>
                    <span className="min-w-0 flex-1 break-words leading-5">{opt.option_text}</span>
                    {isSelected && <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700" />}
                  </button>;
                })}
              </div>
              {submitted && question.explanation && <div className="mx-4 mb-4 rounded-xl border border-sky-100 bg-sky-50/70 p-3.5 text-xs leading-5 text-slate-700 sm:mx-5 sm:mb-5"><p className="mb-1 font-bold text-sky-900">Explanation</p>{question.explanation}</div>}
            </article>;
          })}
        </section>

        {!submitted && <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_30px_rgba(15,23,42,0.08)] backdrop-blur-md sm:bottom-0 sm:left-64 sm:px-6">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0"><p className="text-xs font-bold text-slate-800">{answeredCount} of {questions.length} answered</p><p className="mt-0.5 text-[10px] text-slate-500">{hasUnsupportedQuestions ? 'This quiz includes a question type that cannot be submitted here.' : answeredCount === questions.length ? 'All questions answered. You can submit your quiz.' : 'You can review your answers before submitting.'}</p></div>
            <button type="button" onClick={handleSubmit} disabled={answeredCount === 0 || submitting || hasUnsupportedQuestions} className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-800 px-6 text-sm font-bold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">{submitting ? <><RefreshCw className="h-4 w-4 animate-spin" /> Submitting…</> : <>Submit quiz <ArrowRight className="h-4 w-4" /></>}</button>
          </div>
        </div>}
        {hasUnsupportedQuestions && !submitted && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-5 text-amber-900">This quiz contains a question type that cannot be submitted here. Contact your instructor.</p>}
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
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex items-center justify-between"><p className="text-sm font-semibold text-slate-600">Learning focus</p><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Award className="h-[18px] w-[18px]" /></span></div>{(() => { const completed = quizzes.filter(quiz => Boolean(quiz.completed || quiz.has_attempted)).length; const remaining = Math.max(0, quizzes.length - completed); const latest = quizzes.filter(quiz => quiz.latest_percentage !== null && quiz.latest_percentage !== undefined).sort((a, b) => (b.latest_percentage || 0) - (a.latest_percentage || 0))[0]; return <><p className="mt-3 text-lg font-bold text-slate-950">{remaining === 0 ? 'All quizzes attempted' : 'Keep progressing'}</p><p className="mt-1 text-xs text-slate-500">{completed} of {quizzes.length} quizzes completed · {remaining} remaining</p>{latest && <p className="mt-2 text-xs font-semibold text-teal-800">Latest result: {latest.latest_percentage}% {latest.latest_passed ? '· Passed' : '· Not passed'}</p>}</>; })()}</article>
      </section>
      {loadError ? <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 sm:flex-row sm:items-center"><AlertCircle className="h-5 w-5 shrink-0 text-rose-700" /><div className="flex-1"><p className="text-sm font-semibold text-rose-900">Quizzes could not be loaded</p><p className="mt-1 text-sm text-rose-700">{loadError}</p></div><button type="button" onClick={() => setReloadKey(k => k + 1)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-800 hover:bg-rose-100"><RefreshCw className="h-4 w-4" /> Try again</button></div> : quizzes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-teal-200 bg-gradient-to-br from-white via-teal-50/50 to-amber-50/30 px-5 py-10 text-center sm:py-12"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-100 bg-white text-teal-800 shadow-sm"><HelpCircle className="h-7 w-7" /></span><h2 className="mt-4 text-base font-bold text-slate-900">No quizzes available yet</h2><p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-slate-500">Your instructors haven’t published any assessments for your courses. New quizzes will appear here when they’re ready.</p></div>
      ) : <section className="space-y-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-900">Available assessments</h2><p className="mt-1 text-sm text-slate-500">Review the details before starting a quiz.</p></div><span className="text-xs font-semibold text-slate-500">{quizzes.filter(quiz => Boolean(quiz.completed || quiz.has_attempted)).length} of {quizzes.length} completed · {quizzes.length} total</span></div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{quizzes.map(quiz => <article key={quiz.id} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-lg">
          <div className="h-1.5 bg-gradient-to-r from-teal-800 via-teal-600 to-amber-400" /><div className="flex flex-1 flex-col p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3"><span className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-1.5 text-[11px] font-semibold text-teal-900"><BookOpen className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{quiz.course_title || "Course assessment"}</span></span><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><Award className="h-[18px] w-[18px]" /></span></div>
            <h3 className="mt-4 text-base font-bold leading-snug text-slate-950 sm:text-lg">{quiz.title}</h3><p className="mt-2 line-clamp-3 min-h-[3.75rem] text-sm leading-5 text-slate-500">{quiz.description || "Review your course knowledge with this assessment."}</p>
            <div className="mt-4 grid grid-cols-2 gap-2"><div className="rounded-xl bg-slate-50 px-3 py-2.5"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Duration</p><p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-slate-800"><Clock className="h-3.5 w-3.5 text-teal-700" />{quiz.duration_minutes || 0} mins</p></div><div className="rounded-xl bg-slate-50 px-3 py-2.5"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Questions</p><p className="mt-1 text-sm font-bold text-slate-800">{(quiz.questions || []).length}</p></div></div>
            <div className="mt-3 flex items-center justify-between gap-2 text-xs"><span className="text-slate-500">Passing score</span><span className="font-bold text-emerald-700">{quiz.pass_percentage || 0}%</span></div>
            {(quiz.completed || quiz.has_attempted) && <div className="mt-3 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-xs"><span className="font-semibold text-emerald-800">Attempt completed</span><span className="font-bold text-emerald-800">{quiz.latest_percentage ?? 0}% · {quiz.latest_passed ? 'Passed' : 'Not passed'}</span></div>}<button onClick={() => handleStartQuiz(quiz)} className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-800 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2">{quiz.completed || quiz.has_attempted ? 'Retake quiz' : 'Start quiz'} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></button>
          </div></article>)}</div></section>}
    </div>
  );
};
