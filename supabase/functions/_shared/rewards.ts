// Tuon PH T-004: XP, levels, streaks and badges. Pure rules with no imports, shared
// by the submit-quiz-attempt Edge Function (which awards them) and the app (which
// shows them), and covered by src/lib/__tests__/rewards.test.ts.

export const XP_RULES = {
  /** Finishing a full quiz. */
  quiz: 20,
  /** Extra for getting every answer right in a full quiz. */
  perfectBonus: 10,
  /** Finishing a "Retry missed items only" round. */
  retry: 5,
  /** Attempts of the same quiz that earn XP per day; later ones still save the score. */
  rewardedAttemptsPerQuizPerDay: 3,
  /** XP needed for each level. */
  perLevel: 100,
} as const;

export const BADGES = [
  { key: 'first_quiz', emoji: '🎯', title: 'First quiz', how: 'Finish your first quiz.' },
  { key: 'perfect_score', emoji: '💯', title: 'Perfect score', how: 'Get every answer right in a quiz.' },
  { key: 'streak_3', emoji: '🔥', title: '3-day streak', how: 'Meet your daily goal 3 days in a row.' },
  { key: 'streak_7', emoji: '🏆', title: '7-day streak', how: 'Meet your daily goal 7 days in a row.' },
  { key: 'ten_quizzes', emoji: '📚', title: '10 quizzes', how: 'Finish 10 quizzes.' },
] as const;

export type BadgeKey = (typeof BADGES)[number]['key'];
export const BADGE_KEYS: readonly BadgeKey[] = BADGES.map((b) => b.key);

/** One row of public.user_stats. Dates are Philippine calendar days, 'YYYY-MM-DD'. */
export type UserStats = {
  xp: number;
  quizzes_finished: number;
  current_streak: number;
  longest_streak: number;
  last_goal_date: string | null;
  /** Bumped on every change, so two saves at once can't overwrite each other. */
  version: number;
};

export const EMPTY_STATS: UserStats = {
  xp: 0,
  quizzes_finished: 0,
  current_streak: 0,
  longest_streak: 0,
  last_goal_date: null,
  version: 0,
};

/** The Philippines is UTC+8 all year (no daylight saving). */
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The Philippine calendar day of a moment, as 'YYYY-MM-DD'. */
export function manilaDate(at: Date): string {
  return new Date(at.getTime() + MANILA_OFFSET_MS).toISOString().slice(0, 10);
}

/** 'YYYY-MM-DD' plus (or minus) whole days. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** When a Philippine day starts, as an ISO time in UTC (for database filters). */
export function manilaDayStart(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - MANILA_OFFSET_MS).toISOString();
}

/** Level 1 starts at 0 XP; each level takes XP_RULES.perLevel. */
export function levelFor(xp: number): { level: number; intoLevel: number; perLevel: number } {
  const safe = Math.max(0, Math.floor(xp));
  return {
    level: Math.floor(safe / XP_RULES.perLevel) + 1,
    intoLevel: safe % XP_RULES.perLevel,
    perLevel: XP_RULES.perLevel,
  };
}

/** The streak to show today: it's broken (0) once a whole day passes without meeting the goal. */
export function shownStreak(stats: Pick<UserStats, 'current_streak' | 'last_goal_date'>, today: string): number {
  if (!stats.last_goal_date) return 0;
  return stats.last_goal_date >= addDays(today, -1) ? stats.current_streak : 0;
}

/** The daily goal: finish at least one quiz (or retry round) that day. */
export function goalMetToday(stats: Pick<UserStats, 'last_goal_date'>, today: string): boolean {
  return stats.last_goal_date === today;
}

export type RewardInput = {
  stats: UserStats;
  /** Badges the student already has. */
  earned: readonly string[];
  isRetry: boolean;
  score: number;
  total: number;
  /** Earlier attempts of this quiz today that earned XP (not counting this one). */
  rewardedToday: number;
  /** Philippine day of this attempt, 'YYYY-MM-DD'. */
  today: string;
};

export type Reward = {
  /** XP this attempt earned in total (base + bonus). */
  xp: number;
  baseXp: number;
  bonusXp: number;
  /** True when the daily XP limit for this quiz was reached, so this attempt earned none. */
  capped: boolean;
  /** Stats after this attempt (same version; the database bumps it). */
  stats: UserStats;
  newBadges: BadgeKey[];
  /** True when this attempt met today's goal for the first time today. */
  goalJustMet: boolean;
  levelUp: boolean;
};

/** Works out what one saved attempt earns. */
export function computeReward({ stats, earned, isRetry, score, total, rewardedToday, today }: RewardInput): Reward {
  const capped = rewardedToday >= XP_RULES.rewardedAttemptsPerQuizPerDay;
  const perfect = total > 0 && score === total;
  const baseXp = capped ? 0 : isRetry ? XP_RULES.retry : XP_RULES.quiz;
  const bonusXp = capped || isRetry || !perfect ? 0 : XP_RULES.perfectBonus;
  const xp = baseXp + bonusXp;

  // Streak: counted once per day; continues from yesterday, otherwise starts again at 1.
  const goalJustMet = stats.last_goal_date !== today;
  let currentStreak = stats.current_streak;
  if (goalJustMet) {
    currentStreak = stats.last_goal_date === addDays(today, -1) ? stats.current_streak + 1 : 1;
  }

  const next: UserStats = {
    xp: stats.xp + xp,
    quizzes_finished: stats.quizzes_finished + (isRetry ? 0 : 1),
    current_streak: currentStreak,
    longest_streak: Math.max(stats.longest_streak, currentStreak),
    last_goal_date: today,
    version: stats.version,
  };

  const qualifies: Record<BadgeKey, boolean> = {
    first_quiz: next.quizzes_finished >= 1,
    perfect_score: !isRetry && perfect,
    streak_3: next.current_streak >= 3,
    streak_7: next.current_streak >= 7,
    ten_quizzes: next.quizzes_finished >= 10,
  };
  const newBadges = BADGE_KEYS.filter((key) => qualifies[key] && !earned.includes(key));

  return {
    xp,
    baseXp,
    bonusXp,
    capped,
    stats: next,
    newBadges,
    goalJustMet,
    levelUp: levelFor(next.xp).level > levelFor(stats.xp).level,
  };
}

/** What submit-quiz-attempt sends back to the app about the reward. */
export type AttemptReward = {
  xp: number;
  baseXp: number;
  bonusXp: number;
  capped: boolean;
  totalXp: number;
  level: number;
  levelUp: boolean;
  streak: number;
  goalJustMet: boolean;
  newBadges: BadgeKey[];
};
