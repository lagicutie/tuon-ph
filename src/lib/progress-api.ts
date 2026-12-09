import { computeProgress, type Progress, type ProgressAttempt, type ProgressFile } from '@/lib/progress';
import { supabase } from '@/lib/supabase';

type ItemRow = { id: number; source_page: number; quiz: { file_id: string } | null };

/**
 * The signed-in student's progress. Read through their own RLS policies: attempts,
 * questions (including quizzes replaced by Regenerate), files and stats.
 */
export async function getProgress(): Promise<Progress> {
  const [attemptsRes, itemsRes, filesRes, statsRes] = await Promise.all([
    supabase.from('quiz_attempts').select('created_at, is_retry, answers'),
    supabase.from('quiz_items').select('id, source_page, quiz:quizzes(file_id)'),
    supabase.from('files').select('id, name, subject:subjects(id, name)'),
    supabase.from('user_stats').select('longest_streak').maybeSingle(),
  ]);
  for (const res of [attemptsRes, itemsRes, filesRes, statsRes]) if (res.error) throw res.error;

  const items = ((itemsRes.data ?? []) as unknown as ItemRow[])
    .filter((row) => row.quiz)
    .map((row) => ({ id: row.id, source_page: row.source_page, file_id: row.quiz!.file_id }));

  return computeProgress({
    attempts: (attemptsRes.data ?? []) as unknown as ProgressAttempt[],
    items,
    files: (filesRes.data ?? []) as unknown as ProgressFile[],
    longestStreak: (statsRes.data as { longest_streak: number } | null)?.longest_streak ?? 0,
  });
}
