import type { Course } from '../types';

export function studentLearningPath(course: Course, lastLessonId?: number, progress = 0, review = false): string {
  const lessons = (course.sections || []).flatMap(section => section.lessons || []);
  const knownLast = lastLessonId && lessons.some(lesson => lesson.id === lastLessonId) ? lastLessonId : undefined;
  const lessonId = knownLast || ((review || progress <= 0) ? lessons[0]?.id : undefined);
  return lessonId ? `/learn/${course.id}/lesson/${lessonId}` : `/student/course/${course.id}`;
}
