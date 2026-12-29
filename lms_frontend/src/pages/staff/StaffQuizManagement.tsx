import React, { useEffect, useState, useRef } from 'react';
import { 
  HelpCircle, 
  Plus, 
  Trash2, 
  Edit2, 
  CheckCircle2, 
  Clock, 
  Award, 
  ArrowRight,
  BookOpen,
  Upload,
  FileText,
  File,
  Download,
  AlertCircle,
  X,
  RefreshCw,
  Check,
  CheckSquare,
  Save,
  Layers,
  Sparkles,
  Search,
  ExternalLink,
  Eye,
  Lock
} from 'lucide-react';
import { api } from '../../services/api';
import { Quiz, Course } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { AdminToast, AdminToastMessage } from '../../components/admin/AdminToast';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useEscapeKey } from '../../hooks/useEscapeKey';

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

export const StaffQuizManagement: React.FC = () => {
  const { user, role } = useAuth();
  const isAdmin = role === 'admin' || Boolean(user?.is_superuser);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>(undefined);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<AdminToastMessage | null>(null);
  const [createQuizError, setCreateQuizError] = useState<string | null>(null);

  // Create Quiz Form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [passPercentage, setPassPercentage] = useState(70);
  const [durationMinutes, setDurationMinutes] = useState(30);

  // Upload & Manage Questions Modal
  const [activeQuizForQuestions, setActiveQuizForQuestions] = useState<Quiz | null>(null);
  const [viewerTab, setViewerTab] = useState<'questions' | 'submissions'>('questions');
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
  const [isSaving, setIsSaving] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState<string | null>(null);
  const [parsedQuestions, setParsedQuestions] = useState<ParsedQuestion[]>([]);
  const [activeEditorTab, setActiveEditorTab] = useState<'upload' | 'manual'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isViewerModalOpen = Boolean(activeQuizForQuestions && !isAdmin);
  const isWorkshopModalOpen = Boolean(isAdmin && activeQuizForQuestions);
  const isCreateOpen = Boolean(isAdmin && isCreateModalOpen);

  const viewerModalRef = useFocusTrap(isViewerModalOpen);
  const workshopModalRef = useFocusTrap(isWorkshopModalOpen);
  const createModalRef = useFocusTrap(isCreateOpen);

  useEscapeKey(isViewerModalOpen || isWorkshopModalOpen, () => setActiveQuizForQuestions(null));
  useEscapeKey(isCreateOpen, () => setIsCreateModalOpen(false));

  const loadData = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const [qList, cList] = await Promise.all([
        api.getQuizzes({ throwOnError: true }),
        api.getCourses(),
      ]);
      setQuizzes(qList);
      setCourses(cList);
      if (cList.length > 0 && selectedCourseId === undefined) {
        setSelectedCourseId(cList[0].id);
      }
    } catch (err: any) {
      console.error('Failed to load quizzes:', err);
      setLoadError(err?.message || 'Failed to load quizzes and courses. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const matchedCourse = courses.find(c => c.id === selectedCourseId) || courses[0];

    setCreateQuizError(null);
    try {
      const payload: Partial<Quiz> = {
        course_id: matchedCourse?.id || 0,
        title: title.trim(),
        description: description.trim(),
        total_marks: 100,
        pass_percentage: passPercentage,
        duration_minutes: durationMinutes,
        attempts_allowed: 3,
      };

      const created = await api.createQuiz(payload);
      if (created) {
        // Open question upload directly for the new quiz
        await loadData();
        setActiveQuizForQuestions(created);
      } else {
        // Fallback local state
        const localQuiz: Quiz = {
          id: Date.now(),
          course_id: matchedCourse?.id || 0,
          course_title: matchedCourse?.title || 'General Curriculum',
          title: title.trim(),
          description: description.trim(),
          total_marks: 100,
          pass_percentage: passPercentage,
          duration_minutes: durationMinutes,
          attempts_allowed: 3,
          questions: [],
        };
        setQuizzes([localQuiz, ...quizzes]);
        setActiveQuizForQuestions(localQuiz);
      }

      setTitle('');
      setDescription('');
      setIsCreateModalOpen(false);
    } catch (err: any) {
      const msg = 'Failed to create quiz: ' + (err?.message || 'Unknown error');
      setCreateQuizError(msg);
      setToast({ type: 'error', title: 'Create Failed', message: msg });
    }
  };

  // Open Question Manager for existing quiz
  const handleOpenQuestionManager = (quiz: Quiz, initialTab: 'questions' | 'submissions' = 'questions') => {
    setActiveQuizForQuestions(quiz);
    setViewerTab(initialTab);
    setLoadingAttempts(true);
    api.getQuizAttempts(quiz.id).then(setQuizAttempts).finally(() => setLoadingAttempts(false));
    setUploadFile(null);
    setUploadError(null);
    setUploadSuccessMessage(null);
    
    // Map existing quiz questions into editable list if available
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

  // Parse Document (Word / PDF / Text)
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
        setUploadSuccessMessage(`Successfully extracted ${res.questions.length} questions from ${uploadFile.name}. Review and edit them below before saving.`);
      } else {
        setUploadError('No questions could be identified in the file. Please verify the document matches the sample template format.');
      }
    } catch (err: any) {
      setUploadError('Parsing failed: ' + (err?.message || 'Server error'));
    } finally {
      setIsParsing(false);
    }
  };

  // Direct Upload and Save
  const handleDirectUploadAndSave = async () => {
    if (!uploadFile || !activeQuizForQuestions) {
      setUploadError('Please choose a Word or PDF file to upload.');
      return;
    }

    try {
      setIsSaving(true);
      setUploadError(null);
      const res = await api.uploadQuizQuestions(activeQuizForQuestions.id, uploadFile, replaceExisting);
      if (res.success) {
        setUploadSuccessMessage(res.message || 'Questions uploaded and saved to assessment bank successfully!');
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
      setIsSaving(false);
    }
  };

  // Save reviewed questions from manual list
  const handleSaveQuestionsList = async () => {
    if (!activeQuizForQuestions) return;
    if (parsedQuestions.length === 0) {
      setUploadError('Cannot save an empty question bank. Please add at least 1 question.');
      return;
    }

    try {
      setIsSaving(true);
      setUploadError(null);
      const res = await api.batchSaveQuizQuestions(activeQuizForQuestions.id, parsedQuestions, replaceExisting);
      if (res.success) {
        setUploadSuccessMessage(res.message || `Saved ${parsedQuestions.length} questions to ${activeQuizForQuestions.title}!`);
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
      setIsSaving(false);
    }
  };

  // Download Sample Template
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
    } catch (err: any) {
      setToast({
        type: 'error',
        title: 'Template Download Failed',
        message: 'Could not download template: ' + (err?.message || String(err)),
      });
    }
  };

  // Question editing helpers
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
      ]
    };
    setParsedQuestions([...parsedQuestions, newQ]);
  };

  const handleRemoveQuestion = (idx: number) => {
    setParsedQuestions(parsedQuestions.filter((_, i) => i !== idx));
  };

  const handleToggleCorrectOption = (qIdx: number, optIdx: number) => {
    setParsedQuestions(prev => {
      const copy = [...prev];
      const targetQ = { ...copy[qIdx] };
      const opts = targetQ.options.map((opt, i) => ({
        ...opt,
        is_correct: targetQ.question_type === 'multiple_select' 
          ? (i === optIdx ? !opt.is_correct : opt.is_correct)
          : i === optIdx
      }));
      targetQ.options = opts;
      copy[qIdx] = targetQ;
      return copy;
    });
  };

  const filteredQuizzes = quizzes.filter(q => 
    (q.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (q.course_title || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalQuestionsInBank = quizzes.reduce((sum, q) => sum + (q.questions?.length || 0), 0);
  const readyQuizzesCount = quizzes.filter(q => (q.questions?.length || 0) > 0).length;

  return (
    <div className=" space-y-7 pb-16 font-sans">
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />
      
      <section className="relative isolate overflow-hidden rounded-[30px] bg-[#102e24] px-5 py-6 text-white shadow-xl shadow-emerald-950/10 sm:px-8 sm:py-8">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_82%_15%,rgba(74,222,128,0.22),transparent_38%),radial-gradient(ellipse_at_8%_100%,rgba(132,204,22,0.12),transparent_34%)]" />
        <div className="absolute -right-10 top-1/2 hidden h-64 w-64 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
        <div className="absolute -right-1 top-1/2 hidden h-44 w-44 -translate-y-1/2 rounded-full border border-emerald-200/10 lg:block" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-100/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-emerald-100">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-300 shadow-[0_0_10px_rgba(190,242,100,0.9)]" />
              {isAdmin ? 'Assessment atelier' : 'Assessment Directory (View Only)'}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight">
              {isAdmin ? (
                <>Make every question<br className="hidden sm:block" /> count.</>
              ) : (
                'Course Quizzes & Question Bank'
              )}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-emerald-50/70">
              {isAdmin
                ? 'Shape clear assessments, build your question bank, and give every course a meaningful checkpoint.'
                : 'Inspect published quizzes, passing criteria, and question banks. Only Administrators can create quizzes or upload questions.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isAdmin ? (
              <>
                <button
                  onClick={() => handleDownloadTemplate('docx')}
                  className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/10"
                  title="Download Word (.docx) question format template"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-200" />
                  <span>Word Template (.docx)</span>
                </button>

                <button
                  onClick={() => {
                    setCreateQuizError(null);
                    setIsCreateModalOpen(true);
                  }}
                  className="flex items-center gap-2 rounded-xl bg-lime-300 px-5 py-3 text-xs font-black text-emerald-950 shadow-lg shadow-black/15 transition hover:bg-lime-200 active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" />
                  Create assessment
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-amber-300/30 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-100">
                <Lock className="h-3.5 w-3.5 text-amber-300" />
                <span>View Only • Admin Manages Quizzes</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 shadow-xs"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span className="font-semibold">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="rounded-xl bg-rose-600 px-3 py-1.5 font-bold text-white transition hover:bg-rose-700 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">Assessments</span>
            <BookOpen className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-black tracking-tight text-slate-900">{quizzes.length}</p>
          <span className="mt-1 block text-[11px] font-semibold text-slate-500">Across your curriculum</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">Question bank</span>
            <Layers className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-3 text-3xl font-black tracking-tight text-emerald-700">{totalQuestionsInBank}</p>
          <span className="mt-1 block text-[11px] font-semibold text-slate-500">Ready-to-use questions</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400">Document import</span>
            <FileText className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            <p className="text-sm font-black text-slate-800">Ready to parse</p>
          </div>
          <span className="mt-1 block text-[11px] font-semibold text-slate-500">Word, PDF, and text files</span>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] text-emerald-800/60">Ready to assign</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-3 text-3xl font-black tracking-tight text-emerald-800">
            {quizzes.length > 0 ? `${readyQuizzesCount}/${quizzes.length}` : '—'}
          </p>
          <span className="mt-1 block text-[11px] font-semibold text-emerald-800/70">
            {quizzes.length > 0 ? 'With questions in bank' : 'No assessments yet'}
          </span>
        </div>
      </div>

      <div className="flex flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700/50" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Find an assessment or course..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white"
          />
        </div>

        <span className="text-xs font-medium text-slate-500">
          <strong className="text-slate-900">{filteredQuizzes.length}</strong> of {quizzes.length} assessments
        </span>
      </div>

      {/* 4. Quizzes Grid */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-52 animate-pulse rounded-3xl border border-slate-200 bg-white p-6">
              <div className="h-4 w-28 rounded bg-slate-100" />
              <div className="mt-6 h-6 w-2/3 rounded bg-slate-100" />
              <div className="mt-3 h-3 w-full rounded bg-slate-100" />
              <div className="mt-2 h-3 w-4/5 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : filteredQuizzes.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
          <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
            <HelpCircle className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No quizzes found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {isAdmin
              ? 'Get started by creating your first course quiz assessment and uploading question files.'
              : 'Administrators have not published any quizzes matching your search yet.'}
          </p>
          {isAdmin && (
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/25"
            >
              <Plus className="w-4 h-4" />
              <span>Create Quiz</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredQuizzes.map((quiz) => {
            const questionCount = (quiz.questions || []).length;

            return (
              <div
                key={quiz.id}
                className="group relative flex flex-col justify-between space-y-5 overflow-hidden rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg hover:shadow-emerald-950/5 sm:p-6"
              >
                <span className="absolute bottom-0 left-0 top-0 w-1 bg-gradient-to-b from-lime-300 via-emerald-500 to-emerald-800 opacity-80 transition-all group-hover:w-1.5" />
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="max-w-[75%] truncate rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-800">
                      {quiz.course_title || 'General Curriculum'}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-slate-400">
                      QZ-{String(quiz.id).padStart(4, '0')}
                    </span>
                  </div>

                  <h3 className="text-lg font-black leading-snug tracking-tight text-slate-900 transition-colors group-hover:text-emerald-800">
                    {quiz.title}
                  </h3>
                  
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {quiz.description || 'Comprehensive assessment evaluating student domain comprehension and mastery.'}
                  </p>

                  <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <Clock className="h-3.5 w-3.5 text-emerald-700" />
                      <span>{quiz.duration_minutes} min</span>
                    </div>

                    <div className="flex items-center gap-1.5 font-semibold">
                      <Layers className="h-3.5 w-3.5 text-emerald-700" />
                      <span className={questionCount === 0 ? 'text-amber-600 font-bold' : 'font-bold text-slate-900'}>
                        {questionCount} {questionCount === 1 ? 'Question' : 'Questions'}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="font-black text-emerald-800">{quiz.pass_percentage}% to pass</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500">
                    Points <strong className="ml-1 text-slate-900">{quiz.total_marks}</strong>
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenQuestionManager(quiz, 'submissions')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 border border-teal-200 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 transition cursor-pointer"
                    >
                      <span>Submissions ({(quiz as any).attempts_count ?? 0})</span>
                    </button>
                    <button
                      onClick={() => handleOpenQuestionManager(quiz, 'questions')}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-800 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm shadow-emerald-950/10 transition hover:bg-emerald-700 active:scale-[0.98]"
                    >
                      {isAdmin ? (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload / Edit Questions</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Questions</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. QUESTION WORKSHOP (ADMIN) / QUESTION VIEWER (STAFF) */}
      {activeQuizForQuestions && !isAdmin && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#071b14]/75 p-2 backdrop-blur-md sm:p-5">
          <div
            ref={viewerModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="question-viewer-title"
            className="mx-auto my-2 flex max-h-[calc(100dvh-1rem)] w-full max-w-3xl lms-scale-in flex-col space-y-5 overflow-hidden rounded-[28px] border border-white/60 bg-white p-5 shadow-[0_30px_100px_rgba(0,0,0,0.35)] sm:my-4 sm:max-h-[calc(100dvh-2rem)] sm:space-y-6 sm:p-7"
          >
            <div className="-mx-5 -mt-5 flex shrink-0 items-start justify-between gap-4 border-b border-emerald-800/30 bg-[#123b2b] px-5 py-5 text-white sm:-mx-7 sm:-mt-7 sm:px-7 sm:py-6">
              <div className="space-y-1">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-emerald-300/20 bg-emerald-100/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-100">
                    {activeQuizForQuestions.course_title || 'General curriculum'}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-100">
                    <Lock className="h-3 w-3" />
                    <span>View Only</span>
                  </span>
                </div>
                <h3 id="question-viewer-title" className="text-lg font-black tracking-tight sm:text-xl">
                  {activeQuizForQuestions.title}
                </h3>
                <p className="mt-1 text-xs text-emerald-50/70">
                  {(activeQuizForQuestions.questions || []).length} questions · {activeQuizForQuestions.duration_minutes} min · {activeQuizForQuestions.pass_percentage}% pass mark
                </p>
              </div>

              <button
                onClick={() => setActiveQuizForQuestions(null)}
                aria-label="Close question viewer"
                className="shrink-0 rounded-xl border border-white/10 bg-white/5 p-2 text-emerald-50/70 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2 border-b border-slate-100 pb-3">
              <button
                type="button"
                onClick={() => setViewerTab('questions')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  viewerTab === 'questions'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Question Bank ({(activeQuizForQuestions.questions || []).length})
              </button>
              <button
                type="button"
                onClick={() => setViewerTab('submissions')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  viewerTab === 'submissions'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Submitted Students ({quizAttempts.length})
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
              {viewerTab === 'submissions' ? (
                loadingAttempts ? (
                  <p className="py-10 text-center text-xs text-slate-500">Loading student submissions...</p>
                ) : quizAttempts.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                    No students have submitted this quiz yet.
                  </div>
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
                )
              ) : (activeQuizForQuestions.questions || []).length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  No questions have been uploaded by an Administrator yet.
                </div>
              ) : (
                (activeQuizForQuestions.questions || []).map((q, idx) => (
                  <div key={q.id || idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-bold text-slate-900 text-xs">
                        Question {idx + 1}: {q.question_text}
                      </p>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                        {q.marks} Marks
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {(q.options || []).map((opt, optIdx) => (
                        <div
                          key={opt.id || optIdx}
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

      {isAdmin && activeQuizForQuestions && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#071b14]/75 p-2 backdrop-blur-md sm:p-5">
          <div
            ref={workshopModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="question-manager-title"
            className="mx-auto my-2 flex max-h-[calc(100dvh-1rem)] w-full max-w-5xl lms-scale-in flex-col space-y-5 overflow-hidden rounded-[28px] border border-white/60 bg-white p-5 shadow-[0_30px_100px_rgba(0,0,0,0.35)] sm:my-4 sm:max-h-[calc(100dvh-2rem)] sm:space-y-6 sm:p-7"
          >
            
            {/* Modal Header */}
            <div className="-mx-5 -mt-5 flex shrink-0 items-start justify-between gap-4 border-b border-emerald-800/30 bg-[#123b2b] px-5 py-5 text-white sm:-mx-7 sm:-mt-7 sm:px-7 sm:py-6">
              <div className="space-y-1">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-emerald-300/20 bg-emerald-100/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-emerald-100">
                    {activeQuizForQuestions.course_title || 'General curriculum'}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-emerald-100/50">QUIZ / {activeQuizForQuestions.id}</span>
                </div>
                <h3 id="question-manager-title" className="text-lg font-black tracking-tight sm:text-xl">
                  Question workshop
                </h3>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-emerald-50/65">
                  {activeQuizForQuestions.title} · Import a document or refine questions before publishing.
                </p>
              </div>

              <button
                onClick={() => setActiveQuizForQuestions(null)}
                aria-label="Close question workshop"
                className="shrink-0 rounded-xl border border-white/10 bg-white/5 p-2 text-emerald-50/70 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Notifications / Alerts */}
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

            {/* Workflow Mode Tabs */}
            <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-100 pb-3">
              <button
                onClick={() => setActiveEditorTab('upload')}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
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
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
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
                  className="flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Sample .docx</span>
                </button>
              </div>
            </div>

            {/* Tab 1: Upload Document */}
            {activeEditorTab === 'upload' && (
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pr-1">
                
                {/* Drag and Drop Upload Area */}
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
                      Supported formats: <strong className="text-slate-800">Microsoft Word (.docx, .doc)</strong>, <strong className="text-slate-800">PDF (.pdf)</strong>, or plain text (.txt)
                    </p>
                    {uploadFile && (
                      <p className="text-[11px] text-emerald-700 font-bold mt-2">
                        Size: {(uploadFile.size / 1024).toFixed(1)} KB — Ready to parse!
                      </p>
                    )}
                  </div>
                </div>

                {/* Import Strategy Options */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-3">
                  <span className="text-xs font-bold text-slate-700 block">Import Behavior</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-slate-200 cursor-pointer">
                      <input
                        type="radio"
                        name="replaceStrategy"
                        checked={replaceExisting}
                        onChange={() => setReplaceExisting(true)}
                        className="accent-emerald-600 text-emerald-600"
                      />
                      <div>
                        <span className="font-bold text-slate-800 block">Replace Existing Questions</span>
                        <span className="text-[11px] text-slate-500">Clears current quiz questions and replaces with new file.</span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-slate-200 cursor-pointer">
                      <input
                        type="radio"
                        name="replaceStrategy"
                        checked={!replaceExisting}
                        onChange={() => setReplaceExisting(false)}
                        className="accent-emerald-600 text-emerald-600"
                      />
                      <div>
                        <span className="font-bold text-slate-800 block">Append to Existing Questions</span>
                        <span className="text-[11px] text-slate-500">Adds the new document questions to the existing question bank.</span>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Recommended Format Guideline Card */}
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

                {/* Upload Action Buttons */}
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
                    disabled={!uploadFile || isSaving}
                    onClick={handleDirectUploadAndSave}
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/25 disabled:opacity-50 cursor-pointer flex items-center gap-2"
                  >
                    {isSaving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>Upload & Save Directly to Assessment</span>
                  </button>
                </div>
              </div>
            )}

            {/* Tab 2: Manual / Parsed Questions Editor */}
            {activeEditorTab === 'manual' && (
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
                <div className="flex items-center justify-between pb-2">
                  <div className="text-xs text-slate-600 font-semibold">
                    Total Questions: <strong className="text-emerald-700 font-bold">{parsedQuestions.length}</strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddManualQuestion}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1.5"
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
                      className="text-emerald-700 font-bold hover:underline"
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
                                max={20}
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
                              className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Delete Question"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Options List */}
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
                                <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                  opt.is_correct ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300'
                                }`}>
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

                {/* Save reviewed questions footer */}
                {parsedQuestions.length > 0 && (
                  <div className="flex items-center justify-between pt-4 border-t border-slate-200 shrink-0">
                    <span className="text-xs text-slate-500 font-medium">
                      Calculated Total Marks: <strong className="text-slate-800">{parsedQuestions.reduce((acc, q) => acc + (q.marks || 1), 0)} pts</strong>
                    </span>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleSaveQuestionsList}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/25 flex items-center gap-2 cursor-pointer"
                    >
                      {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>Save & Publish to Assessment Bank</span>
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      )}

      {/* 6. CREATE ASSESSMENT MODAL */}
      {isAdmin && isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#071b14]/75 p-3 backdrop-blur-md sm:p-5">
          <div
            ref={createModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-quiz-title"
            className="my-auto grid w-full max-w-3xl lms-scale-in grid-cols-1 overflow-hidden rounded-[28px] border border-white/60 bg-white shadow-[0_30px_100px_rgba(0,0,0,0.35)] md:grid-cols-[0.82fr_1.18fr]"
          >
            <aside className="relative isolate overflow-hidden bg-[#123b2b] p-6 text-white sm:p-8">
              <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_15%_12%,rgba(190,242,100,0.2),transparent_34%),radial-gradient(circle_at_100%_90%,rgba(16,185,129,0.25),transparent_42%)]" />
              <div className="flex h-full flex-col">
                <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200/20 bg-white/5 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-emerald-100">
                  <Sparkles className="h-3.5 w-3.5 text-lime-300" />
                  New assessment
                </span>
                <div className="my-8 md:my-auto md:py-12">
                  <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-lime-200 shadow-inner">
                    <HelpCircle className="h-7 w-7" />
                  </div>
                  <h3 id="create-quiz-title" className="text-2xl font-black leading-tight tracking-tight">
                    A thoughtful quiz starts with a clear plan.
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-emerald-50/65">
                    Set the course, name the checkpoint, and choose the pace that works for your learners.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <Clock className="mb-2 h-4 w-4 text-lime-200" />
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/55">Duration</p>
                    <p className="mt-1 text-sm font-black">{durationMinutes} min</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <Award className="mb-2 h-4 w-4 text-lime-200" />
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/55">Pass mark</p>
                    <p className="mt-1 text-sm font-black">{passPercentage}%</p>
                  </div>
                </div>
              </div>
            </aside>

            <div className="p-5 sm:p-8">
              <div className="mb-5">
                <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700">Assessment details</p>
                <p className="mt-1 text-xs text-slate-500">You can add questions right after creating the quiz.</p>
              </div>
              <form onSubmit={handleCreateQuiz} className="space-y-4 text-xs">
              {createQuizError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-rose-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span className="font-semibold leading-relaxed">{createQuizError}</span>
                </div>
              )}
              {courses.length > 0 && (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Course</label>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => setSelectedCourseId(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 font-medium outline-none transition focus:border-emerald-500 focus:bg-white"
                  >
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Assessment title</label>
                <input
                  type="text"
                  placeholder="e.g. Module 1 knowledge check"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  placeholder="What should learners demonstrate in this assessment?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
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
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 font-bold outline-none transition focus:border-emerald-500 focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Duration (Minutes)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 font-bold outline-none transition focus:border-emerald-500 focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="rounded-xl px-4 py-3 font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 font-black text-white shadow-lg shadow-emerald-950/15 transition hover:bg-emerald-700 active:scale-[0.98]"
                >
                  <Plus className="h-4 w-4" />
                  Create & add questions
                </button>
              </div>
              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
