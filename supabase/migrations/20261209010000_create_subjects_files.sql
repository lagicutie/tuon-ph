-- Tuon PH T-001: subjects, uploaded files and their extracted text (with page numbers),
-- plus the private "uploads" storage bucket. Every row belongs to one student (RLS).

-- ---------------------------------------------------------------------------
-- Subjects the student is enrolled in (e.g. Biology, Statistics)
-- ---------------------------------------------------------------------------
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null constraint subject_name_length check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);

-- One "Biology" per student, regardless of letter case.
create unique index subjects_user_name_key on public.subjects (user_id, lower(btrim(name)));

alter table public.subjects enable row level security;

grant select, insert, update, delete on public.subjects to authenticated;

create policy "Students manage their own subjects"
  on public.subjects for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Uploaded files. The PDF itself lives in storage at uploads/<user_id>/<file id>.pdf
-- ---------------------------------------------------------------------------
create table public.files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  subject_id uuid not null references public.subjects on delete restrict,
  name text not null constraint file_name_length check (char_length(name) between 1 and 200),
  size_bytes integer not null constraint file_size_limit check (size_bytes > 0 and size_bytes <= 10485760),
  labels text[] not null default '{}',
  -- Only the extract-file Edge Function changes these (students have no grant on them).
  status text not null default 'processing'
    constraint file_status check (status in ('processing', 'ready', 'failed')),
  page_count integer,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index files_user_created_idx on public.files (user_id, created_at desc);
create index files_subject_idx on public.files (subject_id);

alter table public.files enable row level security;

-- Column-level grants: students choose the name, subject and labels; status,
-- page_count and error can only be written by the server.
grant select, delete on public.files to authenticated;
grant insert (subject_id, name, size_bytes, labels) on public.files to authenticated;
grant update (subject_id, name, labels) on public.files to authenticated;

create policy "Students see their own files"
  on public.files for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Students add files to their own subjects"
  on public.files for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subjects s
      where s.id = subject_id and s.user_id = (select auth.uid())
    )
  );

create policy "Students edit their own files"
  on public.files for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subjects s
      where s.id = subject_id and s.user_id = (select auth.uid())
    )
  );

create policy "Students delete their own files"
  on public.files for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Extracted text, split into small sections that keep their page number.
-- Written only by the extract-file Edge Function; students can read their own.
-- ---------------------------------------------------------------------------
create table public.file_sections (
  id bigint generated always as identity primary key,
  file_id uuid not null references public.files on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  page integer not null constraint section_page check (page >= 1),
  position integer not null,
  content text not null,
  unique (file_id, position)
);

create index file_sections_file_page_idx on public.file_sections (file_id, page);

alter table public.file_sections enable row level security;

grant select on public.file_sections to authenticated;

create policy "Students read their own file sections"
  on public.file_sections for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Private storage bucket: PDFs only, max 10 MB, one folder per student.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uploads', 'uploads', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;

create policy "Students upload into their own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Students read their own uploads"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

create policy "Students delete their own uploads"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'uploads'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
