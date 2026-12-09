-- Tuon PH, GitHub issue #4: Regenerate used to delete the old quiz, and its saved
-- scores (quiz_attempts) were deleted with it. Now the old quiz is only marked as
-- replaced: it disappears from the Library, but its attempts are kept for XP and Progress.

alter table public.quizzes
  add column replaced_at timestamptz,
  add column replaced_by uuid references public.quizzes on delete set null;

-- The Library only lists current quizzes.
create index quizzes_file_current_idx on public.quizzes (file_id, created_at desc) where replaced_at is null;
