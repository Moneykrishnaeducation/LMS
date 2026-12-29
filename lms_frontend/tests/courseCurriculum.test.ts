import { describe, expect, test } from 'bun:test';
import { prepareCurriculumUpdate } from '../src/services/courseCurriculum';
import type { CourseSection } from '../src/types';

const curriculum = (): CourseSection[] => [{
  id: 4, course_id: 1, title: 'Module', sort_order: 0, is_published: true,
  lessons: [{ id: 8, section_id: 4, title: 'Lesson', lesson_type: 'video', duration_seconds: 60,
    sort_order: 0, is_preview: false, is_downloadable: false, is_published: true }],
}];

function clientFor(sections: CourseSection[]) {
  const calls: { method: string; url: string; body?: unknown }[] = [];
  const client = {
    get: async () => ({ data: { sections } }),
    patch: async (url: string, body: unknown) => { calls.push({ method: 'patch', url, body }); return { data: { id: Number(url.split('/').at(-2)) } }; },
    post: async (url: string, body: unknown) => { calls.push({ method: 'post', url, body }); return { data: { id: 99 } }; },
    delete: async (url: string) => { calls.push({ method: 'delete', url }); },
  };
  return { client: client as any, calls };
}

describe('curriculum updates', () => {
  test('unchanged curriculum makes no resource writes', async () => {
    const { client, calls } = clientFor(curriculum());
    const save = await prepareCurriculumUpdate(client, 1, curriculum());
    await save();
    expect(calls).toEqual([]);
  });

  test('editing retains the existing lesson and section IDs', async () => {
    const { client, calls } = clientFor(curriculum());
    const edited = curriculum();
    edited[0].lessons[0].title = 'Updated';
    const save = await prepareCurriculumUpdate(client, 1, edited);
    await save();
    expect(calls.some(call => call.method === 'patch' && call.url === '/api/admin/lessons/8/')).toBe(true);
    expect(calls.some(call => call.method === 'delete' || call.method === 'post')).toBe(false);
  });

  test('cancelled removal performs no writes', async () => {
    const { client, calls } = clientFor(curriculum());
    Object.defineProperty(globalThis, 'window', { value: { confirm: () => false }, configurable: true });
    await expect(prepareCurriculumUpdate(client, 1, [])).rejects.toThrow('cancelled');
    expect(calls).toEqual([]);
  });
});
