import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  Save, 
  Plus, 
  Trash2, 
  Video, 
  FileText, 
  HelpCircle, 
  Check, 
  Layout, 
  Settings, 
  Layers,
  Lock,
  Eye
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseSection, CourseLesson, CourseLevel } from '../../types';
import { LessonMediaUploader } from '../../components/course/LessonMediaUploader';
import { useAuth } from '../../context/AuthContext';

export const CourseBuilder: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { user, role } = useAuth();
  const isAdmin = role === 'admin' || Boolean(user?.is_superuser);
  const isEditing = Boolean(courseId);

  const [activeTab, setActiveTab] = useState<'details' | 'curriculum' | 'pricing'>('details');
  const [saving, setSaving] = useState(false);
  const [courseLoaded, setCourseLoaded] = useState(!isEditing);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnail, setThumbnail] = useState('');
  const [level, setLevel] = useState<CourseLevel>('beginner');
  const [language, setLanguage] = useState('');
  const [sections, setSections] = useState<CourseSection[]>([]);

  useEffect(() => {
    if (isEditing && courseId) {
      setCourseLoaded(false);
      setSaveError(null);
      const loadCourse = async () => {
        const found = await api.getCourseById(courseId);
        if (found) {
          setTitle(found.title);
          setSubtitle(found.subtitle || '');
          setDescription(found.description);
          setThumbnail(found.thumbnail);
          setLevel(found.course_level);
          setLanguage(found.language || '');
          setSections(found.sections || []);
          setCourseLoaded(true);
        } else {
          setSaveError('Course details could not be loaded. Refresh before making changes.');
        }
      };
      loadCourse();
    } else {
      setCourseLoaded(true);
      setSaveError(null);
    }
  }, [courseId, isEditing]);

  const handleAddSection = () => {
    const newSection: CourseSection = {
      id: Date.now(),
      course_id: Number(courseId) || 0,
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
          title: `Lesson ${curLessons.length + 1}: New Lesson`,
          lesson_type: 'video',
          duration_seconds: 0,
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

  const handleUpdateLessonTitle = (sectionId: number, lessonId: number, newTitle: string) => {
    setSections(sections.map(section => {
      if (section.id === sectionId) {
        return {
          ...section,
          lessons: section.lessons.map(l => l.id === lessonId ? { ...l, title: newTitle } : l)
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
    if (!isAdmin || !courseLoaded) return;
    if (!title.trim()) {
      alert('Please enter a course title');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const payload: Partial<Course> = {
        title,
        subtitle,
        description,
        thumbnail,
        course_level: level,
        language: language.trim() || undefined,
        sections,
        ...(!isEditing ? { status: 'published' as const } : {}),
      };

      if (isEditing && courseId) {
        await api.updateCourse(Number(courseId), payload);
      } else {
        await api.createCourse(payload);
      }

      navigate(isAdmin ? '/admin/courses' : '/staff/my-courses');
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Could not save the course. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (!isAdmin && !isEditing) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-black text-slate-900">Admin-Only Course Creation</h1>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
          Staff accounts have view-only access to courses. Only Administrators can create new courses, upload course videos, and manage course contents.
        </p>
        <div className="pt-2">
          <Link
            to="/staff/my-courses"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Courses</span>
          </Link>
        </div>
      </div>
    );
  }

  const backLink = isAdmin ? '/admin/courses' : '/staff/my-courses';

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {saveError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{saveError}</div>}
      {!isAdmin && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
          <Lock className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong className="font-bold">Staff View-Only Mode:</strong> Course videos and contents can only be uploaded or edited by Administrators.
          </span>
        </div>
      )}

      {/* Top Bar */}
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
              {!isAdmin
                ? 'View Course Curriculum'
                : isEditing
                  ? 'Edit Course Curriculum'
                  : 'Create New Course'}
            </h1>
            <p className="text-xs text-slate-500">
              {title || 'Untitled Draft Program'}
            </p>
          </div>
        </div>

        {isAdmin ? (
          <button
            onClick={handleSaveCourse}
            disabled={saving || !courseLoaded}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : isEditing ? 'Save changes' : 'Publish course'}</span>
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
            <Eye className="w-3.5 h-3.5 text-slate-500" />
            <span>View Only</span>
          </span>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('details')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors ${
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
          className={`flex items-center gap-2 pb-3 px-3 transition-colors ${
            activeTab === 'curriculum'
              ? 'border-b-2 border-indigo-600 text-indigo-600 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>2. Curriculum Architect</span>
        </button>
        <button
          onClick={() => setActiveTab('pricing')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors ${
            activeTab === 'pricing'
              ? 'border-b-2 border-indigo-600 text-indigo-600 font-bold'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>3. Thumbnail & Media</span>
        </button>
      </div>

      {/* Tab 1: Details */}
      {activeTab === 'details' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Course Title</label>
            <input
              type="text"
              placeholder="e.g. Master Microservices Architecture with Django & Docker"
              value={title}
              disabled={!isAdmin}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none disabled:opacity-80 disabled:cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Subtitle / Tagline</label>
            <input
              type="text"
              placeholder="A short punchy summary for the catalog card"
              value={subtitle}
              disabled={!isAdmin}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none disabled:opacity-80 disabled:cursor-not-allowed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Full Description</label>
            <textarea
              rows={5}
              placeholder="Detailed syllabus overview, what students will build, target audience..."
              value={description}
              disabled={!isAdmin}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none leading-relaxed disabled:opacity-80 disabled:cursor-not-allowed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Experience Level</label>
              <select
                value={level}
                disabled={!isAdmin}
                onChange={(e) => setLevel(e.target.value as CourseLevel)}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none disabled:opacity-80 disabled:cursor-not-allowed"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="all_levels">All Levels</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Language</label>
              <input
                type="text"
                value={language}
                placeholder="e.g. English"
                disabled={!isAdmin}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl disabled:opacity-80 disabled:cursor-not-allowed"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Curriculum Architect */}
      {activeTab === 'curriculum' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-medium">
              {isAdmin
                ? 'Structure your course into modules and add individual video, text, or quiz lessons.'
                : 'View course modules, video lectures, and attached study materials.'}
            </p>
            {isAdmin && (
              <button
                onClick={handleAddSection}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1.5"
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
                {/* Module Header */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-1">
                    <span className="w-6 h-6 rounded-md bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {sIdx + 1}
                    </span>
                    {isAdmin ? (
                      <input
                        type="text"
                        value={section.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSections(sections.map(s => s.id === section.id ? { ...s, title: val } : s));
                        }}
                        className="font-bold text-sm text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-indigo-500 outline-none px-1 py-0.5 w-full"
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
                        className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Lesson</span>
                      </button>
                      <button
                        onClick={() => handleRemoveSection(section.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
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
                        ? 'No lectures added to this module yet. Click "Add Lesson" above to upload videos, PDFs, or PPTs.'
                        : 'No lectures have been added to this module yet.'}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Thumbnail & Media */}
      {activeTab === 'pricing' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Thumbnail Cover Image URL</label>
            <input
              type="text"
              value={thumbnail}
              disabled={!isAdmin}
              onChange={(e) => setThumbnail(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-mono text-[11px] disabled:opacity-80 disabled:cursor-not-allowed"
            />
            {thumbnail && (
              <div className="mt-2 w-48 aspect-video rounded-xl overflow-hidden border border-slate-200 shadow-xs">
                <img src={thumbnail} alt="Preview" className="w-full h-full object-cover" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
