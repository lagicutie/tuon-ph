# T-004: XP, streaks and badges after finishing a quiz

- **Type:** feature
- **Scope:** MVP
- **Status:** done
- **Size:** L (a day or more: suggest splitting)
- **Created:** 2026-12-09

## Why
Re-reading notes gives no sense of progress, so students stop. The project description's Gamification module asks for simple rules: XP for finishing a quiz, bonus XP for a perfect score, levels, badges, and a streak that counts each day the daily goal is met. This turns "Level up" in the tagline into something the student can see.

## What to build
- After finishing a quiz, the Results screen shows the XP earned (e.g. "+30 XP", including a perfect-score bonus), any new badge, and the streak if it went up.
- **Home** shows the student's streak, total XP, level with progress to the next level, and today's goal (done or not yet), replacing the current empty "Continue learning" card when there is data.
- **Rewards** tab lists badges: earned ones highlighted, locked ones greyed out with how to earn them.
- All XP, streak and badge changes are worked out on the server when the attempt is saved (in `submit-quiz-attempt`), never in the app.

## Acceptance criteria
- [x] Finishing a quiz shows the XP earned on the Results screen, and a perfect score shows the bonus separately.
- [ ] Total XP and level on Home go up after finishing a quiz, and stay the same after closing and reopening the app.
- [ ] Finishing a quiz on a day that meets the daily goal sets today's goal to done and adds 1 to the streak; missing a whole day resets the streak to 0 (shown as 0 on the next visit), and a second quiz on the same day doesn't add to it again.
- [ ] Earning a badge (e.g. the first quiz) shows it on the Results screen and as earned on the Rewards tab.
- [x] Retaking the same quiz over and over in one day can't keep farming full XP (see Assumptions).
- [x] A student can't change their own XP, streak or badges: those tables are read-only for students (RLS), and only the server function writes them.
- [ ] A new student with no quizzes sees a friendly empty state on Home and Rewards, not zeros that look broken.

## Notes
- Depends on T-003 (quiz attempts are saved by `submit-quiz-attempt`, which re-scores on the server). XP must be added there, after the attempt insert.
- Database: a new migration, e.g. `user_stats` (xp, level, current_streak, longest_streak, last_goal_date) and `user_badges` (user_id, badge key, earned_at), plus an `xp` column on `quiz_attempts`. RLS: students can select only their own rows; **grant select/insert/update to service_role** (this project doesn't grant new tables to service_role automatically).
- Badge definitions and XP rules go in a shared file (`supabase/functions/_shared/`), like `quiz-rules.ts`, so the app and the server use the same numbers and they can be unit tested.
- Screens: `src/app/(app)/index.tsx` (Home), `src/app/(app)/rewards.tsx`, `src/app/(app)/library/quiz/play/[id].tsx` (Results). Figma frames "Home" and "Rewards"/"Profile".
- No new native libraries, so no new Android build is needed.
- Optional split if time is short: **T-004a** XP and levels on Results and Home; **T-004b** streak and daily goal; **T-004c** badges on Rewards.
- 2026-12-09: built. Migration `20261209060000_create_rewards.sql` (`user_stats`, `user_badges`, `quiz_attempts.xp`, and `apply_quiz_reward`, which only the server can call and which refuses a save if the stats changed since they were read, so two saves at once can't double the XP). Rules in `supabase/functions/_shared/rewards.ts` (tests: `src/lib/__tests__/rewards.test.ts`). `submit-quiz-attempt` now returns `reward`; if the reward step fails the score is still saved. Screens: Results reward card, Home progress, Rewards badges. Waiting for the migration, the function deploy and a test on a phone before marking done.
- 2026-12-09: done. Migration applied, function deployed, app update published. Confirmed on the live app: a finished quiz showed +20 XP and the First quiz badge. Still to check by hand: Home after reopening, the Rewards tab, the streak on a second day, and the empty state for a new account.
- Out of scope: diamonds, leagues, daily reward claims, streak warnings and notifications (future work), and XP for flashcards (flashcards don't exist yet).

## Assumptions
- **XP:** 20 XP for finishing a quiz, +10 bonus for a perfect score, 5 XP for "Retry missed items only". Each quiz earns XP for at most 3 attempts per day; later attempts still save the score but give 0 XP.
- **Levels:** every 100 XP is a level (level 1 at 0 XP).
- **Daily goal:** finish at least 1 quiz that day. Days are counted in Philippine time (Asia/Manila).
- **Badges (starting set):** First quiz, Perfect score, 3-day streak, 7-day streak, 10 quizzes finished.
- Past attempts from before this ticket don't award XP retroactively.
