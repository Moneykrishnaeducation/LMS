import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  Save, 
  Plus, 
  Trash2, 
  Video, 
  FileText, 
  Layout, 
  Settings, 
  Layers,
  Sparkles,
  UploadCloud,
  Loader2,
  Image as ImageIcon,
  Play,
  CheckCircle2,
  Camera,
  RefreshCw,
  DollarSign,
  Tag,
  Globe,
  Award,
  ChevronRight,
  Eye,
  Check,
  AlertCircle,
  HelpCircle,
  BookOpen,
  ArrowRight
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseSection, CourseLesson, CourseLevel, CourseCategory } from '../../types';
import { LessonMediaUploader } from '../../components/course/LessonMediaUploader';
import { captureVideoFrameToFile, captureVideoFrameToDataUrl } from '../../utils/videoThumbnail';

export const StaffCourseCreate: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  const [activeTab, setActiveTab] = useState<'details' | 'curriculum' | 'pricing'>('details');
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<CourseCategory[]>([]);

  // Form State
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<number | undefined>(undefined);
  const [thumbnail, setThumbnail] = useState('');
  const [previewVideo, setPreviewVideo] = useState('');
  const [level, setLevel] = useState<CourseLevel>('beginner');
  const [language, setLanguage] = useState('English');
  const [price, setPrice] = useState<number>(0);
  const [discountPrice, setDiscountPrice] = useState<number | undefined>(undefined);

  // Uploading state indicators
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [uploadingPreviewVideo, setUploadingPreviewVideo] = useState(false);
  const [generatingThumbnail, setGeneratingThumbnail] = useState(false);

  const thumbnailInputRef = useRef<HTMLInputElement>(null);
  const previewVideoInputRef = useRef<HTMLInputElement>(null);
  const previewVideoPlayerRef = useRef<HTMLVideoElement>(null);

  // Initial curriculum structure
  const [sections, setSections] = useState<CourseSection[]>([
    {
      id: Date.now(),
      course_id: 0,
      title: 'Module 1: Introduction & Fundamentals',
      sort_order: 1,
      is_published: true,
      lessons: [
        {
          id: Date.now() + 1,
          section_id: Date.now(),
          title: 'Lesson 1: Course Overview & Prerequisites',
          lesson_type: 'video',
          duration_seconds: 600,
          sort_order: 1,
          is_preview: true,
          is_downloadable: false,
          is_published: true,
          video_url: ''
        }
      ]
    }
  ]);

  // Extract all uploaded videos across curriculum lessons
  const allUploadedLessonVideos = useMemo(() => {
    const list: { sectionTitle: string; lessonTitle: string; video_url: string; lessonId: number }[] = [];
    sections.forEach(s => {
      (s.lessons || []).forEach(l => {
        if (l.video_url && l.video_url.trim()) {
          list.push({
            sectionTitle: s.title,
            lessonTitle: l.title,
            video_url: l.video_url.trim(),
            lessonId: l.id
          });
        }
      });
    });
    return list;
  }, [sections]);

  // Load Categories on mount
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const list = await api.getCategories({ is_active: true });
        const activeList = list.filter(c => c && c.is_active);
        setCategories(activeList);
        if (activeList.length > 0) {
          setCategoryId(activeList[0].id);
        }
      } catch (err) {
        console.error('Failed to load categories:', err);
      }
    };
    loadCategories();
  }, []);

  // When switching to pricing tab: auto-link preview video if empty
  useEffect(() => {
    if (activeTab === 'pricing') {
      if (!previewVideo && allUploadedLessonVideos.length > 0) {
        const firstVid = allUploadedLessonVideos[0].video_url;
        setPreviewVideo(firstVid);
        if (!thumbnail) {
          handleGenerateThumbnailFromVideo(firstVid);
        }
      }
    }
  }, [activeTab, allUploadedLessonVideos]);

  // Generate thumbnail snapshot directly from video
  const handleGenerateThumbnailFromVideo = async (
    videoUrlToUse?: string, 
    videoElement?: HTMLVideoElement
  ) => {
    const targetSource = videoElement || videoUrlToUse || previewVideo || allUploadedLessonVideos[0]?.video_url;
    if (!targetSource) {
      alert('Please upload or select a video first to generate a thumbnail.');
      return;
    }

    setGeneratingThumbnail(true);
    try {
      const thumbnailFile = await captureVideoFrameToFile(targetSource, 1.0, `thumb_${Date.now()}.jpg`);
      const res = await api.uploadFile(thumbnailFile, 'images');
      if (res && res.url) {
        setThumbnail(res.url);
      } else {
        const dataUrl = await captureVideoFrameToDataUrl(targetSource, 1.0);
        if (dataUrl) setThumbnail(dataUrl);
      }
    } catch (err) {
      console.warn('File upload thumbnail failed, trying data url fallback:', err);
      try {
        const dataUrl = await captureVideoFrameToDataUrl(targetSource, 1.0);
        if (dataUrl) setThumbnail(dataUrl);
      } catch (e) {
        console.error('Thumbnail capture error:', e);
        alert('Could not extract thumbnail from this video. You can upload an image directly.');
      }
    } finally {
      setGeneratingThumbnail(false);
    }
  };

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingThumbnail(true);
    try {
      const res = await api.uploadFile(file, 'images');
      if (res && res.url) {
        setThumbnail(res.url);
      }
    } catch (err) {
      console.error('Thumbnail upload error:', err);
      alert('Failed to upload thumbnail image. Please try again.');
    } finally {
      setUploadingThumbnail(false);
      if (e.target) e.target.value = '';
    }
  };

  const handlePreviewVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPreviewVideo(true);
    try {
      const res = await api.uploadFile(file, 'videos');
      if (res && res.url) {
        setPreviewVideo(res.url);
        if (!thumbnail) {
          handleGenerateThumbnailFromVideo(res.url);
        }
      }
    } catch (err) {
      console.error('Course video upload error:', err);
      alert('Failed to upload course preview video. Please try again.');
    } finally {
      setUploadingPreviewVideo(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleAddSection = () => {
    const newSection: CourseSection = {
      id: Date.now(),
      course_id: 0,
      title: `Module ${sections.length + 1}: New Topic`,
      sort_order: sections.length + 1,
      is_published: true,
      lessons: []
    };
    setSections([...sections, newSection]);
  };

  const handleRemoveSection = (sectionId: number) => {
    setSections(sections.filter(s => s.id !== sectionId));
  };

  const handleAddLesson = (sectionId: number) => {
    setSections(sections.map(section => {
      if (section.id === sectionId) {
        const curLessons = section.lessons || [];
        const newLesson: CourseLesson = {
          id: Date.now(),
          section_id: sectionId,
          title: `Lesson ${curLessons.length + 1}: Lecture`,
          lesson_type: 'video',
          duration_seconds: 600,
          sort_order: curLessons.length + 1,
          is_preview: false,
          is_downloadable: false,
          is_published: true,
          video_url: ''
        };
        return {
          ...section,
          lessons: [...curLessons, newLesson]
        };
      }
      return section;
    }));
  };

  const handleRemoveLesson = (sectionId: number, lessonId: number) => {
    setSections(sections.map(section => {
      if (section.id === sectionId) {
        return {
          ...section,
          lessons: section.lessons.filter(l => l.id !== lessonId)
        };
      }
      return section;
    }));
  };

  const handleUpdateLesson = (sectionId: number, lessonId: number, updates: Partial<CourseLesson>) => {
    setSections(sections.map(section => {
      if (section.id === sectionId) {
        return {
          ...section,
          lessons: section.lessons.map(l => l.id === lessonId ? { ...l, ...updates } : l)
        };
      }
      return section;
    }));
  };

  const handleSaveCourse = async () => {
    if (!title.trim()) {
      alert('Please enter a course program title in Step 1');
      setActiveTab('details');
      return;
    }

    setSaving(true);
    try {
      let finalThumbnail = thumbnail.trim();
      let finalPreviewVideo = previewVideo.trim();

      // If user hasn't set preview video but uploaded curriculum videos, use the first one
      if (!finalPreviewVideo && allUploadedLessonVideos.length > 0) {
        finalPreviewVideo = allUploadedLessonVideos[0].video_url;
      }

      // If user hasn't set thumbnail but has a video, auto-generate thumbnail before saving
      if (!finalThumbnail && (finalPreviewVideo || allUploadedLessonVideos.length > 0)) {
        try {
          const vSrc = finalPreviewVideo || allUploadedLessonVideos[0].video_url;
          const thumbFile = await captureVideoFrameToFile(vSrc, 1.0, `thumb_${Date.now()}.jpg`);
          const res = await api.uploadFile(thumbFile, 'images');
          if (res?.url) finalThumbnail = res.url;
        } catch (e) {
          console.warn('Auto-thumbnail on save failed:', e);
        }
      }

      const payload: Partial<Course> = {
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        thumbnail: finalThumbnail,
        preview_video: finalPreviewVideo || undefined,
        category_id: categoryId,
        course_level: level,
        language,
        price: Number(price) || 0,
        discount_price: discountPrice ? Number(discountPrice) : undefined,
        sections,
        status: 'published',
      };

      await api.createCourse(payload);
      if (isAdmin) {
        navigate('/admin/courses');
      } else {
        navigate('/staff/my-courses');
      }
    } catch (err) {
      console.error('Failed to create course:', err);
      alert('Failed to publish course. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const backLink = isAdmin ? '/admin/courses' : '/staff/my-courses';
  const selectedCategoryObj = categories.find(c => c.id === categoryId);
  const totalLessonsCount = sections.reduce((acc, s) => acc + (s.lessons?.length || 0), 0);

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-16 animate-in fade-in duration-300">
      
      {/* Hidden File Inputs for Media Uploads */}
      <input
        type="file"
        ref={thumbnailInputRef}
        onChange={handleThumbnailUpload}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={previewVideoInputRef}
        onChange={handlePreviewVideoUpload}
        accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.mov,.mkv"
        className="hidden"
      />

      {/* Studio Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-emerald-950 to-slate-900 p-6 sm:p-8 text-white shadow-xl border border-emerald-900/40">
        <div className="absolute -right-24 -top-24 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={backLink}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold backdrop-blur-md border border-white/15 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>My Courses</span>
              </Link>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-200 text-xs font-semibold backdrop-blur-md border border-emerald-400/30">
                <Sparkles className="w-3.5 h-3.5 text-emerald-300 animate-pulse" />
                <span>Live Course Architect</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping ml-0.5" />
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {title.trim() ? title : 'New Course Program'}
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 font-normal leading-relaxed">
              Design your syllabus, upload video lectures, attach downloadable resources, 
              and set competitive promotional pricing models.
            </p>
          </div>

          {/* Action Publish Button */}
          <div className="flex items-center gap-3 self-start md:self-center">
            <button
              onClick={handleSaveCourse}
              disabled={saving}
              className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold shadow-lg shadow-emerald-900/40 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Publishing Program...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Publish to Catalog</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Stepper Navigation Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Step 1 Pill */}
        <button
          onClick={() => setActiveTab('details')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
            activeTab === 'details'
              ? 'bg-white border-emerald-500 shadow-md ring-2 ring-emerald-500/20'
              : 'bg-white/80 border-slate-200 hover:bg-white text-slate-600'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center transition-colors ${
              activeTab === 'details'
                ? 'bg-emerald-600 text-white'
                : title.trim() ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
            }`}>
              {title.trim() ? <Check className="w-4 h-4" /> : '1'}
            </div>
            <div>
              <p className={`text-xs font-bold ${activeTab === 'details' ? 'text-slate-900' : 'text-slate-700'}`}>
                1. Basic Information
              </p>
              <p className="text-[11px] text-slate-400">Title, category & syllabus</p>
            </div>
          </div>
          {title.trim() && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
        </button>

        {/* Step 2 Pill */}
        <button
          onClick={() => setActiveTab('curriculum')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
            activeTab === 'curriculum'
              ? 'bg-white border-emerald-500 shadow-md ring-2 ring-emerald-500/20'
              : 'bg-white/80 border-slate-200 hover:bg-white text-slate-600'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center transition-colors ${
              activeTab === 'curriculum'
                ? 'bg-emerald-600 text-white'
                : totalLessonsCount > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
            }`}>
              {totalLessonsCount > 0 ? <Check className="w-4 h-4" /> : '2'}
            </div>
            <div>
              <p className={`text-xs font-bold ${activeTab === 'curriculum' ? 'text-slate-900' : 'text-slate-700'}`}>
                2. Curriculum & Videos
              </p>
              <p className="text-[11px] text-slate-400">{sections.length} modules, {totalLessonsCount} lessons</p>
            </div>
          </div>
          {totalLessonsCount > 0 && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
        </button>

        {/* Step 3 Pill */}
        <button
          onClick={() => setActiveTab('pricing')}
          className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
            activeTab === 'pricing'
              ? 'bg-white border-emerald-500 shadow-md ring-2 ring-emerald-500/20'
              : 'bg-white/80 border-slate-200 hover:bg-white text-slate-600'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center transition-colors ${
              activeTab === 'pricing'
                ? 'bg-emerald-600 text-white'
                : thumbnail ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
            }`}>
              {thumbnail ? <Check className="w-4 h-4" /> : '3'}
            </div>
            <div>
              <p className={`text-xs font-bold ${activeTab === 'pricing' ? 'text-slate-900' : 'text-slate-700'}`}>
                3. Pricing & Trailer
              </p>
              <p className="text-[11px] text-slate-400">Cover frame & monetization</p>
            </div>
          </div>
          {thumbnail && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
        </button>
      </div>

      {/* ============================================================== */}
      {/* 📝 TAB 1: BASIC INFORMATION                                    */}
      {/* ============================================================== */}
      {activeTab === 'details' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Layout className="w-4 h-4 text-emerald-600" />
                <span>Course Program Fundamentals</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Provide clear, search-optimized curriculum titles and descriptive summaries.
              </p>
            </div>
          </div>

          <div className="space-y-5">
            {/* Title Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Course Title *</span>
                <span className="text-[10px] text-slate-400 font-normal">{title.length}/100 chars</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Master Full-Stack Architecture with Django, React & PostgreSQL"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none transition-all font-semibold"
              />
            </div>

            {/* Subtitle Tagline */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">
                Subtitle / Marketing Hook
              </label>
              <input
                type="text"
                placeholder="e.g. The definitive end-to-end masterclass for modern engineers."
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none transition-all"
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">
                Detailed Syllabus & Program Overview
              </label>
              <textarea
                rows={5}
                placeholder="Comprehensive syllabus overview, target student audience, prerequisites, and learning outcomes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none transition-all leading-relaxed"
              />
            </div>

            {/* 3-Column Attributes Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Category</span>
                </label>
                <select
                  value={categoryId || ''}
                  onChange={(e) => setCategoryId(Number(e.target.value) || undefined)}
                  className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none transition-all font-medium cursor-pointer"
                >
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Difficulty Level</span>
                </label>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value as CourseLevel)}
                  className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none transition-all font-medium cursor-pointer"
                >
                  <option value="beginner">Beginner Level</option>
                  <option value="intermediate">Intermediate Level</option>
                  <option value="advanced">Advanced Specialist</option>
                  <option value="all_levels">All Levels Welcome</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Instruction Language</span>
                </label>
                <input
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  placeholder="e.g. English"
                  className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none transition-all font-medium"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
            <button
              type="button"
              onClick={() => setActiveTab('curriculum')}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-900/20 flex items-center gap-2 transition-all cursor-pointer"
            >
              <span>Continue to Curriculum</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 📚 TAB 2: CURRICULUM ARCHITECT & VIDEO UPLOADS                 */}
      {/* ============================================================== */}
      {activeTab === 'curriculum' && (
        <div className="space-y-6">
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  <span>Curriculum Architecture & Lectures</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Organize modules, upload lecture videos (.mp4), and attach student downloadable PDFs or PPTs.
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddSection}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Module</span>
              </button>
            </div>

            {/* Modules List */}
            <div className="space-y-4 pt-2">
              {sections.map((section, sIdx) => (
                <div
                  key={section.id}
                  className="bg-slate-50/70 rounded-2xl border border-slate-200/90 p-5 space-y-4 transition-all"
                >
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
                    <div className="flex items-center gap-2.5 flex-1">
                      <span className="w-7 h-7 rounded-xl bg-emerald-600 text-white text-xs font-black flex items-center justify-center shrink-0 shadow-2xs">
                        {sIdx + 1}
                      </span>
                      <input
                        type="text"
                        value={section.title}
                        placeholder={`Module ${sIdx + 1} Title...`}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSections(sections.map(s => s.id === section.id ? { ...s, title: val } : s));
                        }}
                        className="font-bold text-sm text-slate-900 bg-white border border-slate-200 hover:border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none px-3 py-1.5 rounded-xl w-full transition-all"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAddLesson(section.id)}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                      >
                        <Plus className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Add Lesson</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSection(section.id)}
                        className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete Module"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Lessons list inside module */}
                  <div className="space-y-3">
                    {section.lessons.map((lesson) => (
                      <LessonMediaUploader
                        key={lesson.id}
                        lesson={lesson}
                        onUpdate={(updates) => handleUpdateLesson(section.id, lesson.id, updates)}
                        onDelete={() => handleRemoveLesson(section.id, lesson.id)}
                      />
                    ))}
                    {(!section.lessons || section.lessons.length === 0) && (
                      <div className="p-4 text-center bg-white rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                        No lectures added to this module yet. Click <span className="font-bold text-emerald-700">"Add Lesson"</span> above to upload lecture videos.
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setActiveTab('details')}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Back to Details
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('pricing')}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-900/20 flex items-center gap-2 transition-all cursor-pointer"
              >
                <span>Continue to Pricing & Media</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 💰 TAB 3: PRICING, TRAILER VIDEO & THUMBNAIL STUDIO            */}
      {/* ============================================================== */}
      {activeTab === 'pricing' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/90 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>Monetization & Media Studio</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Set course pricing, attach promotional video trailers, and capture high-resolution thumbnail images.
              </p>
            </div>
          </div>

          {/* Pricing Controls Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6 border-b border-slate-100">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Regular Enrollment Price ($ USD)</span>
                <span className="text-[10px] text-slate-400">Enter 0 for Free Course</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-400">$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={price === 0 ? '' : price}
                  placeholder="0.00"
                  onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                  className="w-full pl-8 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none font-bold"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Promotional Sale Price ($ USD)</span>
                {discountPrice && price > discountPrice && (
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                    {Math.round(((price - discountPrice) / price) * 100)}% Discount Applied
                  </span>
                )}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-400">$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={discountPrice || ''}
                  onChange={(e) => setDiscountPrice(parseFloat(e.target.value) || undefined)}
                  placeholder="Optional promotional price"
                  className="w-full pl-8 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none font-bold"
                />
              </div>
            </div>
          </div>

          {/* Quick Connect: Detected Videos from Tab 2 */}
          {allUploadedLessonVideos.length > 0 && (
            <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-950 uppercase tracking-wider flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-emerald-600" />
                  <span>Curriculum Lecture Videos Detected ({allUploadedLessonVideos.length} Available)</span>
                </span>
                <span className="text-[10px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded-full border border-emerald-200">
                  Ready to link
                </span>
              </div>
              <p className="text-[11px] text-emerald-800">
                You already uploaded lecture video(s) in Tab 2. You can use any of them as your public course trailer or snapshot your cover thumbnail from it!
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {allUploadedLessonVideos.map((v, i) => {
                  const isSelected = previewVideo === v.video_url;
                  return (
                    <div
                      key={i}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs transition-all ${
                        isSelected
                          ? 'bg-white border-emerald-500 shadow-sm ring-1 ring-emerald-400'
                          : 'bg-white/90 border-slate-200 text-slate-700 hover:border-emerald-300'
                      }`}
                    >
                      <div className="truncate pr-2 min-w-0">
                        <p className="truncate font-bold text-slate-900 text-xs">
                          {v.lessonTitle}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate mt-0.5 font-mono">
                          {v.video_url.split('/').pop()}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewVideo(v.video_url);
                            if (!thumbnail) {
                              handleGenerateThumbnailFromVideo(v.video_url);
                            }
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {isSelected ? '✓ In Use' : 'Use Video'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGenerateThumbnailFromVideo(v.video_url)}
                          className="px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                          title="Generate Thumbnail Image from this video"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Thumbnail</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Promotional Preview Video Upload */}
          <div className="space-y-3 pb-6 border-b border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-emerald-600" />
                  <span>Course Promotional Trailer Video</span>
                </label>
                <p className="text-[11px] text-slate-400">
                  Upload or select a trailer video for course catalog cards and student previews.
                </p>
              </div>

              <button
                type="button"
                onClick={() => previewVideoInputRef.current?.click()}
                disabled={uploadingPreviewVideo}
                className="px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto disabled:opacity-50 shadow-2xs"
              >
                {uploadingPreviewVideo ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Uploading Video...</span>
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-3.5 h-3.5" />
                    <span>Upload Trailer File (.mp4, .webm)</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={previewVideo}
                onChange={(e) => setPreviewVideo(e.target.value)}
                placeholder="Or paste video URL (MP4, YouTube, Vimeo)..."
                className="w-full px-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none font-mono text-[11px]"
              />
              {previewVideo && (
                <button
                  type="button"
                  onClick={() => setPreviewVideo('')}
                  className="px-2.5 py-2 text-xs text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  title="Remove Video"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Video Player Preview with Instant Frame Grab */}
            {previewVideo && (
              <div className="space-y-3 pt-2">
                <div className="max-w-md aspect-video rounded-2xl overflow-hidden border border-slate-200 shadow-md bg-black">
                  <video 
                    ref={previewVideoPlayerRef}
                    src={previewVideo} 
                    controls 
                    className="w-full h-full object-contain" 
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (previewVideoPlayerRef.current) {
                        handleGenerateThumbnailFromVideo(undefined, previewVideoPlayerRef.current);
                      } else {
                        handleGenerateThumbnailFromVideo(previewVideo);
                      }
                    }}
                    disabled={generatingThumbnail}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-md shadow-emerald-900/20 disabled:opacity-50"
                  >
                    {generatingThumbnail ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Capturing Frame...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4" />
                        <span>📸 Capture Frame as Thumbnail</span>
                      </>
                    )}
                  </button>
                  <span className="text-[11px] text-slate-500">
                    Pause player on any frame and click capture!
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Course Thumbnail Image Studio */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-emerald-600" />
                  <span>Course Thumbnail Cover Image</span>
                </label>
                <p className="text-[11px] text-slate-400">
                  Generate automatically from your video or upload a high-resolution image file.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => handleGenerateThumbnailFromVideo()}
                  disabled={generatingThumbnail || (!previewVideo && allUploadedLessonVideos.length === 0)}
                  className="px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 shadow-2xs"
                  title="Generate Thumbnail snapshot from video"
                >
                  {generatingThumbnail ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-3.5 h-3.5" />
                      <span>📸 Generate from Video</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => thumbnailInputRef.current?.click()}
                  disabled={uploadingThumbnail}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 shadow-2xs"
                >
                  {uploadingThumbnail ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Uploading Image...</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Upload Image File</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={thumbnail}
                onChange={(e) => setThumbnail(e.target.value)}
                placeholder="Or paste direct image URL..."
                className="w-full px-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none font-mono text-[11px]"
              />
              {thumbnail && (
                <button
                  type="button"
                  onClick={() => setThumbnail('')}
                  className="px-2.5 py-2 text-xs text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                  title="Remove Thumbnail"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {thumbnail && (
              <div className="mt-3 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Thumbnail Cover Attached</span>
                </div>
                <div className="w-64 aspect-video rounded-2xl overflow-hidden border border-slate-200 shadow-md">
                  <img src={thumbnail} alt="Course Thumbnail Preview" className="w-full h-full object-cover" />
                </div>
              </div>
            )}
          </div>

          {/* Real-time Student Catalog Card Preview */}
          <div className="pt-6 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2">
              <Eye className="w-4 h-4 text-emerald-600" />
              <span>Student Catalog Live Preview</span>
            </h4>
            <p className="text-[11px] text-slate-400">
              Here is how your course card will look on the public course catalog.
            </p>

            <div className="max-w-sm rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-sm">
              <div className="relative aspect-video bg-slate-100">
                {thumbnail ? (
                  <img src={thumbnail} alt="Catalog preview" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 gap-1">
                    <ImageIcon className="w-8 h-8" />
                    <span className="text-[10px]">No thumbnail attached</span>
                  </div>
                )}
                <span className="absolute top-3 left-3 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900/80 text-white backdrop-blur-md">
                  {selectedCategoryObj?.name || 'General Curriculum'}
                </span>
                <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-xl bg-white text-slate-900 font-black text-xs shadow-md">
                  ${discountPrice || price || 0}
                </span>
              </div>
              <div className="p-4 space-y-2">
                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                  <span className="capitalize font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded">
                    {level}
                  </span>
                  <span>•</span>
                  <span>{sections.length} modules</span>
                </div>
                <h5 className="font-bold text-slate-900 text-xs line-clamp-1">
                  {title || 'Course Program Title'}
                </h5>
                <p className="text-[11px] text-slate-500 line-clamp-2">
                  {subtitle || description || 'Program overview and student outcomes will be displayed here.'}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveTab('curriculum')}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Back to Curriculum
            </button>

            <button
              type="button"
              onClick={handleSaveCourse}
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-xs font-bold shadow-md shadow-emerald-900/30 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Publishing Program...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Publish Course Program</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
