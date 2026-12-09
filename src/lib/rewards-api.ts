import type { Rewards, UserStats } from '@/lib/rewards';
import { supabase } from '@/lib/supabase';

/** The signed-in student's XP, streak and badges (read-only; the server writes them). */
export async function getRewards(): Promise<Rewards> {
  const [statsRes, badgesRes] = await Promise.all([
    supabase
      .from('user_stats')
      .select('xp, quizzes_finished, current_streak, longest_streak, last_goal_date, version')
      .maybeSingle(),
    supabase.from('user_badges').select('badge, earned_at').order('earned_at'),
  ]);
  if (statsRes.error) throw statsRes.error;
  if (badgesRes.error) throw badgesRes.error;
  return { stats: (statsRes.data as UserStats | null) ?? null, badges: badgesRes.data ?? [] };
}
