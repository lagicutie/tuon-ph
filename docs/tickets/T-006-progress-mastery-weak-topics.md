# T-006: Progress: mastery per file and subject, weak topics and milestones

- **Type:** feature
- **Scope:** MVP
- **Status:** in progress
- **Size:** M (half a day)
- **Created:** 2026-12-09

## Why
After a few quizzes, students can't tell which subjects they're ready for or what to review next. The project description's MVP has a **Progress** module: "Milestones, weak topics, mastery per file and per subject".

## What to build
- A **Progress** section on the **Profile** tab (replacing "Stats … come later"), and a **See your progress** link on Home.
- **Mastery per subject**, and per file inside each subject, as a percentage with a bar and a simple label (e.g. *Just started*, *Getting there*, *Mastered*).
- **Weak topics** for each file: the pages with the most missed questions (e.g. "Review page 4 · 3 missed"), so the student knows exactly where to look in their own file.
- **Milestones**: quizzes finished, questions answered, best streak, and files mastered.
- Each Library file card shows its mastery next to its quizzes.

## Acceptance criteria
- [ ] After finishing a quiz, Progress shows that file's mastery and its subject's mastery, and both update after the next quiz.
- [ ] Getting missed items right in **Retry missed items only** raises the file's mastery (the latest answer to each question counts).
- [ ] Weak topics list up to 3 pages per file with the most questions still missed, and disappear once those questions are answered correctly.
- [ ] Milestones show the right counts: quizzes finished, questions answered, best streak, files mastered.
- [ ] Quizzes replaced by **Regenerate** still count toward progress; deleted files don't.
- [ ] A student with no quizzes sees a friendly empty state with a button to the Library, not 0% everywhere.
- [ ] Students only see their own progress (it's read through the existing RLS policies).

## Notes
- Depends on T-003 (attempts with per-question answers in `quiz_attempts.answers`) and T-004 (streak and quizzes finished in `user_stats`).
- **No migration expected**: computed from `quiz_attempts` (answers, item ids), `quiz_items` (`source_page`), `quizzes` (`file_id`, including replaced ones) and `files` (subject). Reads go through the student's own RLS policies, so no Edge Function is needed: nothing is awarded here. If loading gets slow with many attempts, a database view or function can come later.
- Pure calculation in a new `src/lib/progress.ts` with unit tests (mastery, labels, weak pages, milestones).
- Screens: `src/app/(app)/profile.tsx`, `src/app/(app)/index.tsx` (link), `src/app/(app)/library/index.tsx` (file card). Figma frame "Profile".
- No new native libraries, so no new Android build is needed.
- 2026-12-09: built. Rules in `src/lib/progress.ts` (tests: `src/lib/__tests__/progress.test.ts`), loading in `src/lib/progress-api.ts` and `src/hooks/use-progress.ts`, UI in `src/components/progress-section.tsx` (Profile), a "See your progress" button on Home, and a mastery line on Library file cards. No migration. Known limit: Supabase returns at most 1,000 rows per request, so a student with over 1,000 answered questions would get partial numbers; move the calculation into a database view if that ever happens.
- Out of scope: AI-labeled topic names (would need a topic field on each question and a prompt change; can be a follow-up), charts over time, and comparing with other students.

## Assumptions
- **Mastery** = of all the questions in a file the student has answered, the share whose **latest** answer was correct. A subject's mastery combines all its files' questions.
- **Labels:** under 50% *Just started*, 50–79% *Getting there*, 80% and up *Mastered*. A file counts as mastered at 80%+ with at least 5 questions answered.
- **Weak topics** are shown as **pages** of the student's file (the questions already cite their page), not AI-made topic names.
- Progress lives on the Profile tab rather than a new sixth tab, to keep the Figma 5-tab bar.
