/** Quiz types and display helpers (ticket T-002). The rules live with the server code. */

import {
  DIFFICULTIES,
  EXPLANATION_LANGUAGES,
  ITEM_COUNTS,
  QUESTION_TYPES,
  type Difficulty,
  type ExplanationLanguage,
  type ItemCount,
  type QuestionType,
  type QuizSettings,
} from '../../supabase/functions/_shared/quiz-rules';

export { DIFFICULTIES, EXPLANATION_LANGUAGES, ITEM_COUNTS, QUESTION_TYPES };
export type { Difficulty, ExplanationLanguage, ItemCount, QuestionType, QuizSettings };
export { isCorrect, missedItems, normalizeAnswer, scoreAttempt } from '../../supabase/functions/_shared/quiz-answers';
export type { CheckedAnswer, GivenAnswer } from '../../supabase/functions/_shared/quiz-answers';

export const DEFAULT_QUIZ_SETTINGS: QuizSettings = {
  types: ['multiple_choice', 'true_false'],
  count: 10,
  difficulty: 'medium',
  language: 'en',
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  multiple_choice: 'Multiple choice',
  true_false: 'True or false',
  identification: 'Identification',
  fill_blank: 'Fill in the blank',
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export const LANGUAGE_LABELS: Record<ExplanationLanguage, string> = {
  en: 'English',
  taglish: 'Taglish',
  hiligaynon: 'Hiligaynon',
};

/** A quiz as listed under its file in the Library. */
export type QuizSummary = {
  id: string;
  settings: QuizSettings;
  item_count: number;
  created_at: string;
};

export type QuizItem = {
  id: number;
  type: QuestionType;
  prompt: string;
  choices: string[];
  answer: string;
  accepted_answers: string[];
  explanation: string;
  source_page: number;
  position: number;
};

export type Quiz = QuizSummary & {
  /** Set when Regenerate made a newer set; the old quiz and its scores are kept. */
  replaced_by: string | null;
  file: { id: string; name: string } | null;
  items: QuizItem[];
};

/** Adds or removes a question type, always keeping at least one. */
export function toggleQuestionType(types: readonly QuestionType[], type: QuestionType): QuestionType[] {
  if (types.includes(type)) return types.length > 1 ? types.filter((t) => t !== type) : [...types];
  return QUESTION_TYPES.filter((t) => t === type || types.includes(t));
}

/** "10 items · Medium · Multiple choice, True or false · Taglish" (older quizzes: English). */
export function quizSummaryText(quiz: Pick<QuizSummary, 'settings' | 'item_count'>): string {
  const types = quiz.settings.types.map((t) => QUESTION_TYPE_LABELS[t]).join(', ');
  const language = LANGUAGE_LABELS[quiz.settings.language ?? 'en'];
  return `${quiz.item_count} items · ${DIFFICULTY_LABELS[quiz.settings.difficulty]} · ${types} · ${language}`;
}
