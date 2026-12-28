import React, { useState } from 'react';
import { 
  ChevronDown, 
  ChevronUp, 
  PlayCircle, 
  FileText, 
  CheckCircle2, 
  Lock, 
  HelpCircle, 
  Presentation,
  Play,
  Clock,
  Sparkles
} from 'lucide-react';
import { CourseSection, CourseLesson } from '../../types';
import { formatClockDuration } from '../../utils/duration';

interface CurriculumAccordionProps {
  sections: CourseSection[];
  activeLessonId?: number;
  onSelectLesson?: (lesson: CourseLesson) => void;
  isEnrolled?: boolean;
  completedLessonIds?: Set<number>;
}

export const CurriculumAccordion: React.FC<CurriculumAccordionProps> = ({
  sections,
  activeLessonId,
  onSelectLesson,
  isEnrolled = false,
  completedLessonIds,
}) => {
  const [openSections, setOpenSections] = useState<Record<number, boolean>>(() => {
    // Open first section by default
    const map: Record<number, boolean> = {};
    sections.forEach((s, idx) => {
      map[s.id] = idx === 0;
    });
    return map;
  });

  const toggleSection = (id: number) => {
    setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const formatDuration = (seconds: number) => {
    return formatClockDuration(seconds);
  };

  const getLessonIcon = (type: string, isCompleted: boolean) => {
    if (isCompleted) {
      return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />;
    }

    switch (type) {
      case 'video':
        return <PlayCircle className="w-4 h-4 text-teal-600 shrink-0" aria-hidden="true" />;
      case 'pdf':
        return <FileText className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />;
      case 'ppt':
        return <Presentation className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />;
      case 'quiz':
        return <HelpCircle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />;
      default:
        return <FileText className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />;
    }
  };

  const getLessonTypeLabel = (type: string) => {
    switch (type) {
      case 'video':
        return 'Video';
      case 'pdf':
        return 'PDF Notes';
      case 'ppt':
        return 'Slide Deck';
      case 'quiz':
        return 'Quiz Assessment';
      default:
        return 'Lecture';
    }
  };

  return (
    <div className="space-y-3.5">
      {sections.map((section, idx) => {
        const isOpen = openSections[section.id] ?? false;
        const lessons = section.lessons || [];
        const totalDuration = lessons.reduce((acc, l) => acc + (l.duration_seconds || 0), 0);
        
        // Count completed lessons in this module
        const completedInModule = lessons.filter(
          l => (completedLessonIds && completedLessonIds.has(l.id)) || l.is_completed
        ).length;
        const isModuleCompleted = lessons.length > 0 && completedInModule === lessons.length;

        const formattedIndex = String(idx + 1).padStart(2, '0');

        return (
          <div 
            key={section.id} 
            className="border border-slate-200/90 rounded-2xl overflow-hidden bg-white shadow-2xs transition-all hover:border-slate-300"
          >
            {/* Module Accordion Header */}
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={`curriculum-section-${section.id}`}
              onClick={() => toggleSection(section.id)}
              className="w-full flex items-center justify-between p-4 sm:p-5 bg-gradient-to-r from-slate-50/90 via-slate-50/50 to-white hover:bg-slate-100/60 transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 pr-4">
                {/* Number Badge */}
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 border transition-all ${
                  isModuleCompleted
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-teal-50 text-teal-700 border-teal-100/90 shadow-2xs'
                }`}>
                  {isModuleCompleted ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <span>{formattedIndex}</span>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Module {idx + 1}
                    </span>
                    {isModuleCompleted && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.2 rounded-full border border-emerald-200">
                        Completed
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm sm:text-base leading-snug line-clamp-1">
                    {section.title}
                  </h4>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5">
                    <span>{lessons.length} lecture{lessons.length !== 1 ? 's' : ''}</span>
                    <span className="w-1 h-1 rounded-full bg-slate-300" />
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                      {formatDuration(totalDuration)}
                    </span>
                    {lessons.length > 0 && isEnrolled && (
                      <>
                        <span className="w-1 h-1 rounded-full bg-slate-300" />
                        <span className={completedInModule > 0 ? 'text-teal-700 font-semibold' : 'text-slate-400'}>
                          {completedInModule}/{lessons.length} completed
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Toggle Chevron */}
              <div className="w-8 h-8 rounded-lg bg-slate-100/80 hover:bg-slate-200 text-slate-600 flex items-center justify-center shrink-0 transition-colors">
                {isOpen ? (
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
            </button>

            {/* Lessons List Inside Module */}
            {isOpen && (
              <div id={`curriculum-section-${section.id}`} className="divide-y divide-slate-100 bg-white border-t border-slate-100 lms-fade-in">
                {lessons.map((lesson, lIdx) => {
                  const isActive = activeLessonId === lesson.id;
                  const isCompleted = Boolean((completedLessonIds && completedLessonIds.has(lesson.id)) || lesson.is_completed);
                  const canAccess = isEnrolled || lesson.is_preview;

                  return (
                    <div
                      key={lesson.id}
                      role={canAccess && onSelectLesson ? 'button' : undefined}
                      tabIndex={canAccess && onSelectLesson ? 0 : undefined}
                      onClick={() => canAccess && onSelectLesson && onSelectLesson(lesson)}
                      onKeyDown={(e) => {
                        if (canAccess && onSelectLesson && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          onSelectLesson(lesson);
                        }
                      }}
                      className={`flex items-center justify-between p-3.5 sm:p-4 text-xs transition-all ${
                        canAccess ? 'cursor-pointer hover:bg-teal-50/40 group' : 'opacity-70 bg-slate-50/40'
                      } ${isActive ? 'bg-teal-50/80 font-bold text-teal-950 border-l-4 border-teal-600' : 'text-slate-700'}`}
                    >
                      {/* Left: Icon, Number, Title & Type */}
                      <div className="flex items-center gap-3 flex-1 min-w-0 pr-4">
                        <span className="text-[11px] font-semibold text-slate-400 w-4 text-right shrink-0">
                          {lIdx + 1}.
                        </span>

                        <div className="shrink-0">
                          {getLessonIcon(lesson.lesson_type, isCompleted)}
                        </div>

                        <div className="min-w-0">
                          <p className={`text-xs font-semibold truncate ${
                            isActive ? 'text-teal-700 font-bold' : isCompleted ? 'text-slate-800' : 'text-slate-700 group-hover:text-teal-700'
                          }`}>
                            {lesson.title}
                          </p>
                          <span className="text-[10px] text-slate-400 font-normal">
                            {getLessonTypeLabel(lesson.lesson_type)}
                          </span>
                        </div>
                      </div>

                      {/* Right: Duration, Preview Badge & Actions */}
                      <div className="flex items-center gap-3 shrink-0">
                        {isCompleted && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            Passed
                          </span>
                        )}

                        {lesson.is_preview && !isEnrolled && (
                          <span className="text-[10px] font-bold text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">
                            Free Preview
                          </span>
                        )}

                        {!canAccess && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            <span>Locked</span>
                          </span>
                        )}

                        <span className="text-slate-400 text-[11px] font-medium min-w-[32px] text-right">
                          {formatDuration(lesson.duration_seconds)}
                        </span>

                        {canAccess && (
                          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 group-hover:bg-teal-700 group-hover:text-white transition-all text-[11px] font-bold shadow-2xs opacity-0 group-hover:opacity-100">
                            <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                            <span>{isCompleted ? 'Review' : 'Play'}</span>
                          </span>
                        )}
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

export default CurriculumAccordion;
