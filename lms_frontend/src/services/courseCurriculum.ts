import type { AxiosInstance } from 'axios';
import type { CourseSection } from '../types';

// The course PATCH endpoint replaces its entire curriculum. Use the individual
// resources for edits so existing lesson IDs and their progress are preserved.
export async function prepareCurriculumUpdate(client: AxiosInstance, courseId: number, sections: CourseSection[]) {
  const { data } = await client.get(`/api/admin/courses/${courseId}/`);
  const original: CourseSection[] = Array.isArray(data.sections) ? data.sections : [];
  if (!Array.isArray(data.sections)) throw new Error('Could not verify the existing curriculum. Reload the course before saving.');
  const oldSections = new Map(original.map(section => [section.id, section]));
  const snapshot = (items: CourseSection[]) => JSON.stringify(items.map(section => ({
    id: section.id, title: section.title, description: section.description || '', published: Boolean(section.is_published),
    lessons: (section.lessons || []).map(lesson => ({
      id: lesson.id, title: lesson.title, description: lesson.description || '',
      duration: Number(lesson.duration_seconds) || 0, preview: Boolean(lesson.is_preview),
      published: Boolean(lesson.is_published),
      url: lesson.video_url || lesson.attachment_url || (lesson as any).content_url || '',
    })),
  })));
  if (snapshot(original) === snapshot(sections)) return async () => {};
  const lessonOwners = new Map(original.flatMap(section => (section.lessons || []).map(lesson => [lesson.id, section.id] as const)));
  for (const section of sections) {
    for (const lesson of section.lessons || []) {
      if (lessonOwners.has(lesson.id) && lessonOwners.get(lesson.id) !== section.id) {
        throw new Error('Moving existing lessons between modules is not supported in this editor.');
      }
    }
  }
  const retainedSections = new Set(sections.filter(section => oldSections.has(section.id)).map(section => section.id));
  const removedSections = original.filter(section => !retainedSections.has(section.id));
  const removedLessons = original.filter(section => retainedSections.has(section.id)).flatMap(section => {
    const next = sections.find(item => item.id === section.id)!;
    const ids = new Set((next.lessons || []).map(lesson => lesson.id));
    return (section.lessons || []).filter(lesson => !ids.has(lesson.id));
  });
  if (removedSections.length || removedLessons.length) {
    const confirmed = window.confirm(`Remove ${removedSections.length} module(s) and ${removedLessons.length} individual lesson(s)? Removing lessons also removes their recorded student progress.`);
    if (!confirmed) throw new Error('Curriculum changes were cancelled.');
  }

  return async () => {
    // Temporary positions avoid unique-constraint conflicts when items are reordered.
    const sectionBase = Math.max(0, ...original.map(section => Number((section as any).position ?? section.sort_order) || 0), sections.length) + 1;
    for (const section of removedSections) await client.delete(`/api/admin/sections/${section.id}/`);
    for (const [index, section] of original.filter(item => retainedSections.has(item.id)).entries()) {
      await client.patch(`/api/admin/sections/${section.id}/`, { position: sectionBase + index });
    }
    for (const [index, section] of sections.entries()) {
      const existing = oldSections.get(section.id);
      const sectionPayload = { course: courseId, title: section.title, description: section.description || '', position: index, is_published: section.is_published };
      const sectionId = existing
        ? (await client.patch(`/api/admin/sections/${section.id}/`, sectionPayload)).data.id
        : (await client.post('/api/admin/sections/', sectionPayload)).data.id;
      if (existing && snapshot([existing]) === snapshot([section])) continue;
      const oldLessons = new Map((existing?.lessons || []).map(lesson => [lesson.id, lesson]));
      const nextLessons = section.lessons || [];
      const nextIds = new Set(nextLessons.map(lesson => lesson.id));
      for (const lesson of oldLessons.values()) {
        if (!nextIds.has(lesson.id)) await client.delete(`/api/admin/lessons/${lesson.id}/`);
      }
      const lessonBase = Math.max(0, ...Array.from(oldLessons.values()).map(lesson => Number((lesson as any).position ?? lesson.sort_order) || 0), nextLessons.length) + 1;
      for (const [offset, lesson] of Array.from(oldLessons.values()).filter(item => nextIds.has(item.id)).entries()) {
        await client.patch(`/api/admin/lessons/${lesson.id}/`, { position: lessonBase + offset });
      }
      for (const [position, lesson] of nextLessons.entries()) {
        const previous = oldLessons.get(lesson.id);
        const payload: Record<string, unknown> = {
          section: sectionId, title: lesson.title, description: lesson.description || '',
          duration_seconds: Number(lesson.duration_seconds) || 0, position,
          is_preview: Boolean(lesson.is_preview), is_published: Boolean(lesson.is_published),
        };
        const url = lesson.video_url || lesson.attachment_url || (lesson as any).content_url || '';
        const previousUrl = previous?.video_url || previous?.attachment_url || (previous as any)?.content_url || '';
        if (!previous || url !== previousUrl) payload.content_url = url;
        if (previous) await client.patch(`/api/admin/lessons/${lesson.id}/`, payload);
        else await client.post('/api/admin/lessons/', payload);
      }
    }
  };
}
