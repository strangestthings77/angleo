-- Practice log for the student panel's weekly streak and goal: one row per student per Warsaw
-- calendar day, counting the words practised that day (each Nauka rating and each Sprawdzian
-- answer adds one). Streak, week and goal are computed in the app (lib/practice.ts).

create table public.practice_days (
  student_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  words integer not null default 0 check (words between 0 and 10000),
  primary key (student_id, day)
);

alter table public.practice_days enable row level security;

create policy "practice_days: own or admin"
  on public.practice_days for select to authenticated
  using (student_id = (select auth.uid()) or (select public.is_admin()));

-- Writes go through log_practice() only.
revoke insert, update, delete on public.practice_days from authenticated;

-- Adds practised words to today's row (Warsaw time). Returns today's total.
create function public.log_practice(p_words integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  today date := (now() at time zone 'Europe/Warsaw')::date;
  result integer;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_words is null or p_words < 1 or p_words > 50 then
    raise exception 'invalid word count' using errcode = '22023';
  end if;

  insert into public.practice_days (student_id, day, words)
    values (me, today, p_words)
    on conflict (student_id, day)
    do update set words = least(10000, public.practice_days.words + excluded.words)
    returning words into result;
  return result;
end;
$$;

revoke execute on function public.log_practice(integer) from public, anon;
grant execute on function public.log_practice(integer) to authenticated;
