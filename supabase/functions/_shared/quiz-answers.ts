// Tuon PH T-003: checking a student's answers. No imports, so the app (instant
// feedback) and the submit-quiz-attempt Edge Function (the saved score) use the same rules.

export type CheckableItem = {
  id: number;
  type: string;
  answer: string;
  accepted_answers: string[];
};

export type GivenAnswer = { item_id: number; given: string };
export type CheckedAnswer = GivenAnswer & { correct: boolean };

/** Max length of one typed answer that is stored. */
export const MAX_GIVEN_CHARS = 200;

/**
 * Lenient form of an answer: letter case, accents, extra spaces, quotes and
 * final punctuation don't matter. "  Photosynthesis. " → "photosynthesis".
 */
export function normalizeAnswer(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // é → e, ñ → n
    .toLowerCase()
    .replace(/[“”"‘’'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s.,;:!?]+|[\s.,;:!?]+$/g, '')
    .trim();
}

/** True if the given answer is right for this item. */
export function isCorrect(item: CheckableItem, given: string): boolean {
  const answer = normalizeAnswer(given);
  if (!answer) return false;
  if (item.type === 'multiple_choice' || item.type === 'true_false') {
    // Choices are picked, not typed, so they must match the choice exactly (ignoring case/space).
    return answer === normalizeAnswer(item.answer);
  }
  return [item.answer, ...item.accepted_answers].some((a) => normalizeAnswer(a) === answer);
}

/**
 * Scores an attempt: one answer per item, in the order of `items`.
 * Items with no answer count as wrong.
 */
export function scoreAttempt(
  items: readonly CheckableItem[],
  answers: readonly GivenAnswer[],
): { score: number; total: number; checked: CheckedAnswer[] } {
  const byItem = new Map(answers.map((a) => [a.item_id, a.given]));
  const checked = items.map((item) => {
    const given = (byItem.get(item.id) ?? '').slice(0, MAX_GIVEN_CHARS);
    return { item_id: item.id, given, correct: isCorrect(item, given) };
  });
  return { score: checked.filter((c) => c.correct).length, total: items.length, checked };
}

/** The items answered wrong, in quiz order: the "Retry missed items only" round. */
export function missedItems<T extends { id: number }>(items: readonly T[], checked: readonly CheckedAnswer[]): T[] {
  const wrong = new Set(checked.filter((c) => !c.correct).map((c) => c.item_id));
  return items.filter((item) => wrong.has(item.id));
}
