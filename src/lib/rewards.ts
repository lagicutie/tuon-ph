// XP, levels, streaks and badges (T-004). The rules live with the Edge Functions so the
// server awards exactly what the app shows.
import type { UserStats } from '../../supabase/functions/_shared/rewards';

export {
  BADGES,
  EMPTY_STATS,
  goalMetToday,
  levelFor,
  manilaDate,
  shownStreak,
  XP_RULES,
} from '../../supabase/functions/_shared/rewards';
export type { AttemptReward, BadgeKey, UserStats } from '../../supabase/functions/_shared/rewards';

export type EarnedBadge = { badge: string; earned_at: string };

export type Rewards = {
  /** Null until the student finishes their first quiz. */
  stats: UserStats | null;
  badges: EarnedBadge[];
};
