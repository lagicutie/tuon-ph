-- Tuon PH: let the Edge Functions (which use the service_role key) read and write
-- the app's tables. This project doesn't grant new tables to service_role
-- automatically, so extract-file failed with "permission denied for table files"
-- (2026-12-09), and generate-quiz / submit-quiz-attempt would have failed the same way.
-- Students are still limited by the grants and RLS policies in the earlier migrations.

grant select, insert, update, delete on public.subjects to service_role;
grant select, insert, update, delete on public.files to service_role;
grant select, insert, update, delete on public.file_sections to service_role;
grant select, insert, update, delete on public.quizzes to service_role;
grant select, insert, update, delete on public.quiz_items to service_role;
grant select, insert, update, delete on public.quiz_attempts to service_role;

-- file_sections and quiz_items use identity ids, which need their sequences.
grant usage, select on all sequences in schema public to service_role;
