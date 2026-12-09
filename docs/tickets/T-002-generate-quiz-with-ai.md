# T-002: Generate a quiz from an uploaded file with AI

- **Type:** feature
- **Scope:** MVP
- **Status:** in progress
- **Size:** L (a day or more)
- **Created:** 2026-12-09

## Why
Students re-read passively instead of practicing. Tuon PH turns their own file into a quiz in seconds, and every question points back to the page it came from, so students can trust it (project description, Section 5, steps 5–7 and "How we keep the AI honest").

## What to build
From a *Ready* file in the Library, the student taps **Create quiz** and chooses:
- **Question types:** multiple choice, true or false, identification, fill-in-the-blank (one or more)
- **Number of items:** 5, 10 or 15
- **Difficulty:** easy, medium or hard

A server function sends **only that file's extracted sections** to the AI, asks for structured JSON output, checks the result, and saves the quiz under the file and its subject. The student sees a loading state ("Making your quiz…"), then the new quiz in the Library, ready to take. They can **regenerate** a quiz they don't like.

## Acceptance criteria
- [ ] The student can create a quiz from a *Ready* file. The button is disabled for *Processing* and *Failed* files.
- [ ] The quiz has the chosen number of items, using only the chosen question types.
- [ ] Every item has a correct answer, an explanation, and a **source page** that exists in the file. Multiple choice has 4 choices with exactly one correct.
- [ ] Spot check on a test PDF: 10 items, and each one can be found on its cited page (no outside facts).
- [ ] If the AI returns bad or incomplete JSON, the server retries once, then shows "Couldn't make the quiz. Try again." No broken quiz is saved.
- [ ] The saved quiz reopens from the Library without calling the AI again.
- [ ] **Regenerate** replaces the quiz with a new set.

## Notes
- **Depends on T-001** (extracted sections with page numbers).
- **Database (migration):**
  - `quizzes`: id, user_id, file_id, subject_id, settings jsonb, created_at.
  - `quiz_items`: id, quiz_id, user_id, type, prompt, choices jsonb, answer, explanation, source_page, position.
  - Both with RLS limited to `auth.uid()`.
- **Edge Function** `generate-quiz`:
  - Picks sections, keeping within the model's input limit; for long files, sample across pages.
  - Calls the LLM with a JSON schema, then validates with **zod**: types, 4 choices for multiple choice, `source_page` within the file's page range.
  - **The AI API key lives only in Supabase secrets, never in the app.**
- **Decided 2026-12-09:** Claude Haiku 5.5 (`claude-haiku-5-5`, effort medium, structured JSON output) via the Anthropic API. The team owner creates the key at console.anthropic.com and stores it as the Supabase secret `ANTHROPIC_API_KEY`.
- **Language:** English for this ticket. Taglish and Hiligaynon explanations are a separate *Demo build* ticket. The project description says to test Hiligaynon early, so try a few prompts during this ticket.
- **Figma:** there's no quiz-settings screen in the prototype yet. Build it in the existing style (pill buttons, cloud-blue cards), or design it in Figma first.
- **No new Android build needed** (server-side and normal screens only).

- 2026-12-09: built. Migration `20261209020000_create_quizzes.sql`, Edge Function `generate-quiz` (deployed), shared rules in `supabase/functions/_shared/quiz-rules.ts`, screens `library/quiz/new.tsx` and `library/quiz/[id].tsx`. `subject_id` is not stored on `quizzes`: the subject comes from the file, so moving a file moves its quizzes. Haiku 5.5 has no server-side fallback, so a refusal shows a friendly message. Quiz answers are readable by the student for now (T-003 should move scoring to the server).

- 2026-12-09: the Anthropic account had no credit, so the team switched to the **free Groq plan** (`openai/gpt-oss-120b`, strict JSON schema, `reasoning_effort: low`). `generate-quiz` uses Groq when `GROQ_API_KEY` is set and Claude Haiku 5.5 otherwise (`AI_PROVIDER` can force one). Groq's free per-minute token limit is small, so about 12,000 characters of the file are sent per quiz, sampled across the pages.

## Assumptions
- Item counts are limited to 5, 10 or 15 to keep generation fast and costs low.
- One quiz per generation. Regenerate replaces it instead of keeping old versions.
- Fill-in-the-blank and identification have one accepted answer, plus close variants if the AI provides them.
