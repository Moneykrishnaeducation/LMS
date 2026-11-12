import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  ArrowLeft, 
  Save, 
  Plus, 
  Trash2, 
  Video, 
  Layout, 
  Settings, 
  Layers,
  CheckCircle2
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseSection, CourseLesson, CourseLevel } from '../../types';

export const StaffCourseEdit: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<'details' | 'curriculum' | 'pricing'>('details');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Form State
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnail, setThumbnail] = useState('');
  const [level, setLevel] = useState<CourseLevel>('beginner');
  const [price, setPrice] = useState<number>(49.99);
  const [discountPrice, setDiscountPrice] = useState<number | undefined>(29.99);
  const [sections, setSections] = useState<CourseSection[]>([]);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      const course = await api.getCourseById(id);
      if (course) {
        setTitle(course.title);
        setSubtitle(course.subtitle || '');
        setDescription(course.description);
        setThumbnail(course.thumbnail);
        setLevel(course.course_level);
        setPrice(course.price);
        setDiscountPrice(course.discount_price);
        setSections(course.sections || []);
      }
      setLoading(false);
    };
    load();
  }, [id]);

  const handleAddSection = () => {
    const newSection: CourseSection = {
      id: Date.now(),
      course_id: Number(id),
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
          title: `Lesson ${curLessons.length + 1}: Architectural Topic`,
          lesson_type: 'video',
          duration_seconds: 480,
          sort_order: curLessons.length + 1,
          is_preview: false,
          is_downloadable: false,
          is_published: true,
          video_url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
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

  const handleSaveCourse = async () => {
    if (!id) return;
    setSaving(true);
    try {
      await api.updateCourse(Number(id), {
        title,
        subtitle,
        description,
        thumbnail,
        course_level: level,
        price,
        discount_price: discountPrice,
        sections,
      });
      navigate('/staff/my-courses');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-xs text-slate-400">Loading course curriculum...</div>;
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <Link
            to="/staff/my-courses"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              Edit Program Curriculum
            </h1>
            <p className="text-xs text-slate-500">{title}</p>
          </div>
        </div>

        <button
          onClick={handleSaveCourse}
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 transition-all disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Updating...' : 'Save Curriculum Changes'}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('details')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors ${
            activeTab === 'details' ? 'border-b-2 border-indigo-600 text-indigo-600 font-bold' : 'text-slate-500'
          }`}
        >
          <Layout className="w-4 h-4" />
          <span>1. Program Metadata</span>
        </button>
        <button
          onClick={() => setActiveTab('curriculum')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors ${
            activeTab === 'curriculum' ? 'border-b-2 border-indigo-600 text-indigo-600 font-bold' : 'text-slate-500'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>2. Curriculum Modules ({sections.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('pricing')}
          className={`flex items-center gap-2 pb-3 px-3 transition-colors ${
            activeTab === 'pricing' ? 'border-b-2 border-indigo-600 text-indigo-600 font-bold' : 'text-slate-500'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>3. Pricing & Cover Media</span>
        </button>
      </div>

      {activeTab === 'details' && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-2xs space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Course Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Subtitle</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">Description</label>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 outline-none leading-relaxed"
            />
          </div>
        </div>
      )}

      {activeTab === 'curriculum' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 font-medium">Add and arrange your lessons and modules.</p>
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
              <div key={section.id} className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs space-y-4">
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
                      className="font-bold text-sm text-slate-900 bg-transparent outline-none w-full"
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
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {section.lessons.map((lesson) => (
                    <div
                      key={lesson.id}
                      className="p-3 bg-slate-50/70 rounded-2xl border border-slate-200/80 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <Video className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span className="font-medium text-slate-800">{lesson.title}</span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {Math.round(lesson.duration_seconds / 60)} mins
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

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
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800">Discounted Price ($ USD)</label>
              <input
                type="number"
                step="0.01"
                value={discountPrice || ''}
                onChange={(e) => setDiscountPrice(parseFloat(e.target.value) || undefined)}
                className="w-full px-4 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none font-bold"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
