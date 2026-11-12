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
  Clock
} from 'lucide-react';
import { api } from '../../services/api';
import { Course, CourseSection, CourseLesson } from '../../types';

export const StaffLessons: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<number>(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await api.getCourses();
      setCourses(data);
      if (data.length > 0) setSelectedCourseId(data[0].id);
      setLoading(false);
    };
    load();
  }, []);

  const currentCourse = courses.find(c => c.id === selectedCourseId) || courses[0];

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
            Lesson & Module Manager
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Organize modules, upload video lectures, toggle preview flags, and sequence learning steps.
          </p>
        </div>

        {/* Course selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 font-medium">Active Program:</span>
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(Number(e.target.value))}
            className="text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none shadow-2xs"
          >
            {courses.map(c => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Curriculum breakdown */}
      {loading ? (
        <div className="h-48 bg-slate-200 rounded-3xl animate-pulse"></div>
      ) : !currentCourse?.sections || currentCourse.sections.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-3xl border border-slate-200 space-y-3">
          <Layers className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="text-xs text-slate-500">No curriculum modules created yet for this program.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {currentCourse.sections.map((section, sIdx) => (
            <div key={section.id} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 font-black text-xs flex items-center justify-center">
                    {sIdx + 1}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{section.title}</h3>
                    <span className="text-[11px] text-slate-400">{(section.lessons || []).length} Lectures</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {(section.lessons || []).map((lesson) => (
                  <div
                    key={lesson.id}
                    className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      {lesson.lesson_type === 'video' ? (
                        <Video className="w-4 h-4 text-indigo-600 shrink-0" />
                      ) : lesson.lesson_type === 'quiz' ? (
                        <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                      <div>
                        <p className="font-bold text-slate-900">{lesson.title}</p>
                        <p className="text-[10px] text-slate-400 capitalize">{lesson.lesson_type} lecture</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {lesson.is_preview && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          Free Preview
                        </span>
                      )}
                      <span className="text-[11px] text-slate-500 font-medium">
                        {Math.round(lesson.duration_seconds / 60)} mins
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
