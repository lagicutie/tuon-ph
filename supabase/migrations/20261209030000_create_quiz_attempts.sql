-- Tuon PH T-003: every finished quiz attempt (or retry round of missed items).
-- Written only by the submit-quiz-attempt Edge Function, which re-checks the answers,
-- so a student can't save a score they didn't earn. Students can read their own.

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  quiz_id uuid not null references public.quizzes on delete cascade,
  score integer not null constraint attempt_score check (score >= 0),
  total integer not null constraint attempt_total check (total >= 1),
  -- [{ "item_id": 12, "given": "Mitochondria", "correct": true }, ...]
  answers jsonb not null,
  is_retry boolean not null default false,
  created_at timestamptz not null default now(),
  constraint attempt_score_within_total check (score <= total)
);

create index quiz_attempts_user_created_idx on public.quiz_attempts (user_id, created_at desc);
create index quiz_attempts_quiz_idx on public.quiz_attempts (quiz_id);

alter table public.quiz_attempts enable row level security;

grant select on public.quiz_attempts to authenticated;

create policy "Students read their own quiz attempts"
  on public.quiz_attempts for select
  to authenticated
  using ((select auth.uid()) = user_id);
