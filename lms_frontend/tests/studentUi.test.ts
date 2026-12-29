import { describe, expect, test } from 'bun:test';
import { safeHttpsUrl } from '../src/utils/externalUrl';
import { normalizeAdminQuiz } from '../src/services/adminApiAdapter';
import { studentLearningPath } from '../src/utils/studentLearningPath';
import type { Course } from '../src/types';

describe('student links and quiz data', () => {
  test('learning links avoid invented or unrelated lesson IDs', () => {
    const course = { id: 7, sections: [{ lessons: [{ id: 12 }, { id: 13 }] }] } as unknown as Course;
    expect(studentLearningPath(course)).toBe('/learn/7/lesson/12');
    expect(studentLearningPath(course, 13, 50)).toBe('/learn/7/lesson/13');
    expect(studentLearningPath(course, 99, 50)).toBe('/student/course/7');
    expect(studentLearningPath({ ...course, sections: [] })).toBe('/student/course/7');
  });
  test('meeting links require HTTPS', () => {
    expect(safeHttpsUrl('https://example.org/meeting')).toBe('https://example.org/meeting');
    expect(safeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpsUrl('http://example.org')).toBeNull();
    expect(safeHttpsUrl('')).toBeNull();
  });
  test('quiz points from the student serializer are retained', () => {
    const quiz = normalizeAdminQuiz({
      id: 3, course: 2, title: 'Quiz', questions: [
        { id: 5, question_text: 'Question', points: '2.50', options: [] },
      ],
    });
    expect(quiz.questions[0].marks).toBe(2.5);
    expect(quiz.total_marks).toBe(2.5);
  });
});
