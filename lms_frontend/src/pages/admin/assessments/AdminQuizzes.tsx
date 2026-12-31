import { BookOpen, CheckCircle, ChevronDown, ChevronRight, ArrowRight, SlidersHorizontal } from 'lucide-react';
import React, { useState, useEffect, useRef } from 'react';
import {
  HelpCircle,
  Search,
  Clock,
  Eye,
  Layers,
  Plus,
  Edit3,
  Trash2,
  Upload,
  Download,
  FileText,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Save,
  Sparkles,
  X
} from 'lucide-react';
import { api } from '../../../services/api';
import { Quiz, Course } from '../../../types';
import { AdminToast, AdminToastMessage } from '../../../components/admin';
import { useEscapeKey } from '../../../hooks/useEscapeKey';
import { useFocusTrap } from '../../../hooks/useFocusTrap';

interface ParsedOption {
  char?: string;
  option_text: string;
  is_correct: boolean;
}

interface ParsedQuestion {
  question_text: string;
  question_type: 'mcq' | 'true_false' | 'multiple_select' | 'short_answer';
  marks: number;
  explanation?: string;
  options: ParsedOption[];
}

export const AdminQuizzes: React.FC = () => {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedQuiz, setSelectedQuiz] = useState<Quiz | null>(null);

  // Create / Edit Quiz Modal State
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [quizCourseId, setQuizCourseId] = useState<number | undefined>(undefined);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDescription, setQuizDescription] = useState('');
  const [quizPassPct, setQuizPassPct] = useState(70);
  const [quizDurationMins, setQuizDurationMins] = useState(30);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [quizFormError, setQuizFormError] = useState<string | null>(null);

  // Delete Quiz Modal State
  const [deletingQuiz, setDeletingQuiz] = useState<Quiz | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<AdminToastMessage | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = (next: AdminToastMessage) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(next);
    if (!next.onConfirm) {
      toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
    }
  };

  // Upload & Question Workshop Modal State
  const [activeQuizForQuestions, setActiveQuizForQuestions] = useState<Quiz | null>(null);
  const [expandedQuizId, setExpandedQuizId] = useState<number | null>(null);
  const [inlineAttempts, setInlineAttempts] = useState<Record<number, any[]>>({});
  const [loadingInlineId, setLoadingInlineId] = useState<number | null>(null);
  const [inspectTab, setInspectTab] = useState<'questions' | 'submissions'>('questions');
  const [quizAttempts, setQuizAttempts] = useState<Array<{
    id: number;
    student_id: number;
    student_name: string;
    student_email: string;
    attempt_number: number;
    status: string;
    score: number;
    percentage: number;
    passed: boolean;
    submitted_at: string | null;
  }>>([]);
  const [loadingAttempts, setLoadingAttempts] = useState(false);
  const [deletingAttemptId, setDeletingAttemptId] = useState<number | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const [isSavingQuestions, setIsSavingQuestions] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState<string | null>(null);
  const [parsedQuestions, setParsedQuestions] = useState<ParsedQuestion[]>([]);
  const [activeEditorTab, setActiveEditorTab] = useState<'upload' | 'manual'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const executeDeleteQuizAttempt = async (quizId: number, attemptId: number) => {
    if (deletingAttemptId !== null) return;
    setDeletingAttemptId(attemptId);
    try {
      const ok = await api.deleteQuizAttempt(attemptId);
      if (ok) {
        setInlineAttempts((prev) => ({
          ...prev,
          [quizId]: (prev[quizId] || []).filter((a) => a.id !== attemptId),
        }));
        setQuizAttempts((prev) => prev.filter((a) => a.id !== attemptId));
        setQuizzes((prev) =>
          prev.map((q) =>
            q.id === quizId
              ? { ...q, attempts_count: Math.max(0, Number((q as any).attempts_count ?? 1) - 1) } as Quiz
              : q
          )
        );
        showToast({ type: 'success', title: 'Submission deleted', message: 'Quiz submission removed successfully.' });
      } else {
        showToast({ type: 'error', title: 'Delete failed', message: 'Could not delete quiz submission.' });
      }
    } catch {
      showToast({ type: 'error', title: 'Delete failed', message: 'Could not delete quiz submission.' });
    } finally {
      setDeletingAttemptId(null);
    }
  };

  const handleDeleteQuizAttempt = (quizId: number, attemptId: number, studentName: string) => {
    if (deletingAttemptId !== null) return;
    showToast({
      type: 'warning',
      title: 'Confirm submission delete',
      message: `Delete quiz submission #${attemptId} for ${studentName || 'this student'}?`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      onConfirm: () => void executeDeleteQuizAttempt(quizId, attemptId),
    });
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [quizList, courseList] = await Promise.all([
        api.getQuizzes({ throwOnError: true }),
        api.getCourses(),
      ]);
      const mapped = quizList.map((q: any) => ({
        id: q.id,
        course_id: q.course?.id || q.course_id || q.course || 0,
        course_title: q.course?.title || q.course_title || 'General Curriculum',
        title: q.title || 'Untitled Assessment',
        description: q.description || '',
        total_marks: Number(q.total_marks) || 0,
        pass_percentage: Number(q.pass_percentage) || 0,
        duration_minutes: Number(q.duration_minutes) || 0,
        attempts_allowed: Number(q.attempts_allowed) || 1,
        questions: Array.isArray(q.questions) ? q.questions : [],
      }));
      setQuizzes(mapped);
      setCourses(courseList);
      if (courseList.length > 0 && quizCourseId === undefined) {
        setQuizCourseId(courseList[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!selectedQuiz) {
      setQuizAttempts([]);
      return;
    }
    let cancelled = false;
    setLoadingAttempts(true);
    api.getQuizAttempts(selectedQuiz.id).then((list) => {
      if (!cancelled) setQuizAttempts(list);
    }).finally(() => {
      if (!cancelled) setLoadingAttempts(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedQuiz]);

  useEscapeKey(Boolean(selectedQuiz || showQuizModal || deletingQuiz || activeQuizForQuestions), () => {
    if (savingQuiz || isDeleting || isSavingQuestions) return;
    setSelectedQuiz(null);
    setShowQuizModal(false);
    setDeletingQuiz(null);
    setActiveQuizForQuestions(null);
  });

  const previewModalRef = useFocusTrap<HTMLDivElement>(Boolean(selectedQuiz));
  const questionModalRef = useFocusTrap<HTMLDivElement>(Boolean(activeQuizForQuestions));
  const quizModalRef = useFocusTrap<HTMLDivElement>(showQuizModal);
  const deleteModalRef = useFocusTrap<HTMLDivElement>(Boolean(deletingQuiz));

  const openCreateQuizModal = () => {
    setEditingQuiz(null);
    setQuizCourseId(courses[0]?.id);
    setQuizTitle('');
    setQuizDescription('');
    setQuizPassPct(70);
    setQuizDurationMins(30);
    setQuizFormError(null);
    setShowQuizModal(true);
  };

  const openEditQuizModal = (quiz: Quiz) => {
    setEditingQuiz(quiz);
    setQuizCourseId(quiz.course_id || courses[0]?.id);
    setQuizTitle(quiz.title || '');
    setQuizDescription(quiz.description || '');
    setQuizPassPct(quiz.pass_percentage || 70);
    setQuizDurationMins(quiz.duration_minutes || 30);
    setQuizFormError(null);
    setShowQuizModal(true);
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuizFormError(null);
    if (!quizTitle.trim()) {
      setQuizFormError('Please enter an assessment title.');
      return;
    }
    const targetCourseId = quizCourseId || courses[0]?.id;
    if (!targetCourseId) {
      setQuizFormError('Please select a course first.');
      return;
    }

    setSavingQuiz(true);
    try {
      const payload = {
        course: targetCourseId,
        course_id: targetCourseId,
        title: quizTitle.trim(),
        description: quizDescription.trim(),
        total_marks: editingQuiz?.total_marks || 100,
        pass_percentage: Number(quizPassPct) || 70,
        duration_minutes: Number(quizDurationMins) || 30,
        attempts_allowed: editingQuiz?.attempts_allowed || 3,
      };

      if (editingQuiz) {
        const updated = await api.updateQuiz(editingQuiz.id, payload);
        if (!updated) {
          setQuizFormError('Failed to update quiz.');
          return;
        }
        await loadData();
        setShowQuizModal(false);
        setEditingQuiz(null);
      } else {
        const created = await api.createQuiz(payload);
        if (!created) {
          setQuizFormError('Failed to create quiz. Please verify all fields.');
          return;
        }
        await loadData();
        setShowQuizModal(false);
        handleOpenQuestionManager(created);
      }
    } catch (err: any) {
      setQuizFormError(err?.response?.data?.detail || 'Failed to save assessment.');
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleDeleteQuiz = async () => {
    if (!deletingQuiz) return;
    setIsDeleting(true);
    try {
      const ok = await api.deleteQuiz(deletingQuiz.id);
      if (ok) {
        setQuizzes((prev) => prev.filter((q) => q.id !== deletingQuiz.id));
        setDeletingQuiz(null);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenQuestionManager = (quiz: Quiz) => {
    setActiveQuizForQuestions(quiz);
    setUploadFile(null);
    setUploadError(null);
    setUploadSuccessMessage(null);

    if (quiz.questions && quiz.questions.length > 0) {
      const mapped: ParsedQuestion[] = quiz.questions.map((q) => ({
        question_text: q.question_text,
        question_type: (q.question_type as any) || 'mcq',
        marks: Number(q.marks) || 1,
        explanation: q.explanation || '',
        options: (q.options || []).map((o, idx) => ({
          char: String.fromCharCode(65 + idx),
          option_text: o.option_text,
          is_correct: Boolean(o.is_correct),
        })),
      }));
      setParsedQuestions(mapped);
      setActiveEditorTab('manual');
    } else {
      setParsedQuestions([]);
      setActiveEditorTab('upload');
    }
  };

  const handleFileSelect = (file: File) => {
    setUploadFile(file);
    setUploadError(null);
    setUploadSuccessMessage(null);
  };

  const handleParseDocument = async () => {
    if (!uploadFile) {
      setUploadError('Please select a Word (.docx) or PDF (.pdf) file first.');
      return;
    }

    try {
      setIsParsing(true);
      setUploadError(null);
      const res = await api.parseQuizQuestionsDocument(uploadFile);
      if (res.error) {
        setUploadError(res.error);
      } else if (res.questions && res.questions.length > 0) {
        setParsedQuestions(res.questions);
        setActiveEditorTab('manual');
        setUploadSuccessMessage(
          `Successfully extracted ${res.questions.length} questions from ${uploadFile.name}. Review and edit them below before saving.`
        );
      } else {
        setUploadError(
          'No questions could be identified in the file. Please verify the document matches the sample template format.'
        );
      }
    } catch (err: any) {
      setUploadError('Parsing failed: ' + (err?.message || 'Server error'));
    } finally {
      setIsParsing(false);
    }
  };

  const handleDirectUploadAndSave = async () => {
    if (!uploadFile || !activeQuizForQuestions) {
      setUploadError('Please choose a Word or PDF file to upload.');
      return;
    }

    try {
      setIsSavingQuestions(true);
      setUploadError(null);
      const res = await api.uploadQuizQuestions(
        activeQuizForQuestions.id,
        uploadFile,
        replaceExisting
      );
      if (res.success) {
        setUploadSuccessMessage(
          res.message || 'Questions uploaded and saved to assessment bank successfully!'
        );
        if (res.quiz) {
          setActiveQuizForQuestions(res.quiz);
        }
        await loadData();
      } else {
        setUploadError(res.error || 'Failed to upload questions.');
      }
    } catch (err: any) {
      setUploadError('Upload failed: ' + (err?.message || 'Server error'));
    } finally {
      setIsSavingQuestions(false);
    }
  };

  const handleSaveQuestionsList = async () => {
    if (!activeQuizForQuestions) return;
    if (parsedQuestions.length === 0) {
      setUploadError('Cannot save an empty question bank. Please add at least 1 question.');
      return;
    }

    try {
      setIsSavingQuestions(true);
      setUploadError(null);
      const res = await api.batchSaveQuizQuestions(
        activeQuizForQuestions.id,
        parsedQuestions,
        replaceExisting
      );
      if (res.success) {
        setUploadSuccessMessage(
          res.message || `Saved ${parsedQuestions.length} questions to ${activeQuizForQuestions.title}!`
        );
        if (res.quiz) {
          setActiveQuizForQuestions(res.quiz);
        }
        await loadData();
      } else {
        setUploadError(res.error || 'Failed to save questions.');
      }
    } catch (err: any) {
      setUploadError('Save failed: ' + (err?.message || 'Server error'));
    } finally {
      setIsSavingQuestions(false);
    }
  };

  const handleDownloadTemplate = async (format: 'docx' | 'txt') => {
    try {
      const blob = await api.downloadQuizTemplate(format);
      if (blob) {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `assessment_question_template.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      showToast({ type: 'error', title: 'Download failed', message: 'Could not download template: ' + String(err) });
    }
  };

  const handleAddManualQuestion = () => {
    const newQ: ParsedQuestion = {
      question_text: '',
      question_type: 'mcq',
      marks: 25,
      explanation: '',
      options: [
        { char: 'A', option_text: '', is_correct: true },
        { char: 'B', option_text: '', is_correct: false },
        { char: 'C', option_text: '', is_correct: false },
        { char: 'D', option_text: '', is_correct: false },
      ],
    };
    setParsedQuestions([...parsedQuestions, newQ]);
  };

  const handleRemoveQuestion = (idx: number) => {
    setParsedQuestions(parsedQuestions.filter((_, i) => i !== idx));
  };

  const handleToggleCorrectOption = (qIdx: number, optIdx: number) => {
    setParsedQuestions((prev) => {
      const copy = [...prev];
      const targetQ = { ...copy[qIdx] };
      const opts = targetQ.options.map((opt, i) => ({
        ...opt,
        is_correct:
          targetQ.question_type === 'multiple_select'
            ? i === optIdx
              ? !opt.is_correct
              : opt.is_correct
            : i === optIdx,
      }));
      targetQ.options = opts;
      copy[qIdx] = targetQ;
      return copy;
    });
  };

  const filtered = quizzes.filter(
    (q) =>
      (q.title || '').toLowerCase().includes(search.toLowerCase()) ||
      (q.course_title && q.course_title.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6 pb-12">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      {/* Header */}
      <header className="flex flex-col gap-3 pt-1 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="mb-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#08683a]">
            <span aria-hidden="true" className="inline-block h-3.5 w-1 rounded-full bg-[#0a6d3e]" />
            <span>Question bank</span>
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-[30px] sm:leading-tight">
            Quizzes &amp; assessment bank
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600 sm:text-sm">
            Create assessments, upload Word/PDF question banks, and review passing thresholds.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:shrink-0 sm:items-center">
          <button
            type="button"
            onClick={() => handleDownloadTemplate('docx')}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-emerald-200/90 bg-[#f4faf6] px-3.5 text-xs font-bold text-[#075832] shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer sm:px-4"
          >
            <Download className="h-3.5 w-3.5 shrink-0 text-[#0c7a45]" aria-hidden="true" />
            <span className="truncate">Word template</span>
          </button>

          <button
            type="button"
            onClick={openCreateQuizModal}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#0c7a45] via-[#08663a] to-[#044f2b] px-4 text-xs font-bold text-white shadow-[0_4px_12px_-3px_rgba(4,79,43,0.45)] transition hover:from-[#0e8a4e] hover:to-[#066035] cursor-pointer sm:px-5"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Create assessment</span>
          </button>
        </div>
      </header>

      {/* Wavy KPI Summary Cards */}
      <div aria-label="Assessment metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div
          className="relative flex min-h-[100px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-emerald-100/90 px-4 py-3.5 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.14)]"
          style={{ background: 'linear-gradient(135deg, #f3fcf7 0%, #ffffff 55%, #dff6e8 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C65 78, 120 26, 220 12 L220 90 Z" fill="#9de5be" opacity="0.45" />
            <path d="M45 90 C105 70, 155 42, 220 38 L220 90 Z" fill="#5bd193" opacity="0.32" />
          </svg>
          <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100/90 text-[#0c9452] shadow-inner">
            <HelpCircle aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Quizzes</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight text-slate-950">{loading ? '—' : quizzes.length}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">Assessment bank</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        <div
          className="relative flex min-h-[100px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-sky-100/90 px-4 py-3.5 shadow-[0_4px_16px_-6px_rgba(12,123,212,0.14)]"
          style={{ background: 'linear-gradient(135deg, #f0f8ff 0%, #ffffff 52%, #d4efee 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C65 74, 128 28, 220 14 L220 90 Z" fill="#8ad4df" opacity="0.44" />
            <path d="M50 90 C115 68, 162 44, 220 40 L220 90 Z" fill="#52b8d8" opacity="0.28" />
          </svg>
          <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-100/95 text-[#0c78d1] shadow-inner">
            <FileText aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Questions</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight text-slate-950">{loading ? '—' : quizzes.reduce((sum, q) => sum + (q.questions?.length || 0), 0)}</p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">Across all quizzes</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        <div
          className="relative flex min-h-[100px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-emerald-200/80 px-4 py-3.5 shadow-[0_4px_16px_-6px_rgba(4,79,43,0.16)]"
          style={{ background: 'linear-gradient(135deg, #ecfbf1 0%, #f8fef9 48%, #c9efd2 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-44">
            <path d="M0 90 C60 66, 125 22, 220 10 L220 90 Z" fill="#84dd9b" opacity="0.48" />
            <path d="M50 90 C110 64, 160 40, 220 34 L220 90 Z" fill="#46c26e" opacity="0.28" />
          </svg>
          <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100/95 text-[#08683a] shadow-inner">
            <CheckCircle aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Avg Pass Score</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight text-slate-950">
              {loading ? '—' : (quizzes.length ? Math.round(quizzes.reduce((sum, q) => sum + (q.pass_percentage || 0), 0) / quizzes.length) + '%' : '—')}
            </p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">Passing threshold</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-200/80 bg-white/90 text-[#08683a] shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>

        <div
          className="relative flex min-h-[100px] min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border border-amber-100/90 px-4 py-3.5 shadow-[0_4px_16px_-6px_rgba(180,83,9,0.12)]"
          style={{ background: 'linear-gradient(135deg, #fffdf5 0%, #ffffff 55%, #fef1d3 100%)' }}
        >
          <svg aria-hidden="true" viewBox="0 0 220 90" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 right-0 h-16 w-40">
            <path d="M0 90 C70 72, 130 34, 220 18 L220 90 Z" fill="#fcd34d" opacity="0.34" />
            <path d="M55 90 C115 68, 165 44, 220 42 L220 90 Z" fill="#f59e0b" opacity="0.2" />
          </svg>
          <span className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100/90 text-amber-700 shadow-inner">
            <BookOpen aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="relative z-10 min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-800">Questions / Quiz</p>
            <p className="mt-0.5 text-2xl font-extrabold leading-tight text-amber-700">
              {loading ? '—' : (quizzes.length ? (quizzes.reduce((sum, q) => sum + (q.questions?.length || 0), 0) / quizzes.length).toFixed(1) : '—')}
            </p>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">Average bank size</p>
          </div>
          <span aria-hidden="true" className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-200/80 bg-white/90 text-amber-700 shadow-2xs">
            <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </div>

      {/* Search */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-emerald-100/90 bg-white p-3.5 shadow-[0_4px_16px_-8px_rgba(4,79,43,0.12)] sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="relative w-full sm:w-80">
          <input
            aria-label="Search quizzes by title or course"
            type="search"
            placeholder="Search quizzes by title or course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-10 w-full rounded-xl border border-emerald-100 bg-[#f7fbf9] pl-9 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0a6d3e] focus:bg-white focus:ring-2 focus:ring-[#0a6d3e]/15"
          />
          <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0c7a45]/70" />
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-emerald-200/80 bg-emerald-50/80 px-3 py-1 text-xs font-bold text-[#08683a] sm:self-center">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          <span>{filtered.length} of {quizzes.length} assessments</span>
        </span>
      </div>

      {/* Table (all screen sizes including mobile) */}
      <div className="overflow-hidden rounded-2xl border border-emerald-100/90 bg-white shadow-[0_8px_28px_-12px_rgba(4,79,43,0.16)]">
        {loading ? (
          <div className="px-6 py-10 text-center text-xs font-medium text-slate-500" role="status">
            Loading quizzes from database...
          </div>
        ) : filtered.length === 0 ? (
          <div className="space-y-3 px-6 py-10 text-center text-xs text-slate-500">
            <p>No quizzes found.</p>
            <button
              type="button"
              onClick={openCreateQuizModal}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0c7a45] to-[#044f2b] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:from-[#0e8a4e] hover:to-[#066035] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Create First Assessment</span>
            </button>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between border-b border-emerald-100 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-semibold text-[#08683a] lg:hidden">
              <span>Swipe horizontally to view all columns</span>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
            </div>

            <div className="overflow-x-auto overscroll-x-contain">
              <table className="w-full min-w-[920px] text-left text-xs">
                <thead className="border-b border-emerald-200/80 bg-gradient-to-r from-[#e7f6ee] via-[#f1fbf5] to-[#e1f3e9] text-[10.5px] font-extrabold uppercase tracking-[0.09em] text-[#075832]">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                      <span className="inline-flex items-center gap-1.5">
                        <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                        <span>Quiz Assessment</span>
                      </span>
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                        <span>Course Program</span>
                      </span>
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Questions</th>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock aria-hidden="true" className="h-3.5 w-3.5 text-[#0c7a45]/75" />
                        <span>Duration</span>
                      </span>
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5 sm:px-5">Pass Score</th>
                    <th className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                      <span className="inline-flex items-center justify-end gap-1.5">
                        <SlidersHorizontal aria-hidden="true" className="h-3 w-3 text-[#0c7a45]/75" />
                        <span>Actions</span>
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100/70 font-medium text-slate-700">
                  {filtered.map((quiz) => {
                    const isExpanded = expandedQuizId === quiz.id;
                    const rowAttempts = inlineAttempts[quiz.id] || [];
                    return (
                    <React.Fragment key={quiz.id}>
                    <tr className={`align-middle transition-colors ${isExpanded ? 'bg-[#eaf8f0]' : 'odd:bg-white even:bg-[#fafdfb] hover:bg-[#eef9f2]'}`}>
                      <td className="px-4 py-3.5 sm:px-5">
                        <p className="font-bold text-slate-900">{quiz.title}</p>
                        {quiz.description && (
                          <p className="mt-0.5 line-clamp-1 max-w-xs text-[11px] font-normal text-slate-500">
                            {quiz.description}
                          </p>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                        <span className="inline-flex rounded-full border border-emerald-200/70 bg-emerald-50/70 px-2.5 py-1 text-[10px] font-bold text-[#075832]">
                          {quiz.course_title || 'General Curriculum'}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                        <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-bold text-slate-700">
                          {(quiz.questions || []).length} items ({quiz.total_marks || 0} marks)
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600 sm:px-5">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {quiz.duration_minutes || 0} min
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 font-extrabold text-emerald-700 sm:px-5">
                        {quiz.pass_percentage}%
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right sm:px-5">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenQuestionManager(quiz)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-full bg-gradient-to-r from-[#0c7a45] to-[#055830] px-3 text-[10px] font-bold text-white shadow-xs transition hover:from-[#0e8a4e] hover:to-[#066638] cursor-pointer"
                            title="Upload / Edit Questions"
                          >
                            <Upload className="h-3 w-3" />
                            <span>Questions</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setInspectTab('questions');
                              setSelectedQuiz(quiz);
                            }}
                            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-[10px] font-bold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#08683a] cursor-pointer"
                            title="Inspect Question Bank"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Inspect</span>
                          </button>

                          <button
                            type="button"
                            onClick={async () => {
                              if (isExpanded) {
                                setExpandedQuizId(null);
                                return;
                              }
                              setExpandedQuizId(quiz.id);
                              if (!inlineAttempts[quiz.id]) {
                                setLoadingInlineId(quiz.id);
                                const list = await api.getQuizAttempts(quiz.id);
                                setInlineAttempts((prev) => ({ ...prev, [quiz.id]: list }));
                                setLoadingInlineId(null);
                              }
                            }}
                            className="inline-flex min-h-8 items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-3 text-[10px] font-bold text-[#075832] transition hover:bg-emerald-100 cursor-pointer"
                            title="View Submitted Students"
                          >
                            <span>Submissions ({(quiz as any).attempts_count ?? 0})</span>
                            {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditQuizModal(quiz)}
                            aria-label={`Edit settings for ${quiz.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-[#08683a] cursor-pointer"
                            title="Edit Quiz Settings"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingQuiz(quiz)}
                            aria-label={`Delete quiz ${quiz.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                            title="Delete Quiz"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr>
                        <td colSpan={6} className="border-t border-emerald-100 bg-[#f4faf6] px-4 py-4 sm:px-5">
                          {loadingInlineId === quiz.id ? (
                            <p className="py-4 text-center text-xs text-slate-500">Loading submitted students...</p>
                          ) : rowAttempts.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-emerald-200 bg-white px-4 py-5 text-center text-xs text-slate-500">
                              No students have submitted <strong>{quiz.title}</strong> yet.
                            </div>
                          ) : (
                            <div className="overflow-x-auto rounded-2xl border border-emerald-100 bg-white">
                              <table className="w-full text-left text-xs">
                                <thead className="border-b border-emerald-100 bg-emerald-50/60 text-[10px] font-bold uppercase tracking-wider text-[#075832]">
                                  <tr>
                                    <th className="px-4 py-2.5">Student</th>
                                    <th className="px-4 py-2.5">Attempt</th>
                                    <th className="px-4 py-2.5">Score</th>
                                    <th className="px-4 py-2.5">Result</th>
                                    <th className="px-4 py-2.5">Submitted</th>
                                    <th className="px-4 py-2.5 text-right">Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-emerald-100/70">
                                  {rowAttempts.map((att: any) => (
                                    <tr key={att.id} className="hover:bg-[#eef9f2]">
                                      <td className="px-4 py-2.5">
                                        <p className="font-bold text-slate-900">{att.student_name}</p>
                                        <p className="text-[11px] text-slate-500">{att.student_email}</p>
                                      </td>
                                      <td className="px-4 py-2.5 font-mono text-slate-600">#{att.attempt_number}</td>
                                      <td className="px-4 py-2.5 font-bold text-slate-900">
                                        {att.score} ({Math.round(att.percentage)}%)
                                      </td>
                                      <td className="px-4 py-2.5">
                                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${att.passed ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
                                          {att.passed ? 'Passed' : 'Failed'}
                                        </span>
                                      </td>
                                      <td className="px-4 py-2.5 text-[11px] text-slate-500">
                                        {att.submitted_at ? new Date(att.submitted_at).toLocaleString() : 'In Progress'}
                                      </td>
                                      <td className="px-4 py-2.5 text-right">
                                        <button
                                          type="button"
                                          disabled={deletingAttemptId === att.id}
                                          onClick={() => handleDeleteQuizAttempt(quiz.id, att.id, att.student_name)}
                                          title="Delete quiz submission"
                                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 transition hover:bg-rose-100 hover:text-rose-700 disabled:opacity-50 cursor-pointer"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                    </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Inspect Questions Modal */}
      {selectedQuiz && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedQuiz(null);
            }
          }}
        >
          <div
            ref={previewModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Preview quiz"
            className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-slate-100 max-h-[85vh] overflow-y-auto lms-scale-in"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedQuiz.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {(selectedQuiz.questions || []).length} Verified questions in this bank
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedQuiz;
                    setSelectedQuiz(null);
                    handleOpenQuestionManager(target);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  Edit Questions
                </button>
                <button
                  type="button"
                  aria-label="Close quiz preview"
                  onClick={() => setSelectedQuiz(null)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 border-b border-slate-100 pb-3">
              <button
                type="button"
                onClick={() => setInspectTab('questions')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  inspectTab === 'questions'
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Question Bank ({(selectedQuiz.questions || []).length})
              </button>
              <button
                type="button"
                onClick={() => setInspectTab('submissions')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  inspectTab === 'submissions'
                    ? 'bg-teal-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Submitted Students ({quizAttempts.length})
              </button>
            </div>

            {inspectTab === 'submissions' ? (
              <div className="mt-4">
                {loadingAttempts ? (
                  <p className="text-xs text-slate-500 py-8 text-center">Loading student submissions...</p>
                ) : quizAttempts.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center">No students have submitted this quiz yet.</p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">Student</th>
                          <th className="px-4 py-3">Attempt</th>
                          <th className="px-4 py-3">Score</th>
                          <th className="px-4 py-3">Result</th>
                          <th className="px-4 py-3">Submitted</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {quizAttempts.map((att) => (
                          <tr key={att.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <p className="font-bold text-slate-900">{att.student_name}</p>
                              <p className="text-[11px] text-slate-500">{att.student_email}</p>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-600">#{att.attempt_number}</td>
                            <td className="px-4 py-3 font-bold text-slate-900">
                              {att.score} ({Math.round(att.percentage)}%)
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  att.passed
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}
                              >
                                {att.passed ? 'Passed' : 'Failed'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-[11px] text-slate-500">
                              {att.submitted_at ? new Date(att.submitted_at).toLocaleString() : 'In Progress'}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                disabled={deletingAttemptId === att.id}
                                onClick={() => selectedQuiz && handleDeleteQuizAttempt(selectedQuiz.id, att.id, att.student_name)}
                                title="Delete quiz submission"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 transition hover:bg-rose-100 hover:text-rose-700 disabled:opacity-50 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : (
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
            )}
          </div>
        </div>
      )}

      {/* Upload & Manage Questions Workshop Modal */}
      {activeQuizForQuestions && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-[#071b14]/75 p-2 backdrop-blur-md sm:p-5"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingQuestions && !isParsing) {
              setActiveQuizForQuestions(null);
            }
          }}
        >
          <div
            ref={questionModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-question-manager-title"
            className="mx-auto my-2 flex max-h-[calc(100dvh-1rem)] w-full max-w-5xl lms-scale-in flex-col space-y-5 overflow-hidden rounded-[28px] border border-white/60 bg-white p-5 shadow-[0_30px_100px_rgba(0,0,0,0.35)] sm:my-4 sm:max-h-[calc(100dvh-2rem)] sm:space-y-6 sm:p-7"
          >
            <div className="-mx-5 -mt-5 flex shrink-0 items-start justify-between gap-4 border-b border-emerald-800/30 bg-[#123b2b] px-5 py-5 text-white sm:-mx-7 sm:-mt-7 sm:px-7 sm:py-6">
              <div className="space-y-1">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-emerald-300/20 bg-emerald-100/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-100">
                    {activeQuizForQuestions.course_title || 'General curriculum'}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-emerald-100/50">
                    QUIZ / {activeQuizForQuestions.id}
                  </span>
                </div>
                <h3 id="admin-question-manager-title" className="text-lg font-black tracking-tight sm:text-xl">
                  Question workshop
                </h3>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-emerald-50/65">
                  {activeQuizForQuestions.title} · Import a document or refine questions before publishing.
                </p>
              </div>

              <button
                type="button"
                disabled={isSavingQuestions || isParsing}
                onClick={() => setActiveQuizForQuestions(null)}
                aria-label="Close question workshop"
                className="shrink-0 rounded-xl border border-white/10 bg-white/5 p-2 text-emerald-50/70 transition hover:bg-white/10 hover:text-white cursor-pointer disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {uploadError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5 shrink-0">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            {uploadSuccessMessage && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5 shrink-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{uploadSuccessMessage}</span>
              </div>
            )}

            <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
              <button
                onClick={() => setActiveEditorTab('upload')}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                  activeEditorTab === 'upload'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Word / PDF File</span>
              </button>

              <button
                onClick={() => setActiveEditorTab('manual')}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                  activeEditorTab === 'manual'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Question Bank Review & Editor ({parsedQuestions.length})</span>
              </button>

              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => handleDownloadTemplate('docx')}
                  className="flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Sample .docx</span>
                </button>
              </div>
            </div>

            {activeEditorTab === 'upload' && (
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pr-1">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/20 hover:bg-emerald-50/40 rounded-3xl p-8 sm:p-10 text-center transition-all cursor-pointer space-y-3"
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                    accept=".docx,.doc,.pdf,.txt"
                    className="hidden"
                  />

                  <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-xs">
                    <FileText className="w-8 h-8" />
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      {uploadFile ? uploadFile.name : 'Click to select or drag & drop questions file'}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Supported formats: <strong className="text-slate-800">Microsoft Word (.docx, .doc)</strong>,{' '}
                      <strong className="text-slate-800">PDF (.pdf)</strong>, or plain text (.txt)
                    </p>
                    {uploadFile && (
                      <p className="text-[11px] text-emerald-700 font-bold mt-2">
                        Size: {(uploadFile.size / 1024).toFixed(1)} KB — Ready to parse!
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-3">
                  <span className="text-xs font-bold text-slate-700 block">Import Behavior</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-slate-200 cursor-pointer">
                      <input
                        type="radio"
                        name="adminReplaceStrategy"
                        checked={replaceExisting}
                        onChange={() => setReplaceExisting(true)}
                        className="accent-emerald-600 text-emerald-600"
                      />
                      <div>
                        <span className="font-bold text-slate-800 block">Replace Existing Questions</span>
                        <span className="text-[11px] text-slate-500">
                          Clears current quiz questions and replaces with new file.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-slate-200 cursor-pointer">
                      <input
                        type="radio"
                        name="adminReplaceStrategy"
                        checked={!replaceExisting}
                        onChange={() => setReplaceExisting(false)}
                        className="accent-emerald-600 text-emerald-600"
                      />
                      <div>
                        <span className="font-bold text-slate-800 block">Append to Existing Questions</span>
                        <span className="text-[11px] text-slate-500">
                          Adds the new document questions to the existing question bank.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 text-xs space-y-2">
                  <div className="flex items-center gap-2 text-amber-900 font-bold">
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    <span>Recommended Document Format Pattern</span>
                  </div>
                  <pre className="p-3 bg-white rounded-xl border border-amber-200 text-[11px] font-mono text-slate-700 overflow-x-auto leading-relaxed">
{`1. What is the primary purpose of Retrieval Augmented Generation (RAG)?
A) To replace databases with vectors
B) To ground LLM outputs in verified external knowledge
C) To train models from scratch
D) To speed up graphic rendering
Answer: B
Explanation: RAG supplements prompts with domain knowledge.
Marks: 2`}
                  </pre>
                  <p className="text-[11px] text-amber-800">
                    Tip: You can mark the correct answer with <strong className="font-mono">Answer: B</strong>, or put an asterisk <strong className="font-mono">*B)</strong> on the correct option line.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={!uploadFile || isParsing}
                    onClick={handleParseDocument}
                    className="px-5 py-2.5 rounded-xl border border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center gap-2"
                  >
                    {isParsing && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>Preview & Edit Extracted Questions</span>
                  </button>

                  <button
                    type="button"
                    disabled={!uploadFile || isSavingQuestions}
                    onClick={handleDirectUploadAndSave}
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/25 disabled:opacity-50 cursor-pointer flex items-center gap-2"
                  >
                    {isSavingQuestions && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>Upload & Save Directly to Assessment</span>
                  </button>
                </div>
              </div>
            )}

            {activeEditorTab === 'manual' && (
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
                <div className="flex items-center justify-between pb-2">
                  <div className="text-xs text-slate-600 font-semibold">
                    Total Questions: <strong className="text-emerald-700 font-bold">{parsedQuestions.length}</strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddManualQuestion}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Another Question</span>
                  </button>
                </div>

                {parsedQuestions.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                    <p>No questions currently loaded.</p>
                    <button
                      onClick={() => setActiveEditorTab('upload')}
                      className="text-emerald-700 font-bold hover:underline cursor-pointer"
                    >
                      Upload a Word (.docx) or PDF (.pdf) file
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {parsedQuestions.map((q, qIdx) => (
                      <div
                        key={qIdx}
                        className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3 relative group"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {qIdx + 1}
                          </span>

                          <div className="flex-1 space-y-1">
                            <input
                              type="text"
                              value={q.question_text}
                              onChange={(e) => {
                                const copy = [...parsedQuestions];
                                copy[qIdx].question_text = e.target.value;
                                setParsedQuestions(copy);
                              }}
                              placeholder="Question text..."
                              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                            />
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-slate-200 text-xs">
                              <span className="text-slate-400 text-[10px] font-bold">MARKS</span>
                              <input
                                type="number"
                                min={1}
                                max={100}
                                value={q.marks}
                                onChange={(e) => {
                                  const copy = [...parsedQuestions];
                                  copy[qIdx].marks = Number(e.target.value) || 1;
                                  setParsedQuestions(copy);
                                }}
                                className="w-10 text-xs font-bold text-slate-800 outline-none text-center"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveQuestion(qIdx)}
                              className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              title="Delete Question"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2 pl-9">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                            Options (Click radio to mark correct answer)
                          </span>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt, optIdx) => (
                              <div
                                key={optIdx}
                                onClick={() => handleToggleCorrectOption(qIdx, optIdx)}
                                className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition-all cursor-pointer ${
                                  opt.is_correct
                                    ? 'bg-emerald-50/80 border-emerald-400 text-emerald-900 shadow-2xs'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                <div
                                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                    opt.is_correct
                                      ? 'border-emerald-600 bg-emerald-600 text-white'
                                      : 'border-slate-300'
                                  }`}
                                >
                                  {opt.is_correct && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                </div>

                                <span className="font-mono font-bold text-xs text-slate-500 shrink-0">
                                  {opt.char || String.fromCharCode(65 + optIdx)}:
                                </span>

                                <input
                                  type="text"
                                  value={opt.option_text}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    const copy = [...parsedQuestions];
                                    copy[qIdx].options[optIdx].option_text = e.target.value;
                                    setParsedQuestions(copy);
                                  }}
                                  className="w-full bg-transparent text-xs font-medium outline-none"
                                />

                                {opt.is_correct && (
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100/70 px-1.5 py-0.5 rounded ml-auto shrink-0">
                                    Correct
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>

                          {q.explanation && (
                            <div className="pt-1">
                              <span className="text-[10px] font-bold text-slate-400">Explanation: </span>
                              <span className="text-xs text-slate-600 italic">{q.explanation}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {parsedQuestions.length > 0 && (
                  <div className="flex items-center justify-between pt-4 border-t border-slate-200 shrink-0">
                    <span className="text-xs text-slate-500 font-medium">
                      Calculated Total Marks:{' '}
                      <strong className="text-slate-800">
                        {parsedQuestions.reduce((acc, q) => acc + (q.marks || 1), 0)} pts
                      </strong>
                    </span>

                    <button
                      type="button"
                      disabled={isSavingQuestions}
                      onClick={handleSaveQuestionsList}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/25 flex items-center gap-2 cursor-pointer"
                    >
                      {isSavingQuestions ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>Save & Publish to Assessment Bank</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Quiz Modal */}
      {showQuizModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingQuiz) {
              setShowQuizModal(false);
            }
          }}
        >
          <div
            ref={quizModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={editingQuiz ? 'Edit assessment' : 'Create assessment'}
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl border border-slate-200 lms-scale-in"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {editingQuiz ? 'Edit Quiz Settings' : 'Create New Assessment'}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingQuiz
                    ? 'Update assessment title, course, duration, or pass requirement.'
                    : 'Configure assessment details, then upload or add questions.'}
                </p>
              </div>
              <button
                type="button"
                disabled={savingQuiz}
                aria-label="Close assessment modal"
                onClick={() => setShowQuizModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuiz} className="space-y-4 text-xs">
              {quizFormError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{quizFormError}</span>
                </div>
              )}

              {courses.length > 0 && (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Course Program</label>
                  <select
                    value={quizCourseId ?? ''}
                    onChange={(e) => setQuizCourseId(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-medium outline-none focus:border-emerald-500 focus:bg-white"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Assessment Title</label>
                <input
                  type="text"
                  required
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="e.g. Module 1 Knowledge Check"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 outline-none focus:border-emerald-500 focus:bg-white font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  value={quizDescription}
                  onChange={(e) => setQuizDescription(e.target.value)}
                  placeholder="What should learners demonstrate in this assessment?"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 outline-none focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Pass Percentage (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={quizPassPct}
                    onChange={(e) => setQuizPassPct(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-bold outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Duration (Minutes)</label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={quizDurationMins}
                    onChange={(e) => setQuizDurationMins(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-bold outline-none focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowQuizModal(false)}
                  className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingQuiz}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-200 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingQuiz ? 'Saving...' : editingQuiz ? 'Save Changes' : 'Create & Add Questions'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Quiz Modal */}
      {deletingQuiz && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isDeleting) {
              setDeletingQuiz(null);
            }
          }}
        >
          <div
            ref={deleteModalRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Delete assessment"
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 lms-scale-in"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-lg font-black text-slate-900">Delete Assessment?</h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to permanently delete{' '}
                <strong className="text-slate-800">"{deletingQuiz.title}"</strong> and all its questions?
              </p>
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingQuiz(null)}
                disabled={isDeleting}
                className="w-1/2 py-2.5 rounded-xl text-slate-600 font-bold hover:bg-slate-100 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteQuiz}
                disabled={isDeleting}
                className="w-1/2 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-200 disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
