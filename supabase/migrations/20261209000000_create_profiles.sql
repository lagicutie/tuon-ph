-- Tuon PH: one profile row per user, created automatically on sign up.
-- Based on https://supabase.com/docs/guides/auth/managing-user-data

create table public.profiles (
  id uuid not null references auth.users on delete cascade,
  username text not null
    constraint username_format check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  created_at timestamptz not null default now(),
  primary key (id)
);

-- Usernames are unique regardless of letter case ("Janjan" = "janjan").
create unique index profiles_username_lower_key on public.profiles (lower(username));

grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No insert policy on purpose: rows are only created by the trigger below.

create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  wanted text := new.raw_user_meta_data ->> 'username';
begin
  -- Fall back to a generated name if none was given or it is invalid
  -- (e.g. future Google sign-in). A taken username still fails the sign up,
  -- which the app checks beforehand with is_username_available().
  if wanted is null or wanted !~ '^[A-Za-z0-9_]{3,20}$' then
    wanted := 'user_' || substr(replace(new.id::text, '-', ''), 1, 12);
  end if;

  insert into public.profiles (id, username)
  values (new.id, wanted);

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Lets the sign-up screen tell the user a username is taken before submitting,
-- without exposing anyone's profile.
create function public.is_username_available(name text)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select not exists (
    select 1 from public.profiles where lower(username) = lower(name)
  );
$$;

revoke execute on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;
