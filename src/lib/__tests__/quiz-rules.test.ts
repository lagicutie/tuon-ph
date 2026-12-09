import { describe, expect, it } from '@jest/globals';

import {
  buildQuizPrompt,
  checkQuizItem,
  checkQuizItems,
  formatSourceText,
  parseQuizSettings,
  pickSections,
  typeMix,
  type QuizSettings,
  type RawQuizItem,
  type Section,
} from '../../../supabase/functions/_shared/quiz-rules';
import { quizSummaryText, toggleQuestionType } from '../quiz';

const settings: QuizSettings = { types: ['multiple_choice', 'true_false', 'identification', 'fill_blank'], count: 5, difficulty: 'medium' };
const pages = new Set([1, 2, 3]);

const mc = (overrides: Partial<RawQuizItem> = {}): RawQuizItem => ({
  type: 'multiple_choice',
  prompt: 'What is the powerhouse of the cell?',
  choices: ['Nucleus', 'Mitochondria', 'Ribosome', 'Golgi body'],
  answer: 'Mitochondria',
  accepted_answers: [],
  explanation: 'Page 2 says the mitochondria make energy for the cell.',
  source_page: 2,
  ...overrides,
});

describe('parseQuizSettings', () => {
  it('accepts valid settings and drops unknown types', () => {
    expect(parseQuizSettings({ types: ['true_false', 'essay'], count: 10, difficulty: 'hard' })).toEqual({
      settings: { types: ['true_false'], count: 10, difficulty: 'hard', language: 'en' },
    });
  });

  it('keeps a chosen explanation language and rejects unknown ones', () => {
    expect(parseQuizSettings({ types: ['true_false'], count: 5, difficulty: 'easy', language: 'taglish' })).toEqual({
      settings: { types: ['true_false'], count: 5, difficulty: 'easy', language: 'taglish' },
    });
    expect(parseQuizSettings({ types: ['true_false'], count: 5, difficulty: 'easy', language: 'hiligaynon' })).toHaveProperty(
      'settings.language',
      'hiligaynon',
    );
    expect(parseQuizSettings({ types: ['true_false'], count: 5, difficulty: 'easy', language: 'cebuano' })).toHaveProperty('error');
    expect(parseQuizSettings({ types: ['true_false'], count: 5, difficulty: 'easy', language: null })).toHaveProperty('error');
  });

  it('rejects missing types, odd counts and unknown difficulty', () => {
    expect(parseQuizSettings({ types: [], count: 5, difficulty: 'easy' })).toHaveProperty('error');
    expect(parseQuizSettings({ types: ['true_false'], count: 7, difficulty: 'easy' })).toHaveProperty('error');
    expect(parseQuizSettings({ types: ['true_false'], count: 5, difficulty: 'extreme' })).toHaveProperty('error');
    expect(parseQuizSettings(null)).toHaveProperty('error');
  });
});

describe('pickSections', () => {
  const make = (n: number, size: number): Section[] =>
    Array.from({ length: n }, (_, i) => ({ page: i + 1, position: i, content: 'x'.repeat(size) }));

  it('keeps everything from a short file', () => {
    expect(pickSections(make(5, 100), 1000)).toHaveLength(5);
  });

  it('samples a long file evenly and stays under the limit', () => {
    const picked = pickSections(make(100, 1000), 25_000);
    const total = picked.reduce((sum, s) => sum + s.content.length, 0);
    expect(total).toBeLessThanOrEqual(25_000);
    expect(picked.length).toBeGreaterThanOrEqual(20);
    expect(picked[0].page).toBeLessThan(10);
    expect(picked[picked.length - 1].page).toBeGreaterThan(90);
  });
});

describe('formatSourceText', () => {
  it('groups sections under their page number', () => {
    const text = formatSourceText([
      { page: 1, position: 0, content: 'A' },
      { page: 1, position: 1, content: 'B' },
      { page: 3, position: 2, content: 'C' },
    ]);
    expect(text).toBe('<page number="1">\nA\n\nB\n</page>\n\n<page number="3">\nC\n</page>');
  });
});

describe('typeMix and buildQuizPrompt', () => {
  it('splits the item count across the chosen types', () => {
    expect(typeMix({ types: ['multiple_choice', 'true_false'], count: 5, difficulty: 'easy' })).toMatchObject({
      multiple_choice: 3,
      true_false: 2,
      identification: 0,
    });
  });

  it('lists the valid pages and the previous problems', () => {
    const { user } = buildQuizPrompt(settings, '<page number="1">x</page>', [1, 2], ['Item 3 cites page 9.']);
    expect(user).toContain('Valid pages: 1, 2.');
    expect(user).toContain('Item 3 cites page 9.');
    expect(user).toContain('Write exactly 5 quiz items');
    expect(user).toContain('clear, simple English');
  });

  it('asks for explanations in the chosen language only', () => {
    const taglish = buildQuizPrompt({ ...settings, language: 'taglish' }, 'x', [1]).user;
    expect(taglish).toContain('natural Taglish');
    expect(taglish).toContain('keep the question, choices and answers in the language of the pages');
    expect(taglish).not.toContain('clear, simple English');
    expect(buildQuizPrompt({ ...settings, language: 'hiligaynon' }, 'x', [1]).user).toContain('Hiligaynon (Ilonggo)');
  });
});

describe('checkQuizItem', () => {
  it('accepts a good multiple choice item and uses the choice spelling for the answer', () => {
    const result = checkQuizItem(mc({ answer: ' mitochondria ' }), settings, pages);
    expect(result).toEqual({ item: expect.objectContaining({ answer: 'Mitochondria', choices: expect.any(Array) }) });
  });

  it('rejects multiple choice without exactly 4 distinct choices or a matching answer', () => {
    expect(checkQuizItem(mc({ choices: ['A', 'B', 'Mitochondria'] }), settings, pages)).toHaveProperty('problem');
    expect(checkQuizItem(mc({ choices: ['A', 'a', 'B', 'Mitochondria'] }), settings, pages)).toHaveProperty('problem');
    expect(checkQuizItem(mc({ answer: 'Chloroplast' }), settings, pages)).toHaveProperty('problem');
  });

  it('rejects choices that only differ by punctuation, case or accents (issue #1)', () => {
    expect(checkQuizItem(mc({ choices: ['Cell', 'Cell.', 'Atom', 'Gene'], answer: 'Cell' }), settings, pages)).toHaveProperty('problem');
    expect(checkQuizItem(mc({ choices: ['Niño', 'Nino', 'Atom', 'Gene'], answer: 'Atom' }), settings, pages)).toHaveProperty('problem');
    expect(checkQuizItem(mc({ choices: ['"Gene"', 'Gene', 'Atom', 'Cell'], answer: 'Atom' }), settings, pages)).toHaveProperty('problem');
  });

  it('matches the answer to its choice the same way answers are scored', () => {
    const result = checkQuizItem(mc({ answer: 'Mitochondria.' }), settings, pages);
    expect(result).toEqual({ item: expect.objectContaining({ answer: 'Mitochondria' }) });
  });

  it('rejects a page that is not in the file, and types that were not chosen', () => {
    expect(checkQuizItem(mc({ source_page: 9 }), settings, pages)).toHaveProperty('problem');
    expect(checkQuizItem(mc({ source_page: 1.5 }), settings, pages)).toHaveProperty('problem');
    const onlyTf: QuizSettings = { ...settings, types: ['true_false'] };
    expect(checkQuizItem(mc(), onlyTf, pages)).toHaveProperty('problem');
  });

  it('normalizes true or false answers', () => {
    const result = checkQuizItem(mc({ type: 'true_false', choices: [], answer: 'false' }), settings, pages);
    expect(result).toEqual({ item: expect.objectContaining({ answer: 'False', choices: ['True', 'False'] }) });
  });

  it('needs a blank in fill-in-the-blank and cleans accepted answers', () => {
    const base = mc({ type: 'fill_blank', choices: [], answer: 'ATP', accepted_answers: ['atp', 'adenosine triphosphate', ''] });
    expect(checkQuizItem({ ...base, prompt: 'Cells store energy as ATP.' }, settings, pages)).toHaveProperty('problem');
    const result = checkQuizItem({ ...base, prompt: 'Cells store energy as _____.' }, settings, pages);
    expect(result).toEqual({ item: expect.objectContaining({ accepted_answers: ['adenosine triphosphate'], choices: [] }) });
  });

  it('rejects empty explanations', () => {
    expect(checkQuizItem(mc({ explanation: '  ' }), settings, pages)).toHaveProperty('problem');
  });
});

describe('checkQuizItems', () => {
  const good = (i: number) => mc({ prompt: `Question number ${i}?` });

  it('passes with enough good items and trims extras', () => {
    const result = checkQuizItems([1, 2, 3, 4, 5, 6].map(good), settings, pages);
    expect(result.ok).toBe(true);
    expect(result.items).toHaveLength(5);
  });

  it('fails when bad or repeated items leave too few', () => {
    const result = checkQuizItems([good(1), good(1), good(2), good(3), mc({ prompt: 'Bad?', source_page: 50 })], settings, pages);
    expect(result.ok).toBe(false);
    expect(result.problems.join(' ')).toMatch(/repeats/);
    expect(result.problems.join(' ')).toMatch(/page 50/);
  });
});

describe('quiz display helpers', () => {
  it('always keeps at least one question type', () => {
    expect(toggleQuestionType(['true_false'], 'true_false')).toEqual(['true_false']);
    expect(toggleQuestionType(['true_false'], 'multiple_choice')).toEqual(['multiple_choice', 'true_false']);
  });

  it('summarizes a quiz', () => {
    expect(quizSummaryText({ item_count: 10, settings: { types: ['multiple_choice', 'true_false'], count: 10, difficulty: 'medium' } })).toBe(
      '10 items · Medium · Multiple choice, True or false · English',
    );
    expect(quizSummaryText({ item_count: 5, settings: { types: ['true_false'], count: 5, difficulty: 'easy', language: 'hiligaynon' } })).toBe(
      '5 items · Easy · True or false · Hiligaynon',
    );
  });
});
