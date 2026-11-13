import React, { useEffect, useState } from 'react';
import { 
  Layers, 
  Plus, 
  Video, 
  FileText, 
  HelpCircle, 
  Trash2, 
  Edit2, 
  CheckCircle,
  Eye,
  Clock,
  Save,
  Link as LinkIcon,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseSection, CourseLesson } from '../../types';
import { LessonMediaUploader } from '../../components/course/LessonMediaUploader';

export const StaffLessons: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number>(1);
  const [currentCourse, setCurrentCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [expandedLessons, setExpandedLessons] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const load = async () => {
      const data = await api.getCourses();
      setCourses(data);
      if (data.length > 0) {
        setSelectedCourseId(data[0].id);
        const detailed = await api.getCourseById(data[0].id);
        setCurrentCourse(detailed || data[0]);
      }
      setLoading(false);
    };
    load();
  }, []);

  const handleSelectCourse = async (courseId: number) => {
    setSelectedCourseId(courseId);
    setLoading(true);
    setSaveSuccess(false);
    try {
      const detailed = await api.getCourseById(courseId);
      setCurrentCourse(detailed);
    } finally {
      setLoading(false);
    }
  };

  const toggleLessonExpand = (lessonId: number) => {
    setExpandedLessons(prev => ({
      ...prev,
      [lessonId]: !prev[lessonId]
    }));
  };

  const handleAddSection = () => {
    if (!currentCourse) return;
    const curSections = currentCourse.sections || [];
    const newSection: CourseSection = {
      id: Date.now(),
      course_id: currentCourse.id,
      title: `Module ${curSections.length + 1}: New Topic`,
      sort_order: curSections.length + 1,
      is_published: true,
      lessons: []
    };
    setCurrentCourse({
      ...currentCourse,
      sections: [...curSections, newSection]
    });
  };

  const handleRemoveSection = (sectionId: number) => {
    if (!currentCourse) return;
    setCurrentCourse({
      ...currentCourse,
      sections: (currentCourse.sections || []).filter(s => s.id !== sectionId)
    });
  };

  const handleAddLesson = (sectionId: number) => {
    if (!currentCourse) return;
    const newLessonId = Date.now();
    const updatedSections = (currentCourse.sections || []).map(section => {
      if (section.id === sectionId) {
        const curLessons = section.lessons || [];
        const newLesson: CourseLesson = {
          id: newLessonId,
          section_id: sectionId,
          title: `Lesson ${curLessons.length + 1}: New Lecture`,
          lesson_type: 'video',
          duration_seconds: 600,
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
    });
    setExpandedLessons(prev => ({ ...prev, [newLessonId]: true }));
    setCurrentCourse({ ...currentCourse, sections: updatedSections });
  };

  const handleRemoveLesson = (sectionId: number, lessonId: number) => {
    if (!currentCourse) return;
    const updatedSections = (currentCourse.sections || []).map(section => {
      if (section.id === sectionId) {
        return {
          ...section,
          lessons: section.lessons.filter(l => l.id !== lessonId)
        };
      }
      return section;
    });
    setCurrentCourse({ ...currentCourse, sections: updatedSections });
  };

  const handleUpdateLesson = (sectionId: number, lessonId: number, updates: Partial<CourseLesson>) => {
    if (!currentCourse) return;
    const updatedSections = (currentCourse.sections || []).map(section => {
      if (section.id === sectionId) {
        return {
          ...section,
          lessons: section.lessons.map(l => l.id === lessonId ? { ...l, ...updates } : l)
        };
      }
      return section;
    });
    setCurrentCourse({ ...currentCourse, sections: updatedSections });
  };

  const handleSaveCurriculum = async () => {
    if (!currentCourse) return;
    setSaving(true);
    setSaveSuccess(false);
    try {
      const updated = await api.updateCourse(currentCourse.id, {
        sections: currentCourse.sections,
      });
      if (updated && updated.sections) {
        setCurrentCourse(updated);
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      console.error('Failed to save curriculum:', err);
      alert('Error updating curriculum. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold mb-2">
            <Layers className="w-3.5 h-3.5" />
            <span>Curriculum Studio</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Lesson & Video Manager
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Add modules, configure video URLs (MP4, YouTube, Vimeo), set lesson durations, and publish live to students.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Program:</span>
            <select
              value={selectedCourseId}
              onChange={(e) => handleSelectCourse(Number(e.target.value))}
              className="text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none shadow-2xs max-w-xs truncate"
            >
              {courses.map(c => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>

          {saveSuccess && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200 animate-fadeIn">
              <CheckCircle className="w-4 h-4 text-emerald-600" />
              <span>Published to Students!</span>
            </div>
          )}

          <button
            onClick={handleSaveCurriculum}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Curriculum'}</span>
          </button>
        </div>
      </div>

      {/* Curriculum breakdown */}
      {loading ? (
        <div className="h-48 bg-slate-200 rounded-3xl animate-pulse"></div>
      ) : !currentCourse?.sections || currentCourse.sections.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-3xl border border-slate-200 space-y-4">
          <Layers className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-xs text-slate-500">No curriculum modules created yet for this program.</p>
          <button
            onClick={handleAddSection}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Module</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">
              Curriculum Modules ({(currentCourse.sections || []).length})
            </span>
            <button
              onClick={handleAddSection}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Module</span>
            </button>
          </div>

          {currentCourse.sections.map((section, sIdx) => (
            <div key={section.id} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 gap-3">
                <div className="flex items-center gap-2.5 flex-1">
                  <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 font-black text-xs flex items-center justify-center shrink-0">
                    {sIdx + 1}
                  </span>
                  <input
                    type="text"
                    value={section.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!currentCourse) return;
                      const nextSections = (currentCourse.sections || []).map(s => s.id === section.id ? { ...s, title: val } : s);
                      setCurrentCourse({ ...currentCourse, sections: nextSections });
                    }}
                    className="text-sm font-bold text-slate-900 bg-transparent border-b border-transparent focus:border-indigo-400 outline-none flex-1 px-1"
                    placeholder="Module Title..."
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {(section.lessons || []).length} Lectures
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleAddLesson(section.id)}
                    className="px-3 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Lecture</span>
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

              <div className="space-y-3">
                {(section.lessons || []).map((lesson) => (
                  <LessonMediaUploader
                    key={lesson.id}
                    lesson={lesson}
                    onUpdate={(updates) => handleUpdateLesson(section.id, lesson.id, updates)}
                    onDelete={() => handleRemoveLesson(section.id, lesson.id)}
                  />
                ))}
                {(!section.lessons || section.lessons.length === 0) && (
                  <p className="text-[11px] text-slate-400 italic p-3 text-center bg-slate-50 rounded-xl">
                    No lectures added to this module yet. Click "Add Lecture" above to upload videos, PDFs, or PPTs.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
