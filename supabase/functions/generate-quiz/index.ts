// Tuon PH T-002: makes a quiz from one of the student's Ready files with Claude,
// checks every question, and saves it. Regenerate replaces an existing quiz.
//
// Secret:  npx supabase secrets set ANTHROPIC_API_KEY=... --project-ref <ref>
// Deploy:  npx supabase functions deploy generate-quiz --project-ref <ref>

import Anthropic from 'npm:@anthropic-ai/sdk@1.18.0';
import { zodOutputFormat } from 'npm:@anthropic-ai/sdk@1.18.0/helpers/zod';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@4.6.7';

import {
  buildQuizPrompt,
  checkQuizItems,
  formatSourceText,
  parseQuizSettings,
  pickSections,
  type QuestionType,
  type QuizItemDraft,
  type QuizSettings,
  type RawQuizItem,
  type Section,
} from '../_shared/quiz-rules.ts';

const MODEL = 'claude-haiku-5-5';
const ATTEMPTS = 2; // the first try, plus one retry if the output fails the checks
const FRIENDLY_FAIL = "Couldn't make the quiz. Try again.";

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

/** The JSON shape Claude must return. Only the chosen question types are allowed. */
function quizSchema(types: QuestionType[]) {
  return z.object({
    items: z.array(
      z.object({
        type: z.enum(types as [QuestionType, ...QuestionType[]]),
        prompt: z.string(),
        choices: z.array(z.string()),
        answer: z.string(),
        accepted_answers: z.array(z.string()),
        explanation: z.string(),
        // Whole-number and page-range checks happen in checkQuizItems.
        source_page: z.number(),
      }),
    ),
  });
}

class QuizError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

async function generateItems(
  client: Anthropic,
  settings: QuizSettings,
  sourceText: string,
  pages: number[],
): Promise<QuizItemDraft[]> {
  const validPages = new Set(pages);
  const format = zodOutputFormat(quizSchema(settings.types));
  let problems: string[] = [];

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const { system, user } = buildQuizPrompt(settings, sourceText, pages, problems);
    let response;
    try {
      response = await client.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        system,
        messages: [{ role: 'user', content: user }],
        output_config: { effort: 'medium', format },
      });
    } catch (error) {
      if (error instanceof Anthropic.AuthenticationError) {
        console.error('Anthropic key rejected', error.message);
        throw new QuizError("The quiz maker isn't set up yet. Please tell the Tuon PH team.", 500);
      }
      if (error instanceof Anthropic.RateLimitError) {
        throw new QuizError('The quiz maker is busy right now. Try again in a minute.', 429);
      }
      if (error instanceof Anthropic.APIError) {
        console.error('Anthropic API error', error.status, error.message);
        throw new QuizError(FRIENDLY_FAIL);
      }
      // Output that didn't match the schema: try again.
      console.error(`attempt ${attempt}: could not parse output`, error);
      problems = ['The output was not valid JSON in the required format.'];
      continue;
    }

    if (response.stop_reason === 'refusal') {
      console.error('refusal', response.stop_details);
      throw new QuizError("This file couldn't be turned into a quiz. Try a different file.", 422);
    }
    if (response.stop_reason === 'max_tokens' || !response.parsed_output) {
      console.error(`attempt ${attempt}: incomplete output (${response.stop_reason})`);
      problems = ['The output was cut off or incomplete. Keep each item short.'];
      continue;
    }

    const result = checkQuizItems(response.parsed_output.items as RawQuizItem[], settings, validPages);
    if (result.ok) return result.items;
    console.error(`attempt ${attempt}: failed checks`, result.problems);
    problems = result.problems;
  }

  throw new QuizError(FRIENDLY_FAIL);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) {
    console.error('ANTHROPIC_API_KEY secret is not set');
    return json({ error: "The quiz maker isn't set up yet. Please tell the Tuon PH team." }, 500);
  }

  // Admin client: bypasses RLS, so every query below checks ownership explicitly.
  const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Who is calling?
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  const user = userData?.user;
  if (userError || !user) return json({ error: 'Please log in again.' }, 401);

  // 2. What to make?
  let body: { fileId?: unknown; settings?: unknown; replaceQuizId?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  const { fileId, replaceQuizId } = body;
  if (typeof fileId !== 'string' || !UUID.test(fileId)) return json({ error: 'Invalid file id.' }, 400);
  if (replaceQuizId !== undefined && (typeof replaceQuizId !== 'string' || !UUID.test(replaceQuizId))) {
    return json({ error: 'Invalid quiz id.' }, 400);
  }
  const parsed = parseQuizSettings(body.settings);
  if ('error' in parsed) return json({ error: parsed.error }, 400);
  const { settings } = parsed;

  // 3. The file must be the caller's and Ready.
  const { data: file, error: fileError } = await admin
    .from('files')
    .select('id, status')
    .eq('id', fileId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (fileError) return json({ error: 'Could not load the file.' }, 500);
  if (!file) return json({ error: 'File not found.' }, 404);
  if (file.status !== 'ready') return json({ error: 'This file is not ready yet.' }, 409);

  if (replaceQuizId) {
    const { data: old } = await admin
      .from('quizzes')
      .select('id')
      .eq('id', replaceQuizId)
      .eq('user_id', user.id)
      .eq('file_id', fileId)
      .is('replaced_at', null)
      .maybeSingle();
    if (!old) return json({ error: 'This quiz was already replaced. Go back to the Library to see the newest one.' }, 404);
  }

  // 4. Only this file's extracted text goes to the AI.
  const { data: sections, error: sectionsError } = await admin
    .from('file_sections')
    .select('page, position, content')
    .eq('file_id', fileId)
    .eq('user_id', user.id)
    .order('position');
  if (sectionsError) return json({ error: 'Could not load the file text.' }, 500);
  if (!sections?.length) return json({ error: 'This file has no readable text.' }, 422);

  const picked = pickSections(sections as Section[]);
  const pages = [...new Set(picked.map((s) => s.page))].sort((a, b) => a - b);

  // 5. Ask Claude, check the answer (one retry), then save.
  const client = new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 });
  let items: QuizItemDraft[];
  try {
    items = await generateItems(client, settings, formatSourceText(picked), pages);
  } catch (error) {
    if (error instanceof QuizError) return json({ error: error.message }, error.status);
    console.error('generate failed', error);
    return json({ error: FRIENDLY_FAIL }, 502);
  }

  const { data: quiz, error: quizError } = await admin
    .from('quizzes')
    .insert({ user_id: user.id, file_id: fileId, settings, item_count: items.length, model: MODEL })
    .select('id')
    .single();
  if (quizError || !quiz) {
    console.error('save quiz failed', quizError);
    return json({ error: FRIENDLY_FAIL }, 500);
  }

  const { error: itemsError } = await admin.from('quiz_items').insert(
    items.map((item, position) => ({ ...item, quiz_id: quiz.id, user_id: user.id, position })),
  );
  if (itemsError) {
    // Never leave a half-saved quiz behind.
    console.error('save items failed', itemsError);
    await admin.from('quizzes').delete().eq('id', quiz.id);
    return json({ error: FRIENDLY_FAIL }, 500);
  }

  // Regenerate: the new quiz is saved. The old one is only marked as replaced (not deleted),
  // so the student's saved scores for it are kept (GitHub issue #4).
  if (replaceQuizId) {
    const { error: replaceError } = await admin
      .from('quizzes')
      .update({ replaced_at: new Date().toISOString(), replaced_by: quiz.id })
      .eq('id', replaceQuizId)
      .eq('user_id', user.id);
    if (replaceError) console.error('mark old quiz replaced failed', replaceError);
  }

  return json({ quizId: quiz.id });
});
