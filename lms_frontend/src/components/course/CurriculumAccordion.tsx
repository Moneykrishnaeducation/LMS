import React, { useState } from 'react';
import { ChevronDown, ChevronUp, PlayCircle, FileText, CheckCircle2, Lock, HelpCircle, Presentation } from 'lucide-react';
import { CourseSection, CourseLesson } from '../../types';

interface CurriculumAccordionProps {
  sections: CourseSection[];
  activeLessonId?: number;
  onSelectLesson?: (lesson: CourseLesson) => void;
  isEnrolled?: boolean;
}

export const CurriculumAccordion: React.FC<CurriculumAccordionProps> = ({
  sections,
  activeLessonId,
  onSelectLesson,
  isEnrolled = false,
}) => {
  const [openSections, setOpenSections] = useState<Record<number, boolean>>({
    [sections[0]?.id || 0]: true,
  });

  const toggleSection = (id: number) => {
    setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    return `${mins}m`;
  };

  const getLessonIcon = (type: string) => {
    switch (type) {
      case 'video':
        return <PlayCircle className="w-4 h-4 text-indigo-600 shrink-0" />;
      case 'pdf':
        return <FileText className="w-4 h-4 text-rose-500 shrink-0" />;
      case 'ppt':
        return <Presentation className="w-4 h-4 text-amber-500 shrink-0" />;
      case 'quiz':
        return <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" />;
      default:
        return <FileText className="w-4 h-4 text-slate-500 shrink-0" />;
    }
  };

  return (
    <div className="space-y-3">
      {sections.map((section, idx) => {
        const isOpen = openSections[section.id] ?? false;
        const lessons = section.lessons || [];
        const totalDuration = lessons.reduce((acc, l) => acc + (l.duration_seconds || 0), 0);

        return (
          <div key={section.id} className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
            {/* Header */}
            <button
              onClick={() => toggleSection(section.id)}
              className="w-full flex items-center justify-between p-4 bg-slate-50/70 hover:bg-slate-100/70 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="w-6 h-6 rounded-md bg-white border border-slate-200 text-xs font-bold text-slate-600 flex items-center justify-center">
                  {idx + 1}
                </span>
                <div>
                  <h4 className="font-semibold text-slate-900 text-sm">
                    {section.title}
                  </h4>
                  <span className="text-[11px] text-slate-500">
                    {lessons.length} lectures • {formatDuration(totalDuration)}
                  </span>
                </div>
              </div>

              {isOpen ? (
                <ChevronUp className="w-4 h-4 text-slate-500" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500" />
              )}
            </button>

            {/* Lessons list */}
            {isOpen && (
              <div className="divide-y divide-slate-100 bg-white">
                {lessons.map((lesson) => {
                  const isActive = activeLessonId === lesson.id;
                  const canAccess = isEnrolled || lesson.is_preview;

                  return (
                    <div
                      key={lesson.id}
                      onClick={() => canAccess && onSelectLesson && onSelectLesson(lesson)}
                      className={`flex items-center justify-between p-3.5 px-4 text-xs transition-colors ${
                        canAccess ? 'cursor-pointer hover:bg-indigo-50/40' : 'opacity-70 bg-slate-50/40'
                      } ${isActive ? 'bg-indigo-50 font-semibold text-indigo-900 border-l-4 border-indigo-600' : 'text-slate-700'}`}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0 pr-3">
                        {lesson.is_completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          getLessonIcon(lesson.lesson_type)
                        )}
                        <span className="truncate">{lesson.title}</span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {lesson.is_preview && !isEnrolled && (
                          <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                            Preview
                          </span>
                        )}
                        {!canAccess && (
                          <Lock className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        <span className="text-slate-400 text-[11px]">
                          {formatDuration(lesson.duration_seconds)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
