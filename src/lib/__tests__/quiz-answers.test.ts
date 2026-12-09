import { describe, expect, it } from '@jest/globals';

import {
  isCorrect,
  missedItems,
  normalizeAnswer,
  scoreAttempt,
  type CheckableItem,
} from '../../../supabase/functions/_shared/quiz-answers';

const typed: CheckableItem = { id: 1, type: 'identification', answer: 'Photosynthesis', accepted_answers: [] };
const fill: CheckableItem = { id: 2, type: 'fill_blank', answer: 'ATP', accepted_answers: ['adenosine triphosphate'] };
const mc: CheckableItem = { id: 3, type: 'multiple_choice', answer: 'Mitochondria', accepted_answers: [] };
const tf: CheckableItem = { id: 4, type: 'true_false', answer: 'False', accepted_answers: [] };

describe('normalizeAnswer', () => {
  it('ignores case, extra spaces, quotes, accents and end punctuation', () => {
    expect(normalizeAnswer('  Photosynthesis. ')).toBe('photosynthesis');
    expect(normalizeAnswer('"Cell   wall"!')).toBe('cell wall');
    expect(normalizeAnswer('Niño')).toBe('nino');
    expect(normalizeAnswer('...')).toBe('');
  });

  it('keeps punctuation inside the answer', () => {
    expect(normalizeAnswer('H2O, water.')).toBe('h2o, water');
  });
});

describe('isCorrect', () => {
  it('accepts typed answers leniently', () => {
    expect(isCorrect(typed, 'photosynthesis')).toBe(true);
    expect(isCorrect(typed, 'PHOTOSYNTHESIS.')).toBe(true);
    expect(isCorrect(typed, 'photosynthesis process')).toBe(false);
  });

  it('accepts the other spellings for typed answers', () => {
    expect(isCorrect(fill, 'Adenosine Triphosphate')).toBe(true);
    expect(isCorrect(fill, 'atp')).toBe(true);
  });

  it('rejects empty answers', () => {
    expect(isCorrect(typed, '   ')).toBe(false);
  });

  it('checks multiple choice and true or false against the answer', () => {
    expect(isCorrect(mc, 'Mitochondria')).toBe(true);
    expect(isCorrect(mc, 'Nucleus')).toBe(false);
    expect(isCorrect(tf, 'False')).toBe(true);
    expect(isCorrect(tf, 'True')).toBe(false);
  });
});

describe('scoreAttempt and missedItems', () => {
  const items = [typed, fill, mc, tf];

  it('scores every item, counting unanswered ones as wrong', () => {
    const result = scoreAttempt(items, [
      { item_id: 1, given: 'Photosynthesis' },
      { item_id: 2, given: 'glucose' },
      { item_id: 3, given: 'Mitochondria' },
    ]);
    expect(result.score).toBe(2);
    expect(result.total).toBe(4);
    expect(result.checked.map((c) => c.correct)).toEqual([true, false, true, false]);
    expect(missedItems(items, result.checked).map((i) => i.id)).toEqual([2, 4]);
  });

  it('ignores answers for items outside the round', () => {
    const result = scoreAttempt([mc], [{ item_id: 3, given: 'Mitochondria' }, { item_id: 99, given: 'x' }]);
    expect(result).toMatchObject({ score: 1, total: 1 });
  });

  it('finds no missed items after a perfect round', () => {
    const result = scoreAttempt([mc, tf], [
      { item_id: 3, given: 'mitochondria' },
      { item_id: 4, given: 'false' },
    ]);
    expect(result.score).toBe(2);
    expect(missedItems([mc, tf], result.checked)).toEqual([]);
  });
});
