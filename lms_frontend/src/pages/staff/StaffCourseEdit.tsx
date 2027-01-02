import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  Save, 
  Plus, 
  Trash2, 
  Video, 
  Layout, 
  Settings, 
  Layers,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  HelpCircle,
  Link as LinkIcon,
  UploadCloud,
  Loader2,
  Image as ImageIcon,
  Camera,
  Lock,
  Eye,
  AlertCircle,
  AlertTriangle,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseSection, CourseLesson, CourseLevel } from '../../types';
import { LessonMediaUploader } from '../../components/course/LessonMediaUploader';
import { captureVideoFrameToFile, captureVideoFrameToDataUrl } from '../../utils/videoThumbnail';

function extractYouTubeEmbedUrl(rawUrl?: string | null): string | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

function extractYouTubeThumbnailUrl(rawUrl?: string | null): string | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  return match ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : null;
}
import { useAuth } from '../../context/AuthContext';

export const StaffCourseEdit: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, role } = useAuth();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isAdmin = role === 'admin' || Boolean(user?.is_superuser);

  const [activeTab, setActiveTab] = useState<'details' | 'curriculum' | 'pricing'>('curriculum');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnail, setThumbnail] = useState('');
  const [previewVideo, setPreviewVideo] = useState('');
  const [level, setLevel] = useState<CourseLevel>('beginner');
  const [sections, setSections] = useState<CourseSection[]>([]);
  const [expandedLessons, setExpandedLessons] = useState<Record<number, boolean>>({});

  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [uploadingPreviewVideo, setUploadingPreviewVideo] = useState(false);
  const [generatingThumbnail, setGeneratingThumbnail] = useState(false);

  const thumbnailInputRef = useRef<HTMLInputElement>(null);
  const previewVideoInputRef = useRef<HTMLInputElement>(null);
  const previewVideoPlayerRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      try {
        setErrorMessage(null);
        const course = await api.getCourseById(id);
        if (course) {
          setTitle(course.title);
          setSubtitle(course.subtitle || '');
          setDescription(course.description || '');
          setThumbnail(course.thumbnail || '');
          setPreviewVideo(course.preview_video || '');
          setLevel(course.course_level || 'beginner');
          setSections(course.sections || []);
        } else {
          setErrorMessage('Course details could not be loaded.');
        }
      } catch (err) {
        console.error('Failed to load course:', err);
        setErrorMessage('Failed to load course details. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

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

  const handleGenerateThumbnailFromVideo = async (
    videoUrlToUse?: string, 
    videoElement?: HTMLVideoElement
  ) => {
    const targetSource = videoElement || videoUrlToUse || previewVideo || allUploadedLessonVideos[0]?.video_url;
    if (!targetSource) {
      setErrorMessage('Please upload or select a video first to generate a thumbnail.');
      return;
    }

    if (typeof targetSource === 'string') {
      const ytThumb = extractYouTubeThumbnailUrl(targetSource);
      if (ytThumb) {
        setThumbnail(ytThumb);
        return;
      }
    }

    setErrorMessage(null);
    setWarningMessage(null);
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
      console.warn('File upload thumbnail failed, trying data url:', err);
      try {
        const dataUrl = await captureVideoFrameToDataUrl(targetSource, 1.0);
        if (dataUrl) setThumbnail(dataUrl);
      } catch (e) {
        console.error('Thumbnail extraction error:', e);
        setErrorMessage('Could not extract thumbnail from this video.');
      }
    } finally {
      setGeneratingThumbnail(false);
    }
  };

  const handleThumbnailUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setUploadingThumbnail(true);
    try {
      const res = await api.uploadFile(file, 'images');
      if (res?.url) {
        setThumbnail(res.url);
      }
    } catch (err) {
      console.error('Thumbnail upload failed:', err);
      setErrorMessage('Failed to upload thumbnail image.');
    } finally {
      setUploadingThumbnail(false);
      if (e.target) e.target.value = '';
    }
  };

  const handlePreviewVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setUploadingPreviewVideo(true);
    try {
      const res = await api.uploadFile(file, 'videos');
      if (res?.url) {
        setPreviewVideo(res.url);
        if (!thumbnail) {
          handleGenerateThumbnailFromVideo(res.url);
        }
      }
    } catch (err) {
      console.error('Preview video upload failed:', err);
      setErrorMessage('Failed to upload preview video.');
    } finally {
      setUploadingPreviewVideo(false);
      if (e.target) e.target.value = '';
    }
  };

  const toggleLessonExpand = (lessonId: number) => {
    setExpandedLessons(prev => ({
      ...prev,
      [lessonId]: !prev[lessonId]
    }));
  };

  const handleAddSection = () => {
    const newSection: CourseSection = {
      id: Date.now(),
      course_id: Number(id),
      title: `Module ${sections.length + 1}`,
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
        const newLessonId = Date.now();
        const newLesson: CourseLesson = {
          id: newLessonId,
          section_id: sectionId,
          title: `Lesson ${curLessons.length + 1}`,
          lesson_type: 'video',
          duration_seconds: 0,
          sort_order: curLessons.length + 1,
          is_preview: false,
          is_downloadable: false,
          is_published: true,
          video_url: ''
        };
        setExpandedLessons(prev => ({ ...prev, [newLessonId]: true }));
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

  const handleSave = async () => {
    if (!id || !isAdmin) return;
    setSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);
    setWarningMessage(null);
    try {
      let finalThumbnail = thumbnail.trim();
      let finalPreviewVideo = previewVideo.trim();

      if (!finalThumbnail && (finalPreviewVideo || allUploadedLessonVideos.length > 0)) {
        const vSrc = finalPreviewVideo || allUploadedLessonVideos[0].video_url;
        const ytThumb = extractYouTubeThumbnailUrl(vSrc);
        if (ytThumb) {
          finalThumbnail = ytThumb;
        } else {
          try {
            const thumbFile = await captureVideoFrameToFile(vSrc, 1.0, `thumb_${Date.now()}.jpg`);
            const res = await api.uploadFile(thumbFile, 'images');
            if (res?.url) finalThumbnail = res.url;
          } catch (e) {
            console.warn('Auto-thumbnail generation failed during save:', e);
            setWarningMessage('Could not auto-generate a thumbnail from the video. Your course changes were still saved.');
          }
        }
      }

      const updated = await api.updateCourse(Number(id), {
        title,
        subtitle,
        description,
        thumbnail: finalThumbnail,
        preview_video: finalPreviewVideo || undefined,
        course_level: level,
        sections,
      });

      if (updated) {
        setTitle(updated.title);
        setSubtitle(updated.subtitle || '');
        setDescription(updated.description || '');
        setThumbnail(updated.thumbnail || '');
        setPreviewVideo(updated.preview_video || '');
        setSections(updated.sections || []);
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      console.error('Failed to update course:', err);
      setErrorMessage(err instanceof Error ? err.message : 'Error updating course details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const backLink = isAdminRoute ? '/admin/courses' : '/staff/my-courses';

  if (loading) {
    return (
      <div className="p-12 text-center text-xs text-slate-400 space-y-2">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-700 mx-auto"></div>
        <p>Loading course curriculum & video assets...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {isAdmin && (
        <>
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
        </>
      )}

      {!isAdmin && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong className="font-bold">Staff View-Only Mode:</strong> Staff can view course videos, documents, and curriculum details. Only Administrators can upload course videos or edit contents.
          </span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <Link
            to={backLink}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              {isAdmin ? 'Edit Course Curriculum & Videos' : 'View Course Curriculum & Videos'}
            </h1>
            <p className="text-xs text-slate-500">
              {title}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Saved Successfully!</span>
            </div>
          )}
          {isAdmin ? (
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-200 flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Curriculum'}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
              <Eye className="w-4 h-4 text-slate-500" />
              <span>View Only</span>
            </span>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 shadow-xs"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span className="flex-1 font-semibold leading-relaxed">{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss error"
            className="rounded-lg p-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {warningMessage && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 shadow-xs"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span className="flex-1 font-semibold leading-relaxed">{warningMessage}</span>
          <button
            type="button"
            onClick={() => setWarningMessage(null)}
            aria-label="Dismiss warning"
            className="rounded-lg p-1 text-amber-600 transition hover:bg-amber-100 hover:text-amber-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('curriculum')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors cursor-pointer ${
            activeTab === 'curriculum'
              ? 'border-b-2 border-teal-700 text-teal-700 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>1. Curriculum & Lesson Videos</span>
        </button>
        <button
          onClick={() => setActiveTab('details')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors cursor-pointer ${
            activeTab === 'details'
              ? 'border-b-2 border-teal-700 text-teal-700 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Layout className="w-4 h-4" />
          <span>2. Course Info</span>
        </button>
        <button
          onClick={() => setActiveTab('pricing')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors cursor-pointer ${
            activeTab === 'pricing'
              ? 'border-b-2 border-teal-700 text-teal-700 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>3. Preview Video & Thumbnail</span>
        </button>
      </div>

      {/* Tab 1: Curriculum */}
      {activeTab === 'curriculum' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-medium">
              {isAdmin
                ? 'Manage course modules, upload videos, and organize lecture sequence.'
                : 'View course modules, watch lecture videos, and inspect course resources.'}
            </p>
            {isAdmin && (
              <button
                onClick={handleAddSection}
                className="px-3.5 py-1.5 rounded-xl bg-teal-50 text-teal-800 text-xs font-bold hover:bg-teal-100 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Module</span>
              </button>
            )}
          </div>

          <div className="space-y-4">
            {sections.map((section, sIdx) => (
              <div
                key={section.id}
                className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs space-y-4"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-1">
                    <span className="w-6 h-6 rounded-md bg-teal-700 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {sIdx + 1}
                    </span>
                    {isAdmin ? (
                      <input
                        type="text"
                        value={section.title}
                        placeholder={`Module ${sIdx + 1}`}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSections(sections.map(s => s.id === section.id ? { ...s, title: val } : s));
                        }}
                        className="font-bold text-sm text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-teal-600 outline-none px-1 py-0.5 w-full"
                      />
                    ) : (
                      <span className="font-bold text-sm text-slate-900 px-1 py-0.5">
                        {section.title}
                      </span>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleAddLesson(section.id)}
                        className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Lesson</span>
                      </button>
                      <button
                        onClick={() => handleRemoveSection(section.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete Module"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  {section.lessons.map((lesson) => (
                    <LessonMediaUploader
                      key={lesson.id}
                      lesson={lesson}
                      readOnly={!isAdmin}
                      onUpdate={(updates) => handleUpdateLesson(section.id, lesson.id, updates)}
                      onDelete={() => handleRemoveLesson(section.id, lesson.id)}
                    />
                  ))}
                  {(!section.lessons || section.lessons.length === 0) && (
                    <p className="text-[11px] text-slate-400 italic p-3 text-center bg-slate-50 rounded-xl">
                      {isAdmin
                        ? 'No lectures added yet. Click "Add Lesson" to upload videos or documents.'
                        : 'No lectures added to this module yet.'}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 2: Course Info */}
      {activeTab === 'details' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Course Title</label>
            <input
              type="text"
              value={title}
              disabled={!isAdmin}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none disabled:opacity-80 disabled:cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Subtitle</label>
            <input
              type="text"
              value={subtitle}
              disabled={!isAdmin}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none disabled:opacity-80 disabled:cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Description</label>
            <textarea
              rows={5}
              value={description}
              disabled={!isAdmin}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none leading-relaxed disabled:opacity-80 disabled:cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Skill Level</label>
            <select
              value={level}
              disabled={!isAdmin}
              onChange={(e) => setLevel(e.target.value as CourseLevel)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none disabled:opacity-80 disabled:cursor-not-allowed"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="all_levels">All Levels</option>
            </select>
          </div>
        </div>
      )}

      {/* Tab 3: Preview Video & Thumbnail */}
      {activeTab === 'pricing' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-6">
          {/* Uploaded Curriculum Videos Quick Picker */}
          {isAdmin && allUploadedLessonVideos.length > 0 && (
            <div className="p-4 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-teal-950 uppercase tracking-wider flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-teal-700" />
                  <span>Uploaded Curriculum Videos ({allUploadedLessonVideos.length})</span>
                </span>
                <span className="text-[10px] font-semibold text-teal-700 bg-white px-2 py-0.5 rounded-full border border-teal-200">
                  Ready to link
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {allUploadedLessonVideos.map((v, i) => {
                  const isSelected = previewVideo === v.video_url;
                  return (
                    <div
                      key={i}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs transition-all ${
                        isSelected
                          ? 'bg-white border-teal-600 shadow-sm ring-1 ring-teal-500'
                          : 'bg-white/80 border-slate-200 text-slate-700 hover:border-teal-300'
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
                            if (!thumbnail) handleGenerateThumbnailFromVideo(v.video_url);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-teal-700 text-white'
                              : 'bg-teal-50 hover:bg-teal-100 text-teal-800'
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

          {/* Promotional / Preview Video */}
          <div className="space-y-3 pb-6 border-b border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-teal-700" />
                  <span>Course Promotional / Preview Video</span>
                </label>
                <p className="text-[11px] text-slate-400">
                  Introductory video for course cards and public overview.
                </p>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => previewVideoInputRef.current?.click()}
                  disabled={uploadingPreviewVideo}
                  className="px-4 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto disabled:opacity-50"
                >
                  {uploadingPreviewVideo ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Uploading Video...</span>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Upload Preview Video (.mp4, .webm)</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {isAdmin && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={previewVideo}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPreviewVideo(val);
                    const ytThumb = extractYouTubeThumbnailUrl(val);
                    if (ytThumb && (!thumbnail || thumbnail.includes('img.youtube.com/vi/'))) {
                      setThumbnail(ytThumb);
                    }
                  }}
                  placeholder="Or paste video URL..."
                  className="w-full px-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none font-mono text-[11px]"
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
            )}

            {!isAdmin && !previewVideo && (
              <p className="text-xs text-slate-400 italic">No preview video uploaded by Admin yet.</p>
            )}

            {previewVideo && (() => {
              const ytEmbedUrl = extractYouTubeEmbedUrl(previewVideo);
              return (
                <div className="space-y-2 pt-1">
                  <div className="max-w-md aspect-video rounded-2xl overflow-hidden border border-slate-200 shadow-md bg-black">
                    {ytEmbedUrl ? (
                      <iframe
                        src={ytEmbedUrl}
                        title="Course Promotional Trailer"
                        className="w-full h-full"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    ) : (
                      <video 
                        ref={previewVideoPlayerRef}
                        src={previewVideo} 
                        controls 
                        className="w-full h-full object-contain" 
                      />
                    )}
                  </div>
                  {isAdmin && !ytEmbedUrl && (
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
                      className="px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      {generatingThumbnail ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Capturing Frame...</span>
                        </>
                      ) : (
                        <>
                          <Camera className="w-3.5 h-3.5" />
                          <span>📸 Capture Frame from this Video as Course Thumbnail</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Thumbnail Cover Image */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-teal-700" />
                  <span>Thumbnail Cover Image</span>
                </label>
                <p className="text-[11px] text-slate-400">
                  {isAdmin
                    ? 'Generate automatically from your video or upload an image.'
                    : 'Course cover thumbnail image.'}
                </p>
              </div>

              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  {!extractYouTubeEmbedUrl(previewVideo) && (
                    <button
                      type="button"
                      onClick={() => handleGenerateThumbnailFromVideo()}
                      disabled={generatingThumbnail || (!previewVideo && allUploadedLessonVideos.length === 0)}
                      className="px-4 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 shadow-2xs"
                    >
                      {generatingThumbnail ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Generating Thumbnail...</span>
                        </>
                      ) : (
                        <>
                          <Camera className="w-3.5 h-3.5" />
                          <span>📸 Generate from Video</span>
                        </>
                      )}
                    </button>
                  )}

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
              )}
            </div>

            {isAdmin && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={thumbnail}
                  onChange={(e) => setThumbnail(e.target.value)}
                  placeholder="Or paste direct image URL..."
                  className="w-full px-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-teal-600 outline-none font-mono text-[11px]"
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
            )}

            {thumbnail && (
              <div className="mt-3 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Thumbnail Ready & Attached</span>
                </div>
                <div className="w-64 aspect-video rounded-2xl overflow-hidden border border-slate-200 shadow-md">
                  <img src={thumbnail} alt="Course Thumbnail Preview" className="w-full h-full object-cover" />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
