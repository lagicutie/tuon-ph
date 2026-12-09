// Tuon PH T-002: makes a quiz from one of the student's Ready files with AI,
// checks every question, and saves it. Regenerate replaces an existing quiz.
//
// AI provider (Supabase secrets):
//   GROQ_API_KEY       free Groq plan, model openai/gpt-oss-120b (used when set)
//   ANTHROPIC_API_KEY  Claude Haiku 5.5 (paid; used if there is no Groq key)
//   AI_PROVIDER        optional: "groq" or "anthropic" to choose when both keys are set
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

const ATTEMPTS = 2; // the first try, plus one retry if the output fails the checks
const FRIENDLY_FAIL = "Couldn't make the quiz. Try again.";
const NOT_SET_UP = "The quiz maker isn't set up yet. Please tell the Tuon PH team.";
const BUSY = 'The quiz maker is busy right now. Try again in a minute.';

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

/** The JSON shape the AI must return. Only the chosen question types are allowed. */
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

/** Plain JSON Schema of quizSchema, for Groq's strict mode (every field required, no extras). */
function quizJsonSchema(types: QuestionType[]) {
  const strings = { type: 'array', items: { type: 'string' } };
  return {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            type: { type: 'string', enum: types },
            prompt: { type: 'string' },
            choices: strings,
            answer: { type: 'string' },
            accepted_answers: strings,
            explanation: { type: 'string' },
            source_page: { type: 'integer' },
          },
          required: ['type', 'prompt', 'choices', 'answer', 'accepted_answers', 'explanation', 'source_page'],
          additionalProperties: false,
        },
      },
    },
    required: ['items'],
    additionalProperties: false,
  };
}

class QuizError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

/** What one AI call gives back: the raw JSON, or why it should be retried. */
type AskResult = { output: unknown } | { retry: string };

type Provider = {
  model: string;
  /** How much of the file's text fits in one request for this provider. */
  maxSourceChars: number;
  ask(system: string, user: string, settings: QuizSettings): Promise<AskResult>;
};

/**
 * Groq free plan. Its per-minute token limit is small (about 8K on the free table),
 * so less of the file is sent: about 12,000 characters, sampled across the pages.
 */
function groqProvider(apiKey: string): Provider {
  const model = 'openai/gpt-oss-120b';
  return {
    model,
    maxSourceChars: 12_000,
    async ask(system, user, settings) {
      let res: Response;
      try {
        res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: user },
            ],
            response_format: {
              type: 'json_schema',
              json_schema: { name: 'quiz', strict: true, schema: quizJsonSchema(settings.types) },
            },
            reasoning_effort: 'low',
            max_completion_tokens: 4000,
          }),
          signal: AbortSignal.timeout(60_000),
        });
      } catch (error) {
        console.error('Groq request failed', error);
        throw new QuizError(FRIENDLY_FAIL);
      }

      if (res.status === 401 || res.status === 403) {
        console.error('Groq key rejected', await res.text());
        throw new QuizError(NOT_SET_UP, 500);
      }
      if (res.status === 429 || res.status === 413) {
        console.error('Groq limit', res.status, await res.text());
        throw new QuizError(BUSY, 429);
      }
      if (!res.ok) {
        const detail = await res.text();
        console.error('Groq API error', res.status, detail.slice(0, 500));
        if (res.status === 400) return { retry: 'The output did not match the required JSON format.' };
        throw new QuizError(FRIENDLY_FAIL);
      }

      const data = await res.json();
      const choice = data?.choices?.[0];
      if (choice?.finish_reason === 'length') return { retry: 'The output was cut off. Keep each item short.' };
      try {
        return { output: JSON.parse(choice?.message?.content ?? '') };
      } catch {
        return { retry: 'The output was not valid JSON in the required format.' };
      }
    },
  };
}

/** Claude Haiku 5.5 (paid). Can read much more of the file per quiz. */
function anthropicProvider(apiKey: string): Provider {
  const model = 'claude-haiku-5-5';
  const client = new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 });
  return {
    model,
    maxSourceChars: 100_000,
    async ask(system, user, settings) {
      let response;
      try {
        response = await client.messages.parse({
          model,
          max_tokens: 16000,
          system,
          messages: [{ role: 'user', content: user }],
          output_config: { effort: 'medium', format: zodOutputFormat(quizSchema(settings.types)) },
        });
      } catch (error) {
        if (error instanceof Anthropic.AuthenticationError) {
          console.error('Anthropic key rejected', error.message);
          throw new QuizError(NOT_SET_UP, 500);
        }
        if (error instanceof Anthropic.RateLimitError) throw new QuizError(BUSY, 429);
        if (error instanceof Anthropic.APIError) {
          console.error('Anthropic API error', error.status, error.message);
          throw new QuizError(FRIENDLY_FAIL);
        }
        console.error('could not parse Claude output', error);
        return { retry: 'The output was not valid JSON in the required format.' };
      }
      if (response.stop_reason === 'refusal') {
        console.error('refusal', response.stop_details);
        throw new QuizError("This file couldn't be turned into a quiz. Try a different file.", 422);
      }
      if (response.stop_reason === 'max_tokens' || !response.parsed_output) {
        return { retry: 'The output was cut off or incomplete. Keep each item short.' };
      }
      return { output: response.parsed_output };
    },
  };
}

/** Groq when its key is set (free), otherwise Claude. AI_PROVIDER can force one. */
function chooseProvider(): Provider | null {
  const groqKey = Deno.env.get('GROQ_API_KEY');
  const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY');
  const wanted = Deno.env.get('AI_PROVIDER');
  if (wanted === 'anthropic' && anthropicKey) return anthropicProvider(anthropicKey);
  if (wanted === 'groq' && groqKey) return groqProvider(groqKey);
  if (groqKey) return groqProvider(groqKey);
  if (anthropicKey) return anthropicProvider(anthropicKey);
  return null;
}

async function generateItems(
  provider: Provider,
  settings: QuizSettings,
  sourceText: string,
  pages: number[],
): Promise<QuizItemDraft[]> {
  const validPages = new Set(pages);
  const schema = quizSchema(settings.types);
  let problems: string[] = [];

  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const { system, user } = buildQuizPrompt(settings, sourceText, pages, problems);
    const result = await provider.ask(system, user, settings);
    if ('retry' in result) {
      console.error(`attempt ${attempt}: ${result.retry}`);
      problems = [result.retry];
      continue;
    }

    // Validate the shape with zod, then the quiz rules (types, choices, pages...).
    const shape = schema.safeParse(result.output);
    if (!shape.success) {
      console.error(`attempt ${attempt}: wrong shape`, shape.error.issues.slice(0, 5));
      problems = ['The output did not match the required JSON format.'];
      continue;
    }
    const checked = checkQuizItems(shape.data.items as RawQuizItem[], settings, validPages);
    if (checked.ok) return checked.items;
    console.error(`attempt ${attempt}: failed checks`, checked.problems);
    problems = checked.problems;
  }

  throw new QuizError(FRIENDLY_FAIL);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const provider = chooseProvider();
  if (!provider) {
    console.error('No AI key: set GROQ_API_KEY or ANTHROPIC_API_KEY');
    return json({ error: NOT_SET_UP }, 500);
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

  const picked = pickSections(sections as Section[], provider.maxSourceChars);
  const pages = [...new Set(picked.map((s) => s.page))].sort((a, b) => a - b);

  // 5. Ask the AI, check the answer (one retry), then save.
  let items: QuizItemDraft[];
  try {
    items = await generateItems(provider, settings, formatSourceText(picked), pages);
  } catch (error) {
    if (error instanceof QuizError) return json({ error: error.message }, error.status);
    console.error('generate failed', error);
    return json({ error: FRIENDLY_FAIL }, 502);
  }

  const { data: quiz, error: quizError } = await admin
    .from('quizzes')
    .insert({ user_id: user.id, file_id: fileId, settings, item_count: items.length, model: provider.model })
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
