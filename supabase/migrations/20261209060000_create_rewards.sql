-- Tuon PH T-004: XP, levels, streaks and badges.
-- Written only by the submit-quiz-attempt Edge Function (service_role), which works out
-- the reward with the rules in supabase/functions/_shared/rewards.ts. Students can read
-- their own rows but never change them.

-- XP each attempt earned (0 once the daily limit for that quiz is reached).
alter table public.quiz_attempts
  add column xp integer not null default 0 constraint attempt_xp check (xp >= 0);

create table public.user_stats (
  user_id uuid primary key references auth.users on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  quizzes_finished integer not null default 0 check (quizzes_finished >= 0),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  -- Philippine calendar day the daily goal was last met.
  last_goal_date date,
  -- Bumped on every change, so two saves at the same time can't overwrite each other.
  version integer not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.user_stats enable row level security;

grant select on public.user_stats to authenticated;
grant select, insert, update, delete on public.user_stats to service_role;

create policy "Students read their own stats"
  on public.user_stats for select
  to authenticated
  using ((select auth.uid()) = user_id);

create table public.user_badges (
  user_id uuid not null references auth.users on delete cascade,
  badge text not null
    constraint user_badges_known check (badge in ('first_quiz', 'perfect_score', 'streak_3', 'streak_7', 'ten_quizzes')),
  earned_at timestamptz not null default now(),
  primary key (user_id, badge)
);

alter table public.user_badges enable row level security;

grant select on public.user_badges to authenticated;
grant select, insert, update, delete on public.user_badges to service_role;

create policy "Students read their own badges"
  on public.user_badges for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Saves one attempt's reward in a single transaction. Returns false (and changes
-- nothing) if the student's stats changed since the Edge Function read them; the
-- function then reads again and recomputes, so a double tap can't double the XP.
create function public.apply_quiz_reward(
  p_user_id uuid,
  p_attempt_id uuid,
  p_expected_version integer,
  p_attempt_xp integer,
  p_xp integer,
  p_quizzes_finished integer,
  p_current_streak integer,
  p_longest_streak integer,
  p_last_goal_date date,
  p_new_badges text[]
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if p_expected_version = 0 then
    insert into public.user_stats
      (user_id, xp, quizzes_finished, current_streak, longest_streak, last_goal_date, version)
    values
      (p_user_id, p_xp, p_quizzes_finished, p_current_streak, p_longest_streak, p_last_goal_date, 1)
    on conflict (user_id) do nothing;
  else
    update public.user_stats
    set xp = p_xp,
        quizzes_finished = p_quizzes_finished,
        current_streak = p_current_streak,
        longest_streak = p_longest_streak,
        last_goal_date = p_last_goal_date,
        version = version + 1,
        updated_at = now()
    where user_id = p_user_id and version = p_expected_version;
  end if;

  if not found then
    return false;
  end if;

  update public.quiz_attempts
  set xp = p_attempt_xp
  where id = p_attempt_id and user_id = p_user_id;

  insert into public.user_badges (user_id, badge)
  select p_user_id, unnest(coalesce(p_new_badges, '{}'))
  on conflict do nothing;

  return true;
end;
$$;

-- Only the Edge Function may call it; students can't award themselves XP.
revoke execute on function public.apply_quiz_reward(uuid, uuid, integer, integer, integer, integer, integer, integer, date, text[])
  from public, anon, authenticated;
grant execute on function public.apply_quiz_reward(uuid, uuid, integer, integer, integer, integer, integer, integer, date, text[])
  to service_role;
