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
  Layers
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseSection, CourseLesson, CourseLevel } from '../../types';

export const CourseBuilder: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(courseId);

  const [activeTab, setActiveTab] = useState<'details' | 'curriculum' | 'pricing'>('details');
  const [saving, setSaving] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnail, setThumbnail] = useState('https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80');
  const [level, setLevel] = useState<CourseLevel>('beginner');
  const [price, setPrice] = useState<number>(49.99);
  const [discountPrice, setDiscountPrice] = useState<number | undefined>(29.99);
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
          title: 'Course Overview & Setup',
          lesson_type: 'video',
          duration_seconds: 600,
          sort_order: 1,
          is_preview: true,
          is_downloadable: false,
          is_published: true,
          video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
        }
      ]
    }
  ]);

  useEffect(() => {
    if (isEditing && courseId) {
      const loadCourse = async () => {
        const found = await api.getCourseById(courseId);
        if (found) {
          setTitle(found.title);
          setSubtitle(found.subtitle || '');
          setDescription(found.description);
          setThumbnail(found.thumbnail);
          setLevel(found.course_level);
          setPrice(found.price);
          setDiscountPrice(found.discount_price);
          if (found.sections && found.sections.length > 0) {
            setSections(found.sections);
          }
        }
      };
      loadCourse();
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
          duration_seconds: 480,
          sort_order: curLessons.length + 1,
          is_preview: false,
          is_downloadable: false,
          is_published: true,
          video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4'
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

  const handleSaveCourse = async () => {
    if (!title.trim()) {
      alert('Please enter a course title');
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<Course> = {
        title,
        subtitle,
        description,
        thumbnail,
        course_level: level,
        price,
        discount_price: discountPrice,
        sections,
        status: 'published',
      };

      if (isEditing && courseId) {
        await api.updateCourse(Number(courseId), payload);
      } else {
        await api.createCourse(payload);
      }

      navigate('/instructor/courses');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <Link
            to="/instructor/courses"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              {isEditing ? 'Edit Course Curriculum' : 'Create New Course'}
            </h1>
            <p className="text-xs text-slate-500">
              {title || 'Untitled Draft Program'}
            </p>
          </div>
        </div>

        <button
          onClick={handleSaveCourse}
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 transition-all disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Publish Course'}</span>
        </button>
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
          <span>3. Pricing & Media</span>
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
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Subtitle / Tagline</label>
            <input
              type="text"
              placeholder="A short punchy summary for the catalog card"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Full Description</label>
            <textarea
              rows={5}
              placeholder="Detailed syllabus overview, what students will build, target audience..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Experience Level</label>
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
              <label className="text-xs font-bold text-slate-800">Language</label>
              <input
                type="text"
                defaultValue="English"
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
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
              Structure your course into modules and add individual video, text, or quiz lessons.
            </p>
            <button
              onClick={handleAddSection}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1.5"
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
                {/* Module Header */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-1">
                    <span className="w-6 h-6 rounded-md bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {sIdx + 1}
                    </span>
                    <input
                      type="text"
                      value={section.title}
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
                </div>

                {/* Lessons in section */}
                <div className="space-y-2">
                  {section.lessons.map((lesson, lIdx) => (
                    <div
                      key={lesson.id}
                      className="p-3 bg-slate-50/70 rounded-2xl border border-slate-200/80 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <Video className="w-4 h-4 text-indigo-600 shrink-0" />
                        <input
                          type="text"
                          value={lesson.title}
                          onChange={(e) => handleUpdateLessonTitle(section.id, lesson.id, e.target.value)}
                          className="bg-transparent font-medium text-slate-800 outline-none w-full"
                        />
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[10px] text-slate-400">
                          {Math.round(lesson.duration_seconds / 60)} mins
                        </span>
                        <button
                          onClick={() => handleRemoveLesson(section.id, lesson.id)}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {(!section.lessons || section.lessons.length === 0) && (
                    <p className="text-[11px] text-slate-400 italic p-2">
                      No lessons added to this module yet.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Pricing & Media */}
      {activeTab === 'pricing' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Regular Price ($ USD)</label>
              <input
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Discounted Price ($ USD)</label>
              <input
                type="number"
                step="0.01"
                value={discountPrice || ''}
                onChange={(e) => setDiscountPrice(parseFloat(e.target.value) || undefined)}
                placeholder="Optional promotional price"
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Thumbnail Cover Image URL</label>
            <input
              type="text"
              value={thumbnail}
              onChange={(e) => setThumbnail(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none font-mono text-[11px]"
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
