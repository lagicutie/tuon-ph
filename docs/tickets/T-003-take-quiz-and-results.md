# T-003: Take a quiz and see results with explanations

- **Type:** feature
- **Scope:** MVP
- **Status:** in progress
- **Size:** M (half a day)
- **Created:** 2026-12-09

## Why
A generated quiz only helps if students can answer it, see what they got wrong and why, and practice the missed items again. This is the "Quiz & Results" module of the MVP: score, answer explanations, XP earned, and "retry missed items only".

## What to build
The student opens a quiz from the Library and answers one question at a time:
- **Multiple choice:** tap one of 4 choices
- **True or false:** two buttons
- **Identification / fill-in-the-blank:** type the answer

After each answer they see right or wrong, the explanation, and **"From page X"**. At the end, a **Results** screen shows the score (e.g. 7/10), the list of missed items with their explanations, and two buttons: **Retry missed items only** and **Back to Library**.

## Acceptance criteria
- [ ] All 4 question types can be answered on a phone and in a browser, with a progress indicator (e.g. 3/10).
- [ ] Typed answers are checked leniently: capital letters, extra spaces and final punctuation don't matter. For example, "photosynthesis" = "Photosynthesis.".
- [ ] After each answer, the right answer, the explanation and the source page are shown.
- [ ] The Results screen shows the correct score and lists every missed item.
- [ ] **Retry missed items only** starts a new round with just those items. A perfect retry shows a celebration message.
- [ ] Each attempt (score, answers, date) is saved, so Home and Progress can use it later.
- [ ] Leaving mid-quiz asks "Leave quiz? Your progress in this attempt will be lost."

## Notes
- **Depends on T-002** (saved quizzes).
- **Database (migration):** `quiz_attempts` (id, user_id, quiz_id, score, total, answers jsonb, is_retry, created_at), with RLS limited to `auth.uid()`.
- **Logic to unit-test:** answer checking for typed answers, scoring, and picking the missed items.
- **XP:** the MVP rule is XP for finishing a quiz plus bonus XP for a perfect score. This ticket only records the attempt. Awarding XP is part of the Gamification ticket and must happen server-side (Edge Function or database function), not in the app.
- **Figma:** no quiz or results screens in the prototype yet. Match the existing style, reusing the "Reward claimed" card style for the results celebration.
- **No new Android build needed.**

- 2026-12-09: built. Migration `20261209030000_create_quiz_attempts.sql`, Edge Function `submit-quiz-attempt` (deployed; re-checks answers on the server, so the saved score can be trusted and XP can be added there), shared checking rules in `supabase/functions/_shared/quiz-answers.ts`, screen `library/quiz/play/[id].tsx`, **Start quiz** on the quiz page. Waiting for the T-002/T-003 SQL and a test on a phone before marking done.

## Assumptions
- One question per screen. There's no timer, because a timed exam is *Mock exam* (Future work).
- An abandoned attempt isn't saved.
- A retry round is saved as its own attempt with `is_retry = true`.
- Leaving before the first answer doesn't ask, because nothing would be lost.
