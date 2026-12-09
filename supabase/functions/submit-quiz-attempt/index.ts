// Tuon PH T-003: saves a finished quiz attempt. The score is worked out here from
// the saved quiz items, never taken from the app. (XP will be awarded here later.)
//
// Deploy: npx supabase functions deploy submit-quiz-attempt --project-ref <ref>

import { createClient } from 'npm:@supabase/supabase-js@2';

import { MAX_GIVEN_CHARS, scoreAttempt, type GivenAnswer } from '../_shared/quiz-answers.ts';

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

  return json({ attemptId: attempt.id, score, total, answers: checked });
});
