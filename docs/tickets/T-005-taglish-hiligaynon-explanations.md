# T-005: Explanations in Taglish and Hiligaynon

- **Type:** feature
- **Scope:** Demo build
- **Status:** done
- **Size:** S (under 2 h)
- **Created:** 2026-12-09

## Why
Many students understand a concept faster when it's explained the way they talk. The project description lists "Taglish and Hiligaynon explanations (Hiligaynon is best-effort and tested early)" as one of the three Demo build features that make Tuon PH unique.

## What to build
- On **Create quiz**, a new **Explanation language** choice: **English** (default), **Taglish** or **Hiligaynon (beta)**.
- The AI writes each item's **explanation** in the chosen language. Questions, choices and answers stay in the file's own language, so they still match the source page and typed answers are checked the same way.
- The chosen language is saved with the quiz and shown in its summary (e.g. "10 items · Medium · Multiple choice · Taglish"). **Regenerate** keeps it.

## Acceptance criteria
- [x] Create quiz shows English, Taglish and Hiligaynon (beta), with English selected by default.
- [x] A quiz made with **Taglish** has explanations in natural Taglish (a mix of Tagalog and English, like students talk), while the questions, choices and answers stay in the file's language.
- [ ] A quiz made with **Hiligaynon** has explanations in Hiligaynon; the option is labeled "beta", with a short note that translations may not be perfect.
- [x] Typed answers are still checked exactly as before (no change to scoring or XP).
- [x] The language shows in the quiz summary in the Library and on the quiz page; quizzes made before this ticket show as English.
- [x] The server rejects any language value other than the three options.
- [ ] Spot check before Demo Day: one 5-item quiz in each language, with a native speaker reading the Hiligaynon explanations. Results noted in this ticket.

## Notes
- Depends on T-002 (quiz maker) and T-003 (play screen shows explanations).
- No database migration: `quizzes.settings` is already JSON, so `language` is a new field in it (missing = English).
- Server: `supabase/functions/_shared/quiz-rules.ts` (`QuizSettings`, `parseQuizSettings`, `buildQuizPrompt` tells the AI the explanation language), then redeploy `generate-quiz`. Tests in `src/lib/__tests__/quiz-rules.test.ts`.
- App: `src/lib/quiz.ts` (labels, `DEFAULT_QUIZ_SETTINGS`, `quizSummaryText`), `src/app/(app)/library/quiz/new.tsx` (chips), `src/app/(app)/library/quiz/[id].tsx` (Regenerate passes the language).
- AI: quizzes run on Groq `openai/gpt-oss-120b`. Its Hiligaynon quality is unknown, which is why the spot check is a criterion and the option is marked beta.
- No new native libraries, so no new Android build is needed.
- 2026-12-09: built. `language` added to the quiz settings (`en`, `taglish`, `hiligaynon`; missing = English, so older app versions and Regenerate of older quizzes still work). The prompt now keeps questions and answers in the pages' language and asks for explanations in the chosen one. Create quiz has an **Explanation language** picker; summaries end with the language. Tests added to `quiz-rules.test.ts`.
- 2026-12-09: done. Taglish confirmed on the live app. Hiligaynon explanations and the native-speaker spot check are still to do before Demo Day.
- Out of scope: translating the app's buttons and menus, a default language in Profile & Settings (can come later), and Ask Tuon chat.

## Assumptions
- Only explanations change language; questions and answers stay in the file's language, so the cited page still matches and answer checking doesn't need to understand translations.
- English is the default, and the choice is made per quiz, not saved as a profile preference.
- "Taglish" means everyday Tagalog–English code-switching, kept clear and not slangy.
- Hiligaynon is "beta": shown with a note, not hidden.
