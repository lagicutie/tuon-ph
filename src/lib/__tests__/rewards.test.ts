import { describe, expect, it } from '@jest/globals';

import {
  addDays,
  computeReward,
  EMPTY_STATS,
  goalMetToday,
  levelFor,
  manilaDate,
  manilaDayStart,
  shownStreak,
  type RewardInput,
  type UserStats,
} from '../../../supabase/functions/_shared/rewards';

const TODAY = '2026-12-09';

function input(over: Partial<RewardInput> = {}): RewardInput {
  return { stats: EMPTY_STATS, earned: [], isRetry: false, score: 3, total: 5, rewardedToday: 0, today: TODAY, ...over };
}

function stats(over: Partial<UserStats>): UserStats {
  return { ...EMPTY_STATS, version: 1, ...over };
}

describe('Philippine dates', () => {
  it('uses UTC+8 for the calendar day', () => {
    expect(manilaDate(new Date('2026-12-09T15:59:00Z'))).toBe('2026-12-09');
    expect(manilaDate(new Date('2026-12-09T16:00:00Z'))).toBe('2026-12-10');
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('gives the UTC start of a Philippine day', () => {
    expect(manilaDayStart('2026-12-09')).toBe('2026-12-08T16:00:00.000Z');
  });
});

describe('levelFor', () => {
  it('starts at level 1 and goes up every 100 XP', () => {
    expect(levelFor(0)).toEqual({ level: 1, intoLevel: 0, perLevel: 100 });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100)).toEqual({ level: 2, intoLevel: 0, perLevel: 100 });
    expect(levelFor(250)).toEqual({ level: 3, intoLevel: 50, perLevel: 100 });
  });
});

describe('shownStreak and goalMetToday', () => {
  it('keeps the streak through yesterday and breaks it after a missed day', () => {
    expect(shownStreak({ current_streak: 4, last_goal_date: TODAY }, TODAY)).toBe(4);
    expect(shownStreak({ current_streak: 4, last_goal_date: '2026-12-08' }, TODAY)).toBe(4);
    expect(shownStreak({ current_streak: 4, last_goal_date: '2026-12-07' }, TODAY)).toBe(0);
    expect(shownStreak({ current_streak: 0, last_goal_date: null }, TODAY)).toBe(0);
  });

  it('says whether the goal is done today', () => {
    expect(goalMetToday({ last_goal_date: TODAY }, TODAY)).toBe(true);
    expect(goalMetToday({ last_goal_date: '2026-12-08' }, TODAY)).toBe(false);
  });
});

describe('computeReward', () => {
  it('gives 20 XP, a 1-day streak and the first-quiz badge for a first quiz', () => {
    const r = computeReward(input());
    expect(r).toMatchObject({ xp: 20, baseXp: 20, bonusXp: 0, capped: false, goalJustMet: true, newBadges: ['first_quiz'] });
    expect(r.stats).toMatchObject({ xp: 20, quizzes_finished: 1, current_streak: 1, longest_streak: 1, last_goal_date: TODAY });
  });

  it('adds the perfect bonus and badge for a perfect full quiz', () => {
    const r = computeReward(input({ score: 5, total: 5, earned: ['first_quiz'] }));
    expect(r).toMatchObject({ xp: 30, baseXp: 20, bonusXp: 10, newBadges: ['perfect_score'] });
  });

  it('gives retry rounds 5 XP, no perfect bonus, and does not count them as quizzes', () => {
    const r = computeReward(input({ isRetry: true, score: 2, total: 2, stats: stats({ xp: 20, quizzes_finished: 1 }), earned: ['first_quiz'] }));
    expect(r).toMatchObject({ xp: 5, bonusXp: 0, newBadges: [] });
    expect(r.stats.quizzes_finished).toBe(1);
  });

  it('stops giving XP after 3 rewarded attempts of a quiz in a day, but still meets the goal', () => {
    const r = computeReward(input({ rewardedToday: 3, score: 5, total: 5 }));
    expect(r).toMatchObject({ xp: 0, baseXp: 0, bonusXp: 0, capped: true, goalJustMet: true });
    expect(computeReward(input({ rewardedToday: 2 })).capped).toBe(false);
  });

  it('adds to the streak once per day and continues from yesterday', () => {
    const sameDay = computeReward(input({ stats: stats({ current_streak: 2, longest_streak: 2, last_goal_date: TODAY }) }));
    expect(sameDay).toMatchObject({ goalJustMet: false });
    expect(sameDay.stats.current_streak).toBe(2);

    const nextDay = computeReward(input({ stats: stats({ current_streak: 2, longest_streak: 2, last_goal_date: '2026-12-08' }), earned: ['first_quiz'] }));
    expect(nextDay.stats).toMatchObject({ current_streak: 3, longest_streak: 3 });
    expect(nextDay.newBadges).toEqual(['streak_3']);
  });

  it('starts the streak again at 1 after a missed day but keeps the longest', () => {
    const r = computeReward(input({ stats: stats({ current_streak: 5, longest_streak: 5, last_goal_date: '2026-12-07' }) }));
    expect(r.stats).toMatchObject({ current_streak: 1, longest_streak: 5 });
  });

  it('awards the 7-day and 10-quiz badges, and only once', () => {
    const r = computeReward(
      input({ stats: stats({ current_streak: 6, longest_streak: 6, quizzes_finished: 9, last_goal_date: '2026-12-08' }), earned: ['first_quiz', 'streak_3'] }),
    );
    expect(r.newBadges).toEqual(['streak_7', 'ten_quizzes']);
    const again = computeReward(input({ stats: r.stats, earned: ['first_quiz', 'streak_3', 'streak_7', 'ten_quizzes'] }));
    expect(again.newBadges).toEqual([]);
  });

  it('reports a level up', () => {
    expect(computeReward(input({ stats: stats({ xp: 90 }), earned: ['first_quiz'] })).levelUp).toBe(true);
    expect(computeReward(input({ stats: stats({ xp: 50 }), earned: ['first_quiz'] })).levelUp).toBe(false);
  });

  it('keeps the version it read, so the database can check it', () => {
    expect(computeReward(input({ stats: stats({ version: 7 }) })).stats.version).toBe(7);
  });
});
