-- Levels now come from the student's own work: every finished Nauka round and every perfect
-- (100 %) Sprawdzian adds one step to profiles.lessons_completed (the column keeps its name;
-- 10 steps = a level, rule in lib/progress.ts). Nicole can still correct it with
-- set_student_lessons(). Each step is logged, so she can see where it came from.

comment on column public.profiles.lessons_completed is
  'Level steps. +1 per finished Nauka round / 100 % Sprawdzian (earn_level_step()), admins can '
  'correct via set_student_lessons(). Level = floor(steps / 10) + 1.';

create table public.level_steps (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('nauka', 'sprawdzian')),
  words integer not null check (words between 1 and 10000),
  created_at timestamptz not null default now()
);

create index level_steps_student_idx on public.level_steps (student_id, created_at desc);

alter table public.level_steps enable row level security;

create policy "level_steps: own or admin"
  on public.level_steps for select to authenticated
  using (student_id = (select auth.uid()) or (select public.is_admin()));

-- Writes go through earn_level_step() only.
revoke insert, update, delete on public.level_steps from authenticated;

-- The student's only way to raise their level. The app calls it after a finished round of at
-- least 5 words; the checks here keep a console user from farming steps (min size, cooldown).
-- Returns the new step count, or null when the step didn't count (too soon / too small).
create function public.earn_level_step(p_kind text, p_words integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  result integer;
begin
  if p_kind not in ('nauka', 'sprawdzian') then
    raise exception 'invalid kind' using errcode = '22023';
  end if;
  if p_words is null or p_words < 5 then
    return null;
  end if;
  -- One step per 20 s at most — a real round takes longer than that.
  if exists (
    select 1 from public.level_steps
    where student_id = me and created_at > now() - interval '20 seconds'
  ) then
    return null;
  end if;

  update public.profiles
    set lessons_completed = least(1000, lessons_completed + 1)
    where id = me and role = 'student'
    returning lessons_completed into result;
  if result is null then
    raise exception 'student not found' using errcode = 'P0002';
  end if;

  insert into public.level_steps (student_id, kind, words) values (me, p_kind, least(p_words, 10000));
  return result;
end;
$$;

revoke execute on function public.earn_level_step(text, integer) from public, anon;
grant execute on function public.earn_level_step(text, integer) to authenticated;
