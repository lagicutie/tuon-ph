import { describe, expect, it } from '@jest/globals';

import { computeProgress, isMastered, latestAnswers, masteryLabel, type ProgressAttempt } from '../progress';

const bio = { id: 's-bio', name: 'Biology' };
const files = [
  { id: 'f-cells', name: 'Cells.pdf', subject: bio },
  { id: 'f-dna', name: 'DNA.pdf', subject: bio },
  { id: 'f-stats', name: 'Stats.pdf', subject: { id: 's-stat', name: 'Statistics' } },
];
// Items 1–4 from Cells (pages 2, 2, 4, 5), 5–6 from DNA (page 1), 7 from Stats (page 3).
const items = [
  { id: 1, file_id: 'f-cells', source_page: 2 },
  { id: 2, file_id: 'f-cells', source_page: 2 },
  { id: 3, file_id: 'f-cells', source_page: 4 },
  { id: 4, file_id: 'f-cells', source_page: 5 },
  { id: 5, file_id: 'f-dna', source_page: 1 },
  { id: 6, file_id: 'f-dna', source_page: 1 },
  { id: 7, file_id: 'f-stats', source_page: 3 },
];

function attempt(at: string, answers: [number, boolean][], isRetry = false): ProgressAttempt {
  return { created_at: at, is_retry: isRetry, answers: answers.map(([item_id, correct]) => ({ item_id, correct })) };
}

const full = attempt('2026-12-09T01:00:00Z', [[1, false], [2, false], [3, false], [4, true]]);
const retry = attempt('2026-12-09T02:00:00Z', [[1, true], [2, false], [3, false]], true);

describe('latestAnswers', () => {
  it('keeps the latest answer to each question, whatever order the attempts come in', () => {
    const latest = latestAnswers([retry, full]);
    expect(latest.get(1)).toBe(true);
    expect(latest.get(2)).toBe(false);
    expect(latest.get(4)).toBe(true);
  });
});

describe('computeProgress', () => {
  it('works out mastery per file and per subject from the latest answers', () => {
    const p = computeProgress({ attempts: [full, retry, attempt('2026-12-09T03:00:00Z', [[5, true], [6, true]])], items, files, longestStreak: 2 });
    expect(p.byFile['f-cells']).toEqual({ correct: 2, answered: 4, percent: 50 });
    expect(p.byFile['f-dna']).toEqual({ correct: 2, answered: 2, percent: 100 });
    expect(p.byFile['f-stats']).toBeUndefined(); // not started
    expect(p.subjects).toHaveLength(1);
    expect(p.subjects[0]).toMatchObject({ name: 'Biology', mastery: { correct: 4, answered: 6, percent: 67 } });
  });

  it('raises mastery when a retry fixes a missed item', () => {
    const before = computeProgress({ attempts: [full], items, files, longestStreak: 0 });
    const after = computeProgress({ attempts: [full, retry], items, files, longestStreak: 0 });
    expect(before.byFile['f-cells'].percent).toBe(25);
    expect(after.byFile['f-cells'].percent).toBe(50);
  });

  it('lists the pages with the most questions still missed, and drops fixed ones', () => {
    const p = computeProgress({ attempts: [full, retry], items, files, longestStreak: 0 });
    const cells = p.subjects[0].files.find((f) => f.id === 'f-cells');
    expect(cells?.weakPages).toEqual([
      { page: 2, missed: 1 },
      { page: 4, missed: 1 },
    ]);
    const allRight = attempt('2026-12-09T05:00:00Z', [[2, true], [3, true]], true);
    const fixed = computeProgress({ attempts: [full, retry, allRight], items, files, longestStreak: 0 });
    expect(fixed.subjects[0].files[0].weakPages).toEqual([]);
  });

  it('shows at most 3 weak pages, most missed first', () => {
    const manyItems = [1, 2, 3, 4, 5].map((page, i) => ({ id: 100 + i, file_id: 'f-cells', source_page: page }));
    const extra = { id: 200, file_id: 'f-cells', source_page: 5 };
    const a = attempt('2026-12-09T01:00:00Z', [...manyItems, extra].map((it) => [it.id, false] as [number, boolean]));
    const p = computeProgress({ attempts: [a], items: [...manyItems, extra], files, longestStreak: 0 });
    expect(p.subjects[0].files[0].weakPages.map((w) => w.page)).toEqual([5, 1, 2]);
  });

  it('ignores answers to questions from deleted files', () => {
    const p = computeProgress({ attempts: [attempt('2026-12-09T01:00:00Z', [[999, true]])], items, files, longestStreak: 0 });
    expect(p.subjects).toEqual([]);
    expect(p.hasData).toBe(true);
  });

  it('counts milestones', () => {
    const p = computeProgress({ attempts: [full, retry], items, files, longestStreak: 4 });
    expect(p.milestones).toEqual({ quizzesFinished: 1, questionsAnswered: 7, bestStreak: 4, filesMastered: 0 });
  });

  it('has no data for a new student', () => {
    const p = computeProgress({ attempts: [], items: [], files, longestStreak: 0 });
    expect(p.hasData).toBe(false);
    expect(p.subjects).toEqual([]);
  });
});

describe('masteryLabel and isMastered', () => {
  it('labels mastery and needs 5 answers to count as mastered', () => {
    expect(masteryLabel({ correct: 2, answered: 5, percent: 40 })).toBe('Just started');
    expect(masteryLabel({ correct: 3, answered: 5, percent: 60 })).toBe('Getting there');
    expect(masteryLabel({ correct: 4, answered: 5, percent: 80 })).toBe('Mastered');
    expect(masteryLabel({ correct: 2, answered: 2, percent: 100 })).toBe('Getting there');
    expect(isMastered({ correct: 4, answered: 5, percent: 80 })).toBe(true);
    expect(isMastered({ correct: 2, answered: 2, percent: 100 })).toBe(false);
  });
});
