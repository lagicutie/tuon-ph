import { FunctionsHttpError } from '@supabase/supabase-js';

import type { CheckedAnswer, GivenAnswer, Quiz, QuizSettings } from '@/lib/quiz';
import type { AttemptReward } from '@/lib/rewards';
import { supabase } from '@/lib/supabase';

/**
 * Asks the server to make a quiz from a Ready file. With `replaceQuizId`, the
 * old quiz is deleted once the new one is saved (Regenerate). Resolves with the new quiz id.
 */
export async function generateQuiz(fileId: string, settings: QuizSettings, replaceQuizId?: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ quizId: string }>('generate-quiz', {
    body: { fileId, settings, replaceQuizId },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.json().catch(() => null);
      throw new Error(details?.error ?? "Couldn't make the quiz. Try again.");
    }
    throw error;
  }
  if (!data?.quizId) throw new Error("Couldn't make the quiz. Try again.");
  return data.quizId;
}

export type SubmittedAttempt = {
  attemptId: string;
  score: number;
  total: number;
  answers: CheckedAnswer[];
  /** XP, streak and badges from this round; null if the reward couldn't be saved. */
  reward: AttemptReward | null;
};

/**
 * Saves a finished round. The server re-checks every answer and returns the
 * official score; `isRetry` marks a "missed items only" round.
 */
export async function submitQuizAttempt(
  quizId: string,
  answers: GivenAnswer[],
  isRetry: boolean,
): Promise<SubmittedAttempt> {
  const { data, error } = await supabase.functions.invoke<SubmittedAttempt>('submit-quiz-attempt', {
    body: { quizId, answers, isRetry },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const details = await error.context.json().catch(() => null);
      throw new Error(details?.error ?? 'Could not save your score. Try again.');
    }
    throw error;
  }
  if (!data) throw new Error('Could not save your score. Try again.');
  return data;
}

/** Loads a saved quiz with its questions (no AI call). */
export async function getQuiz(id: string): Promise<Quiz | null> {
  const { data, error } = await supabase
    .from('quizzes')
    .select(
      'id, settings, item_count, created_at, replaced_by, file:files(id, name), items:quiz_items(id, type, prompt, choices, answer, accepted_answers, explanation, source_page, position)',
    )
    .eq('id', id)
    .order('position', { referencedTable: 'quiz_items' })
    .maybeSingle();
  if (error) throw error;
  return data as unknown as Quiz | null;
}
