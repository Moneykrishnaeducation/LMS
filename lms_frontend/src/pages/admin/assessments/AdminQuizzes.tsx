import { AdminMetricGrid } from '../../../components/admin';
import { BookOpen, CheckCircle, ChevronDown, ChevronRight } from 'lucide-react';
﻿import React, { useState, useEffect, useRef } from 'react';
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
import { AdminSectionHeader, AdminToast, AdminToastMessage } from '../../../components/admin';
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

  const showToast = (next: AdminToastMessage) => {
    setToast(next);
    window.setTimeout(() => setToast(null), 4000);
  };

  // Upload & Question Workshop Modal State
  const [activeQuizForQuestions, setActiveQuizForQuestions] = useState<Quiz | null>(null);
  const [expandedCourseId, setExpandedCourseId] = useState<number | null>(null);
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
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const [isSavingQuestions, setIsSavingQuestions] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState<string | null>(null);
  const [parsedQuestions, setParsedQuestions] = useState<ParsedQuestion[]>([]);
  const [activeEditorTab, setActiveEditorTab] = useState<'upload' | 'manual'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      <AdminSectionHeader
        eyebrow="Question bank"
        title="Quizzes & assessment bank"
        description="Create assessments, upload Word/PDF question banks, and review passing thresholds."
        actions={
          <>
            <button
              type="button"
              onClick={() => handleDownloadTemplate('docx')}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span>Word template (.docx)</span>
            </button>

            <button
              type="button"
              onClick={openCreateQuizModal}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create assessment</span>
            </button>
          </>
        }
      />

      <AdminMetricGrid label="Assessment metrics" metrics={[
        { label: "Quizzes", value: loading ? "—" : (quizzes.length), detail: "Assessment bank", icon: HelpCircle, tone: "teal" },
        { label: "Questions", value: loading ? "—" : (quizzes.reduce((sum, q) => sum + (q.questions?.length || 0), 0)), detail: "Across all quizzes", icon: FileText, tone: "blue" },
        { label: "Average pass score", value: loading ? "—" : (quizzes.length ? Math.round(quizzes.reduce((sum, q) => sum + (q.pass_percentage || 0), 0) / quizzes.length) + '%' : '—'), detail: "Passing threshold", icon: CheckCircle, tone: "violet" },
        { label: "Questions per quiz", value: loading ? "—" : (quizzes.length ? (quizzes.reduce((sum, q) => sum + (q.questions?.length || 0), 0) / quizzes.length).toFixed(1) : '—'), detail: "Average bank size", icon: BookOpen, tone: "amber" }
      ]} />

      {/* Search */}
      <div className="flex items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="w-full sm:w-80 relative">
          <input aria-label="Search quizzes by title or course"
            type="text"
            placeholder="Search quizzes by title or course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
        <span className="text-xs font-medium text-slate-500">
          <strong className="text-slate-900">{filtered.length}</strong> of {quizzes.length} assessments
        </span>
      </div>

      {/* Table / Mobile Cards */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="px-6 py-8 text-center text-xs text-slate-400" role="status">
            Loading quizzes from database...
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-400 space-y-3">
            <p>No quizzes found.</p>
            <button
              type="button"
              onClick={openCreateQuizModal}
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create First Assessment</span>
            </button>
          </div>
        ) : (
          <div>
            {/* Mobile & Tablet Cards */}
            <div className="space-y-3 p-3 lg:hidden">
              {filtered.map((quiz) => (
                <article
                  key={quiz.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3"
                >
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">{quiz.title}</h3>
                    {quiz.description && (
                      <p className="text-xs text-slate-500 line-clamp-2">{quiz.description}</p>
                    )}
                    <span className="inline-block rounded-lg border border-teal-100 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                      {quiz.course_title || 'General Curriculum'}
                    </span>
                  </div>

                  <dl className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs">
                    <div>
                      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Questions</dt>
                      <dd className="mt-0.5 font-bold text-slate-900">
                        {(quiz.questions || []).length} items
                      </dd>
                      <dd className="text-[10px] text-slate-500">{quiz.total_marks || 0} marks</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Duration</dt>
                      <dd className="mt-0.5 flex items-center gap-1 font-semibold text-slate-700">
                        <Clock className="h-3 w-3 text-slate-400 shrink-0" aria-hidden="true" />
                        <span>{quiz.duration_minutes || 0} min</span>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Pass score</dt>
                      <dd className="mt-0.5 font-bold text-teal-700">{quiz.pass_percentage}%</dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => handleOpenQuestionManager(quiz)}
                      aria-label={`Manage questions for ${quiz.title}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-1"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Questions</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedQuiz(quiz)}
                      aria-label={`Inspect question bank for ${quiz.title}`}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-teal-50 px-3 text-xs font-bold text-teal-800 transition-colors hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Inspect</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditQuizModal(quiz)}
                      aria-label={`Edit settings for ${quiz.title}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingQuiz(quiz)}
                      aria-label={`Delete quiz ${quiz.title}`}
                      className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-white text-rose-600 transition-colors hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop Table: Course-grouped Dropdown List */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3.5">Course Program</th>
                    <th className="px-6 py-3.5">Quizzes</th>
                    <th className="px-6 py-3.5">Total Questions</th>
                    <th className="px-6 py-3.5">Total Submissions</th>
                    <th className="px-6 py-3.5 text-right">View Quizzes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {Array.from(
                    filtered.reduce((acc, quiz) => {
                      const cid = Number(quiz.course_id || 0);
                      if (!acc.has(cid)) {
                        acc.set(cid, {
                          courseId: cid,
                          courseTitle: quiz.course_title || courses.find((c) => c.id === cid)?.title || 'General Curriculum',
                          quizzes: [],
                        });
                      }
                      acc.get(cid)!.quizzes.push(quiz);
                      return acc;
                    }, new Map<number, { courseId: number; courseTitle: string; quizzes: Quiz[] }>())
                  ).map(([cid, group]) => {
                    const isExpanded = expandedCourseId === cid;
                    const totalQ = group.quizzes.reduce((s, q) => s + (q.questions || []).length, 0);
                    const totalSubs = group.quizzes.reduce((s, q) => s + Number((q as any).attempts_count ?? 0), 0);
                    const courseObj = courses.find((c) => c.id === cid);
                    return (
                      <React.Fragment key={cid}>
                        <tr
                          onClick={() => setExpandedCourseId(isExpanded ? null : cid)}
                          className={`transition-colors cursor-pointer ${isExpanded ? 'bg-teal-50/40' : 'hover:bg-slate-50/70'}`}
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              {courseObj?.thumbnail ? (
                                <img src={courseObj.thumbnail} alt={group.courseTitle} className="h-10 w-16 shrink-0 rounded-lg border border-slate-200 object-cover" />
                              ) : (
                                <div className="flex h-10 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-400">
                                  <BookOpen className="h-4 w-4" />
                                </div>
                              )}
                              <div>
                                <p className="font-bold text-slate-900">{group.courseTitle}</p>
                                <p className="text-[11px] text-slate-400 font-normal">Click to {isExpanded ? 'collapse' : 'expand'} quizzes</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-bold text-slate-900">{group.quizzes.length} Quizzes</td>
                          <td className="px-6 py-4 text-slate-700">{totalQ} Questions</td>
                          <td className="px-6 py-4 font-bold text-teal-800">{totalSubs} Submissions</td>
                          <td className="px-6 py-4 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedCourseId(isExpanded ? null : cid);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <span>{isExpanded ? 'Hide' : `Quizzes (${group.quizzes.length})`}</span>
                              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={5} className="bg-slate-50/90 px-5 py-4 border-t border-slate-200/80">
                              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                                <table className="w-full text-left text-xs">
                                  <thead className="bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider border-b border-slate-100">
                                    <tr>
                                      <th className="px-4 py-3">Quiz Assessment</th>
                                      <th className="px-4 py-3">Questions</th>
                                      <th className="px-4 py-3">Duration</th>
                                      <th className="px-4 py-3">Pass Requirement</th>
                                      <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {group.quizzes.map((quiz) => (
                                      <tr key={quiz.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-4 py-3">
                                          <p className="font-bold text-slate-900">{quiz.title}</p>
                                          <p className="text-[11px] text-slate-400 font-normal line-clamp-1 mt-0.5">{quiz.description}</p>
                                        </td>
                                        <td className="px-4 py-3">
                                          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-bold text-[10px]">
                                            {(quiz.questions || []).length} Items ({quiz.total_marks || 0} Marks)
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 text-slate-600">
                                          <span className="flex items-center gap-1 font-semibold">
                                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                                            {quiz.duration_minutes || 0} Minutes
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 font-bold text-emerald-600">{quiz.pass_percentage}% Score</td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                          <div className="inline-flex items-center gap-1.5">
                                            <button
                                              type="button"
                                              onClick={() => handleOpenQuestionManager(quiz)}
                                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
                                              title="Upload / Edit Questions"
                                            >
                                              <Upload className="w-3.5 h-3.5" />
                                              <span>Questions</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setInspectTab('questions');
                                                setSelectedQuiz(quiz);
                                              }}
                                              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 inline-flex items-center gap-1 transition-colors cursor-pointer"
                                              title="Inspect Question Bank"
                                            >
                                              <Eye className="w-3.5 h-3.5" />
                                              <span>Inspect</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setInspectTab('submissions');
                                                setSelectedQuiz(quiz);
                                              }}
                                              className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                                              title="View Submitted Students"
                                            >
                                              <span>Submissions ({(quiz as any).attempts_count ?? 0})</span>
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => openEditQuizModal(quiz)}
                                              aria-label={`Edit settings for ${quiz.title}`}
                                              className="p-1.5 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-slate-100 transition-colors cursor-pointer"
                                              title="Edit Quiz Settings"
                                            >
                                              <Edit3 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => setDeletingQuiz(quiz)}
                                              aria-label={`Delete quiz ${quiz.title}`}
                                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                              title="Delete Quiz"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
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
