import { describe, expect, test } from 'bun:test';
import { safeHttpsUrl } from '../src/utils/externalUrl';
import { normalizeAdminQuiz } from '../src/services/adminApiAdapter';

describe('student links and quiz data', () => {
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
