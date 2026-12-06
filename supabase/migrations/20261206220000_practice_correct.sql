-- Good Sprawdzian answers for the panel's progress bar: each right answer (or "Miałem(-am)
-- rację") is +1; every 20 = one badge (lib/practice.ts). Counted per day next to `words`, so the
-- one write path stays log_practice(). Calls with only p_words keep working (p_correct = 0).

alter table public.practice_days
  add column correct integer not null default 0 check (correct between 0 and 10000);

drop function public.log_practice(integer);

-- Adds practised words and good answers to today's row (Warsaw time). Returns today's words.
create function public.log_practice(p_words integer, p_correct integer default 0)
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
  if p_words is null or p_correct is null
    or p_words not between 0 and 50 or p_correct not between 0 and 50
    or p_words + p_correct = 0 then
    raise exception 'invalid count' using errcode = '22023';
  end if;

  insert into public.practice_days (student_id, day, words, correct)
    values (me, today, p_words, p_correct)
    on conflict (student_id, day)
    do update set
      words = least(10000, public.practice_days.words + excluded.words),
      correct = least(10000, public.practice_days.correct + excluded.correct)
    returning words into result;
  return result;
end;
$$;

revoke execute on function public.log_practice(integer, integer) from public, anon;
grant execute on function public.log_practice(integer, integer) to authenticated;
