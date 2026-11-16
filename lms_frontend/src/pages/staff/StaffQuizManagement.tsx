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
  ExternalLink
} from 'lucide-react';
import { api } from '../../services/api';
import { Quiz, Course } from '../../types';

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
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | undefined>(undefined);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Create Quiz Form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [passPercentage, setPassPercentage] = useState(70);
  const [durationMinutes, setDurationMinutes] = useState(30);

  // Upload & Manage Questions Modal
  const [activeQuizForQuestions, setActiveQuizForQuestions] = useState<Quiz | null>(null);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState<string | null>(null);
  const [parsedQuestions, setParsedQuestions] = useState<ParsedQuestion[]>([]);
  const [activeEditorTab, setActiveEditorTab] = useState<'upload' | 'manual'>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [qList, cList] = await Promise.all([
        api.getQuizzes(),
        api.getCourses(),
      ]);
      setQuizzes(qList);
      setCourses(cList);
      if (cList.length > 0 && selectedCourseId === undefined) {
        setSelectedCourseId(cList[0].id);
      }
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
      alert('Failed to create quiz: ' + (err?.message || 'Unknown error'));
    }
  };

  // Open Question Manager for existing quiz
  const handleOpenQuestionManager = (quiz: Quiz) => {
    setActiveQuizForQuestions(quiz);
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
    } catch (err) {
      alert('Could not download template: ' + String(err));
    }
  };

  // Question editing helpers
  const handleAddManualQuestion = () => {
    const newQ: ParsedQuestion = {
      question_text: 'New Question: What is...',
      question_type: 'mcq',
      marks: 1,
      explanation: '',
      options: [
        { char: 'A', option_text: 'Option A statement', is_correct: true },
        { char: 'B', option_text: 'Option B statement', is_correct: false },
        { char: 'C', option_text: 'Option C statement', is_correct: false },
        { char: 'D', option_text: 'Option D statement', is_correct: false },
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

  return (
    <div className="space-y-8 max-w-[1400px] mx-auto pb-16 font-sans">
      
      {/* 1. Header Bar with Brand Green Theme */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold mb-2">
            <HelpCircle className="w-3.5 h-3.5 text-emerald-600" />
            <span>Staff Assessment Question Bank</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Quiz & Question Bank Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create automated grading evaluations, upload Word (.docx) & PDF (.pdf) question documents, and publish assessment modules for students.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          <button
            onClick={() => handleDownloadTemplate('docx')}
            className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-2 transition-all shadow-2xs"
            title="Download Word (.docx) question format template"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Word Template (.docx)</span>
          </button>

          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Quiz</span>
          </button>
        </div>
      </div>

      {/* 2. Top Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Quizzes</span>
          <p className="text-2xl font-black text-slate-900 mt-1">{quizzes.length}</p>
          <span className="text-[11px] text-emerald-700 font-semibold mt-1 block">Active curriculum exams</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Questions Bank</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">{totalQuestionsInBank}</p>
          <span className="text-[11px] text-slate-400 font-semibold mt-1 block">MCQ & True/False Items</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Doc Parser Engine</span>
          <div className="flex items-center gap-1.5 mt-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <p className="text-sm font-black text-slate-800">Word (.docx) & PDF Ready</p>
          </div>
          <span className="text-[11px] text-slate-400 font-semibold mt-1 block">Automatic option extraction</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Student Live Sync</span>
          <p className="text-2xl font-black text-slate-900 mt-1">Instant</p>
          <span className="text-[11px] text-emerald-700 font-semibold mt-1 block">Auto-reflected on student side</span>
        </div>
      </div>

      {/* 3. Search and Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div className="relative min-w-[280px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search quizzes by title or course..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
          />
        </div>

        <span className="text-xs text-slate-500 font-medium">
          Showing <strong className="text-slate-800">{filteredQuizzes.length}</strong> assessment modules
        </span>
      </div>

      {/* 4. Quizzes Grid */}
      {loading ? (
        <div className="py-20 text-center text-xs text-slate-400">Loading quiz modules from database...</div>
      ) : filteredQuizzes.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
          <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
            <HelpCircle className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No quizzes found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Get started by creating your first course quiz assessment and uploading question files.
          </p>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-600/25"
          >
            <Plus className="w-4 h-4" />
            <span>Create Quiz</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredQuizzes.map((quiz) => {
            const questionCount = (quiz.questions || []).length;

            return (
              <div
                key={quiz.id}
                className="bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-7 shadow-2xs hover:shadow-md hover:border-emerald-200 transition-all flex flex-col justify-between space-y-5 group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200/80 uppercase">
                      {quiz.course_title || 'General Curriculum'}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">
                      ID: #{quiz.id}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug">
                    {quiz.title}
                  </h3>
                  
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {quiz.description || 'Comprehensive assessment evaluating student domain comprehension and mastery.'}
                  </p>

                  <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5 font-medium">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{quiz.duration_minutes} Mins</span>
                    </div>

                    <div className="flex items-center gap-1.5 font-medium">
                      <Layers className="w-3.5 h-3.5 text-emerald-600" />
                      <span className={questionCount === 0 ? 'text-amber-600 font-bold' : 'font-bold text-slate-900'}>
                        {questionCount} {questionCount === 1 ? 'Question' : 'Questions'}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="font-bold text-emerald-700">Pass: {quiz.pass_percentage}%</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 gap-3">
                  <span className="text-xs text-slate-500 font-medium">
                    Total Marks: <strong className="text-slate-800">{quiz.total_marks} pts</strong>
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenQuestionManager(quiz)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200/80 hover:border-emerald-600 font-bold text-xs transition-all cursor-pointer active:scale-95 shadow-2xs"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload / Edit Questions</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. UPLOAD & MANAGE QUESTIONS MODAL */}
      {activeQuizForQuestions && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 sm:p-8 space-y-6 shadow-2xl border border-slate-200 my-8 animate-in fade-in zoom-in-95 max-h-[90vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold uppercase border border-emerald-200">
                    {activeQuizForQuestions.course_title}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">Quiz #{activeQuizForQuestions.id}</span>
                </div>
                <h3 className="text-xl font-black text-slate-900 tracking-tight">
                  Update Questions for "{activeQuizForQuestions.title}"
                </h3>
                <p className="text-xs text-slate-500">
                  Upload questions directly from a Microsoft Word (.docx, .doc) or PDF (.pdf) file, or review and edit questions before publishing.
                </p>
              </div>

              <button
                onClick={() => setActiveQuizForQuestions(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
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
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3 shrink-0">
              <button
                onClick={() => setActiveEditorTab('upload')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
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
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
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
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Sample .docx</span>
                </button>
              </div>
            </div>

            {/* Tab 1: Upload Document */}
            {activeEditorTab === 'upload' && (
              <div className="space-y-6 overflow-y-auto pr-1">
                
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
              <div className="space-y-4 overflow-y-auto flex-1 pr-1">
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
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold uppercase border border-emerald-200 mb-1">
                New Assessment
              </div>
              <h3 className="text-xl font-bold text-slate-900">Create New Course Quiz</h3>
              <p className="text-xs text-slate-500 mt-0.5">Define exam parameters, duration, and passing criteria.</p>
            </div>

            <form onSubmit={handleCreateQuiz} className="space-y-4 text-xs">
              {courses.length > 0 && (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Associated Course Curriculum</label>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => setSelectedCourseId(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none font-medium"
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
                  placeholder="e.g. Assessment: Applied Generative AI, RAG & Vector Databases"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Description</label>
                <textarea
                  rows={3}
                  placeholder="Evaluate your core architectural mastery and concepts..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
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
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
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
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 font-bold hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md shadow-emerald-600/20 active:scale-95"
                >
                  Create Quiz & Upload Questions
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
