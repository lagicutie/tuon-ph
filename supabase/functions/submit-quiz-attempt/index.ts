// Tuon PH T-003/T-004: saves a finished quiz attempt, then awards XP, the streak and
// badges. The score is worked out here from the saved quiz items, never taken from
// the app, and the reward rules live in ../_shared/rewards.ts.
//
// Deploy: npx supabase functions deploy submit-quiz-attempt --project-ref <ref>

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { MAX_GIVEN_CHARS, scoreAttempt, type GivenAnswer } from '../_shared/quiz-answers.ts';
import {
  computeReward,
  EMPTY_STATS,
  levelFor,
  manilaDate,
  manilaDayStart,
  type AttemptReward,
  type UserStats,
} from '../_shared/rewards.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Service key: legacy SUPABASE_SERVICE_ROLE_KEY, or the default key in SUPABASE_SECRET_KEYS. */
function serviceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    return keys.default ?? Object.values(keys)[0] ?? '';
  } catch {
    return '';
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_ANSWERS = 50;

/** Checks the answers sent by the app: [{ item_id: number, given: string }]. */
function parseAnswers(raw: unknown): GivenAnswer[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_ANSWERS) return null;
  const answers: GivenAnswer[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') return null;
    const { item_id, given } = entry as Record<string, unknown>;
    if (!Number.isInteger(item_id) || typeof given !== 'string') return null;
    if (answers.some((a) => a.item_id === item_id)) return null;
    answers.push({ item_id: item_id as number, given: given.slice(0, MAX_GIVEN_CHARS) });
  }
  return answers;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  // Admin client: bypasses RLS, so every query below checks ownership explicitly.
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user) return json({ error: 'Please log in again.' }, 401);

  let body: { quizId?: unknown; answers?: unknown; isRetry?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  const { quizId } = body;
  if (typeof quizId !== 'string' || !UUID.test(quizId)) return json({ error: 'Invalid quiz id.' }, 400);
  const answers = parseAnswers(body.answers);
  if (!answers) return json({ error: 'Invalid answers.' }, 400);
  const isRetry = body.isRetry === true;

  // The quiz must be the caller's.
  const { data: quiz, error: quizError } = await admin
    .from('quizzes')
    .select('id')
    .eq('id', quizId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (quizError) return json({ error: 'Could not load the quiz.' }, 500);
  if (!quiz) return json({ error: 'Quiz not found.' }, 404);

  const { data: items, error: itemsError } = await admin
    .from('quiz_items')
    .select('id, type, answer, accepted_answers')
    .eq('quiz_id', quizId)
    .order('position');
  if (itemsError || !items?.length) return json({ error: 'Could not load the quiz.' }, 500);

  // A full attempt covers every item; a retry round covers only the items it answered.
  const answeredIds = new Set(answers.map((a) => a.item_id));
  if (answers.some((a) => !items.some((item) => item.id === a.item_id))) {
    return json({ error: 'Invalid answers.' }, 400);
  }
  const roundItems = isRetry ? items.filter((item) => answeredIds.has(item.id)) : items;

  const { score, total, checked } = scoreAttempt(roundItems, answers);

  const { data: attempt, error: saveError } = await admin
    .from('quiz_attempts')
    .insert({ user_id: user.id, quiz_id: quizId, score, total, answers: checked, is_retry: isRetry })
    .select('id, created_at')
    .single();
  if (saveError || !attempt) {
    console.error('save attempt failed', saveError);
    return json({ error: 'Could not save your score. Try again.' }, 500);
  }

  // The score is saved even if the reward step fails; the app then just shows no XP.
  let reward: AttemptReward | null = null;
  try {
    reward = await awardAttempt(admin, {
      userId: user.id,
      quizId,
      attemptId: attempt.id,
      createdAt: attempt.created_at,
      isRetry,
      score,
      total,
    });
  } catch (e) {
    console.error('award reward failed', e);
  }

  return json({ attemptId: attempt.id, score, total, answers: checked, reward });
});

/** How many times to re-read and retry when another save changed the stats first. */
const MAX_REWARD_TRIES = 4;

/**
 * Works out and saves this attempt's XP, streak and badges. apply_quiz_reward only
 * writes if the stats are still the version read here; otherwise read again and redo.
 */
async function awardAttempt(
  admin: SupabaseClient,
  a: { userId: string; quizId: string; attemptId: string; createdAt: string; isRetry: boolean; score: number; total: number },
): Promise<AttemptReward> {
  const today = manilaDate(new Date(a.createdAt));

  for (let tryNo = 0; tryNo < MAX_REWARD_TRIES; tryNo++) {
    const [statsRes, badgesRes, rewardedRes] = await Promise.all([
      admin
        .from('user_stats')
        .select('xp, quizzes_finished, current_streak, longest_streak, last_goal_date, version')
        .eq('user_id', a.userId)
        .maybeSingle(),
      admin.from('user_badges').select('badge').eq('user_id', a.userId),
      admin
        .from('quiz_attempts')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', a.userId)
        .eq('quiz_id', a.quizId)
        .gt('xp', 0)
        .neq('id', a.attemptId)
        .gte('created_at', manilaDayStart(today)),
    ]);
    if (statsRes.error) throw statsRes.error;
    if (badgesRes.error) throw badgesRes.error;
    if (rewardedRes.error) throw rewardedRes.error;

    const stats: UserStats = (statsRes.data as UserStats | null) ?? EMPTY_STATS;
    const reward = computeReward({
      stats,
      earned: (badgesRes.data ?? []).map((b) => b.badge as string),
      isRetry: a.isRetry,
      score: a.score,
      total: a.total,
      rewardedToday: rewardedRes.count ?? 0,
      today,
    });

    const { data: applied, error } = await admin.rpc('apply_quiz_reward', {
      p_user_id: a.userId,
      p_attempt_id: a.attemptId,
      p_expected_version: stats.version,
      p_attempt_xp: reward.xp,
      p_xp: reward.stats.xp,
      p_quizzes_finished: reward.stats.quizzes_finished,
      p_current_streak: reward.stats.current_streak,
      p_longest_streak: reward.stats.longest_streak,
      p_last_goal_date: reward.stats.last_goal_date,
      p_new_badges: reward.newBadges,
    });
    if (error) throw error;
    if (applied !== true) continue; // Someone else saved first: read again.

    return {
      xp: reward.xp,
      baseXp: reward.baseXp,
      bonusXp: reward.bonusXp,
      capped: reward.capped,
      totalXp: reward.stats.xp,
      level: levelFor(reward.stats.xp).level,
      levelUp: reward.levelUp,
      streak: reward.stats.current_streak,
      goalJustMet: reward.goalJustMet,
      newBadges: reward.newBadges,
    };
  }
  throw new Error('stats kept changing; gave up');
}
