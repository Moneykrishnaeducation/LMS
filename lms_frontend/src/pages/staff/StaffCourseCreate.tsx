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
  RefreshCw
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

  // Form State - Clean initial values (No hardcoded dummy content)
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

  // Clean initial curriculum structure with empty video URLs
  const [sections, setSections] = useState<CourseSection[]>([
    {
      id: Date.now(),
      course_id: 0,
      title: 'Module 1',
      sort_order: 1,
      is_published: true,
      lessons: [
        {
          id: Date.now() + 1,
          section_id: Date.now(),
          title: 'Lesson 1',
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

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const list = await api.getCategories();
        setCategories(list);
        if (list.length > 0) {
          setCategoryId(list[0].id);
        }
      } catch (err) {
        console.error('Failed to load categories:', err);
      }
    };
    loadCategories();
  }, []);

  // When switching to pricing/media tab: if preview video is empty but lesson video was uploaded, auto-suggest or fill it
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

  // Extract / Capture thumbnail image directly from a video source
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
      // Capture frame as JPEG file
      const thumbnailFile = await captureVideoFrameToFile(targetSource, 1.0, `thumb_${Date.now()}.jpg`);
      
      // Upload captured frame to server
      const res = await api.uploadFile(thumbnailFile, 'images');
      if (res && res.url) {
        setThumbnail(res.url);
      } else {
        // Fallback to Data URL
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
        // Automatically extract thumbnail from this video if not already set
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
        const newLesson: CourseLesson = {
          id: Date.now(),
          section_id: sectionId,
          title: `Lesson ${curLessons.length + 1}`,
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
      alert('Please enter a course program title');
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

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Hidden File Inputs for Admin Media Upload */}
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
              Create New Course Curriculum
            </h1>
            <p className="text-xs text-slate-500">
              {title || 'Draft Course Program'}
            </p>
          </div>
        </div>

        <button
          onClick={handleSaveCourse}
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Publishing...' : 'Publish Course'}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('details')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors cursor-pointer ${
            activeTab === 'details'
              ? 'border-b-2 border-indigo-600 text-indigo-600 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Layout className="w-4 h-4" />
          <span>1. Basic Information</span>
        </button>
        <button
          onClick={() => setActiveTab('curriculum')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors cursor-pointer ${
            activeTab === 'curriculum'
              ? 'border-b-2 border-indigo-600 text-indigo-600 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>2. Curriculum Architect & Video Uploads</span>
        </button>
        <button
          onClick={() => setActiveTab('pricing')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors cursor-pointer ${
            activeTab === 'pricing'
              ? 'border-b-2 border-indigo-600 text-indigo-600 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>3. Pricing & Media (Course Video & Thumbnail)</span>
        </button>
      </div>

      {/* Tab 1: Basic Information */}
      {activeTab === 'details' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Course Title *</label>
            <input
              type="text"
              placeholder="Enter course title (e.g. Full-Stack Web Development Masterclass)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Subtitle / Tagline</label>
            <input
              type="text"
              placeholder="Short description for student catalogs and previews"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Detailed Description</label>
            <textarea
              rows={5}
              placeholder="Comprehensive syllabus overview, target student audience, prerequisites, and learning outcomes..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Category</label>
              <select
                value={categoryId || ''}
                onChange={(e) => setCategoryId(Number(e.target.value) || undefined)}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
              >
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Skill Level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as CourseLevel)}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="all_levels">All Levels</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Instruction Language</label>
              <input
                type="text"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="e.g. English"
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Curriculum Architect & Video Uploads */}
      {activeTab === 'curriculum' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-medium">
              Add modules and lessons. Upload your lecture videos directly or enter video stream URLs.
            </p>
            <button
              onClick={handleAddSection}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Module</span>
            </button>
          </div>

          <div className="space-y-4">
            {sections.map((section, sIdx) => (
              <div
                key={section.id}
                className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs space-y-4"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-1">
                    <span className="w-6 h-6 rounded-md bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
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
                      className="font-bold text-sm text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 outline-none px-1 py-0.5 w-full"
                    />
                  </div>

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
                </div>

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
                    <p className="text-[11px] text-slate-400 italic p-3 text-center bg-slate-50 rounded-xl">
                      No lectures added to this module yet. Click "Add Lesson" above to upload videos, PDFs, or PPTs.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Pricing & Media (Course Video & Thumbnail) */}
      {activeTab === 'pricing' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-6">
          {/* Pricing Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6 border-b border-slate-100">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Regular Price ($ USD)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={price === 0 ? '' : price}
                placeholder="0.00 (Enter 0 for Free Course)"
                onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-bold"
              />
              <span className="text-[10px] text-slate-400">Leave blank or 0 for free access.</span>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Discounted / Promotional Price ($ USD)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={discountPrice || ''}
                onChange={(e) => setDiscountPrice(parseFloat(e.target.value) || undefined)}
                placeholder="Optional sale price"
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-bold"
              />
            </div>
          </div>

          {/* Quick Connect: Detected Videos from Curriculum ("what i uploaded that to get") */}
          {allUploadedLessonVideos.length > 0 && (
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-950 uppercase tracking-wider flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-indigo-600" />
                  <span>Uploaded Curriculum Videos ({allUploadedLessonVideos.length} Available)</span>
                </span>
                <span className="text-[10px] font-semibold text-indigo-600 bg-white px-2 py-0.5 rounded-full border border-indigo-200">
                  Ready to link
                </span>
              </div>
              <p className="text-[11px] text-indigo-800">
                You already uploaded lecture video(s) in Tab 2. You can use any of them as your course trailer or generate your thumbnail from it with 1 click!
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {allUploadedLessonVideos.map((v, i) => {
                  const isSelected = previewVideo === v.video_url;
                  return (
                    <div
                      key={i}
                      className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs transition-all ${
                        isSelected
                          ? 'bg-white border-indigo-500 shadow-sm ring-1 ring-indigo-400'
                          : 'bg-white/80 border-slate-200 text-slate-700 hover:border-indigo-300'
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
                              ? 'bg-indigo-600 text-white'
                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
                          }`}
                        >
                          {isSelected ? '✓ In Use' : 'Use Video'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGenerateThumbnailFromVideo(v.video_url)}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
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

          {/* Course Promotional / Preview Video Upload */}
          <div className="space-y-3 pb-6 border-b border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-indigo-600" />
                  <span>Course Promotional / Preview Video</span>
                </label>
                <p className="text-[11px] text-slate-400">
                  Upload or select a trailer video for course catalog cards and previews.
                </p>
              </div>

              <button
                type="button"
                onClick={() => previewVideoInputRef.current?.click()}
                disabled={uploadingPreviewVideo}
                className="px-4 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer self-start sm:self-auto disabled:opacity-50"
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
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={previewVideo}
                onChange={(e) => setPreviewVideo(e.target.value)}
                placeholder="Or paste video URL (MP4, YouTube, Vimeo)..."
                className="w-full px-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-mono text-[11px]"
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
              <div className="space-y-2 pt-1">
                <div className="max-w-md aspect-video rounded-2xl overflow-hidden border border-slate-200 shadow-md bg-black">
                  <video 
                    ref={previewVideoPlayerRef}
                    src={previewVideo} 
                    controls 
                    className="w-full h-full object-contain" 
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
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
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs disabled:opacity-50"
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
                  <span className="text-[10px] text-slate-400">
                    Pause on any frame in the player above and click capture!
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Course Thumbnail Cover Image ("that thumbnail to give that video") */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-emerald-600" />
                  <span>Course Thumbnail Cover Image</span>
                </label>
                <p className="text-[11px] text-slate-400">
                  Generate automatically from your video or upload a custom image.
                </p>
              </div>

              {/* Action Buttons for Thumbnail */}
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
                      <span>Generating Thumbnail...</span>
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
                className="w-full px-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-mono text-[11px]"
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
