import React, { useEffect, useState } from 'react';
import { 
  Layers, 
  Plus, 
  Trash2, 
  CheckCircle,
  Save,
  Lock,
  Eye,
  AlertCircle,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseSection, CourseLesson } from '../../types';
import { LessonMediaUploader } from '../../components/course/LessonMediaUploader';
import { useAuth } from '../../context/AuthContext';

type ApiLessonRecord = CourseLesson & {
  section?: number;
  section_title?: string;
  course_id?: number;
  course_title?: string;
  position?: number;
  content_url?: string;
  youtube_url?: string;
};

const mergeCourseWithLessons = (course: Course, apiLessons: ApiLessonRecord[]): Course => {
  if (!apiLessons.length) {
    return course;
  }

  const sectionMap = new Map<number, CourseSection>();
  for (const sec of course.sections || []) {
    sectionMap.set(sec.id, { ...sec, lessons: [] });
  }

  for (const raw of apiLessons) {
    const secId = Number(raw.section ?? raw.section_id);
    if (!Number.isFinite(secId)) continue;

    if (!sectionMap.has(secId)) {
      sectionMap.set(secId, {
        id: secId,
        course_id: raw.course_id ?? course.id,
        title: raw.section_title || `Module ${sectionMap.size + 1}`,
        sort_order: sectionMap.size + 1,
        is_published: true,
        lessons: [],
      });
    }

    const section = sectionMap.get(secId)!;
    const normalizedLesson: CourseLesson = {
      ...raw,
      section_id: secId,
      lesson_type: raw.lesson_type || 'video',
      duration_seconds: Number(raw.duration_seconds) || 0,
      sort_order: Number(raw.sort_order ?? raw.position ?? section.lessons.length),
      is_preview: Boolean(raw.is_preview),
      is_downloadable: Boolean(raw.is_downloadable),
      is_published: Boolean(raw.is_published),
      video_url: raw.video_url || raw.content_url || '',
    };
    section.lessons.push(normalizedLesson);
  }

  const mergedSections = Array.from(sectionMap.values())
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id)
    .map((sec) => ({
      ...sec,
      lessons: (sec.lessons || []).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id),
    }));

  return { ...course, sections: mergedSections };
};

export const StaffLessons: React.FC = () => {
  const { user, role } = useAuth();
  const isAdmin = role === 'admin' || Boolean(user?.is_superuser);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [currentCourse, setCurrentCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadCourseLessons = async (courseId: number, fallbackCourse?: Course) => {
    const [detailed, lessons] = await Promise.all([
      api.getCourseById(courseId),
      api.getLessons({ course: courseId }).catch(() => [] as ApiLessonRecord[]),
    ]);
    const baseCourse = detailed || fallbackCourse || null;
    if (!baseCourse) return null;
    return mergeCourseWithLessons(baseCourse, lessons as ApiLessonRecord[]);
  };

  useEffect(() => {
    const load = async () => {
      try {
        setErrorMessage(null);
        const data = await api.getCourses();
        setCourses(data);
        if (data.length > 0) {
          setSelectedCourseId(data[0].id);
          const merged = await loadCourseLessons(data[0].id, data[0]);
          setCurrentCourse(merged);
        }
      } catch (err) {
        console.error('Failed to load courses:', err);
        setErrorMessage('Failed to load courses and lessons. Please refresh and try again.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSelectCourse = async (courseId: number) => {
    setSelectedCourseId(courseId);
    setLoading(true);
    setSaveSuccess(false);
    setErrorMessage(null);
    try {
      const fallback = courses.find((c) => c.id === courseId);
      const merged = await loadCourseLessons(courseId, fallback);
      setCurrentCourse(merged);
    } catch (err) {
      console.error('Failed to load course details:', err);
      setErrorMessage('Failed to load curriculum for the selected course. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddSection = () => {
    if (!currentCourse) return;
    const curSections = currentCourse.sections || [];
    const newSection: CourseSection = {
      id: Date.now(),
      course_id: currentCourse.id,
      title: `Module ${curSections.length + 1}`,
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
          title: `Lesson ${curLessons.length + 1}`,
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
    });
    setCurrentCourse({ ...currentCourse, sections: updatedSections });
  };

  const handleRemoveLesson = async (sectionId: number, lessonId: number) => {
    if (!currentCourse) return;
    // Existing persisted lessons have database IDs (< 1e12); delete via API endpoint
    if (isAdmin && lessonId < 1e12) {
      try {
        await api.deleteLesson(lessonId);
      } catch (err) {
        console.error('Failed to delete lesson:', err);
        setErrorMessage('Failed to delete lesson. Please try again.');
        return;
      }
    }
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
    if (!currentCourse || !isAdmin) return;
    setSaving(true);
    setSaveSuccess(false);
    setErrorMessage(null);
    try {
      const sections = currentCourse.sections || [];
      for (const section of sections) {
        if (section.id >= 1e12) continue;
        const lessons = section.lessons || [];
        for (let idx = 0; idx < lessons.length; idx++) {
          const lesson = lessons[idx];
          const rawLesson = lesson as ApiLessonRecord;
          const payload = {
            section: section.id,
            title: lesson.title,
            description: lesson.description || '',
            content_url: lesson.video_url || rawLesson.youtube_url || rawLesson.content_url || '',
            duration_seconds: Number(lesson.duration_seconds) || 0,
            position: idx,
            is_preview: Boolean(lesson.is_preview),
            is_published: Boolean(lesson.is_published),
          };
          if (lesson.id < 1e12) {
            await api.updateLesson(lesson.id, payload);
          } else {
            await api.createLesson(payload);
          }
        }
      }

      const refreshed = await loadCourseLessons(currentCourse.id, currentCourse);
      if (refreshed) {
        setCurrentCourse(refreshed);
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      console.error('Failed to save curriculum:', err);
      setErrorMessage('Error updating curriculum. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const totalSections = currentCourse?.sections?.length || 0;
  const totalLessons = (currentCourse?.sections || []).reduce(
    (total, section) => total + (section.lessons?.length || 0),
    0
  );

  return (
    <div className="space-y-6 pb-12">
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-950 via-teal-950 to-teal-900 px-5 py-6 sm:px-8 sm:py-8 text-white shadow-xl shadow-teal-950/10">
        <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="absolute bottom-[-9rem] left-1/3 h-64 w-64 rounded-full bg-teal-300/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-teal-400/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-teal-100 backdrop-blur">
              <Layers className="h-3.5 w-3.5" />
              {isAdmin ? 'Curriculum Studio' : 'Curriculum Viewer (Read Only)'}
            </div>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {isAdmin ? 'Build your learning experience' : 'Course Lessons & Video Library'}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-teal-50/75">
              {isAdmin
                ? 'Organize modules, add engaging lessons, and publish video or document resources for your students.'
                : 'View course modules, watch lecture videos, and inspect downloadable resources. Only Administrators can upload videos or edit lessons.'}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block">
              <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-teal-200/70">
                Active program
              </span>
              <select
                value={selectedCourseId ?? ''}
                onChange={(e) => handleSelectCourse(Number(e.target.value))}
                className="h-11 min-w-64 max-w-full rounded-xl border border-white/15 bg-white/10 px-3.5 text-sm font-bold text-white outline-none backdrop-blur focus:border-teal-300"
              >
                {courses.map(c => (
                  <option className="text-slate-900" key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            </label>
            {isAdmin ? (
              <button
                onClick={handleSaveCurriculum}
                disabled={saving || loading}
                className="h-11 shrink-0 rounded-xl bg-teal-600 px-5 text-sm font-bold text-white shadow-lg shadow-teal-950/30 transition hover:bg-teal-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Saving changes...' : 'Save curriculum'}
              </button>
            ) : (
              <div className="h-11 shrink-0 rounded-xl border border-amber-400/30 bg-amber-500/15 px-4 text-xs font-bold text-amber-100 flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-amber-300" />
                <span>View Only • Admin Uploads</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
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

      {saveSuccess && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">
          <CheckCircle className="h-5 w-5 text-emerald-600" />
          Curriculum published successfully
        </div>
      )}

      {currentCourse && (
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Modules</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{totalSections}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lessons</p>
            <p className="mt-1 text-2xl font-black text-slate-900">{totalLessons}</p>
          </div>
          <div className="col-span-2 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Program status</p>
            <div className="mt-2 flex items-center gap-2 text-sm font-bold text-emerald-900">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Ready for curriculum updates
            </div>
          </div>
        </section>
      )}

      {/* Curriculum breakdown */}
      {loading ? (
        <div className="h-48 animate-pulse rounded-3xl border border-slate-200 bg-slate-100" />
      ) : !currentCourse?.sections || currentCourse.sections.length === 0 ? (
        <div className="space-y-4 rounded-3xl border border-dashed border-teal-200 bg-white p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50">
            <Layers className="h-7 w-7 text-teal-700" />
          </div>
          <div>
            <h2 className="font-black text-slate-900">
              {isAdmin ? 'Create your first module' : 'No modules uploaded yet'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {isAdmin
                ? 'Start structuring this program into easy-to-follow sections.'
                : 'Administrators have not uploaded curriculum modules for this course yet.'}
            </p>
          </div>
          {isAdmin && (
            <button
              onClick={handleAddSection}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-teal-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create first module
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-lg font-black text-slate-900">Course curriculum</p>
              <p className="mt-0.5 text-xs text-slate-500">{totalSections} modules · {totalLessons} lessons</p>
            </div>
            {isAdmin ? (
              <button
                onClick={handleAddSection}
                className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-800 transition hover:bg-teal-100 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add module
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                <Eye className="h-3.5 w-3.5" />
                View Only
              </span>
            )}
          </div>

          {currentCourse.sections.map((section, sIdx) => (
            <div key={section.id} className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-sm font-black text-teal-900">
                    {sIdx + 1}
                  </span>
                  {isAdmin ? (
                    <input
                      type="text"
                      value={section.title}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!currentCourse) return;
                        const nextSections = (currentCourse.sections || []).map(s => s.id === section.id ? { ...s, title: val } : s);
                        setCurrentCourse({ ...currentCourse, sections: nextSections });
                      }}
                      className="min-w-0 flex-1 border-b border-transparent bg-transparent px-1 text-sm font-black text-slate-900 outline-none focus:border-teal-500"
                      placeholder="Module Title..."
                    />
                  ) : (
                    <span className="min-w-0 flex-1 truncate px-1 text-sm font-black text-slate-900">
                      {section.title}
                    </span>
                  )}
                  <span className="hidden shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-500 sm:inline">
                    {(section.lessons || []).length} lessons
                  </span>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleAddLesson(section.id)}
                      className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-teal-800 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add lesson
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
                {(section.lessons || []).map((lesson) => (
                  <LessonMediaUploader
                    key={lesson.id}
                    lesson={lesson}
                    readOnly={!isAdmin}
                    onUpdate={(updates) => handleUpdateLesson(section.id, lesson.id, updates)}
                    onDelete={() => handleRemoveLesson(section.id, lesson.id)}
                  />
                ))}
                {(!section.lessons || section.lessons.length === 0) && (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500">
                    No lessons in this module yet. Add a video, PDF, or presentation.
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
