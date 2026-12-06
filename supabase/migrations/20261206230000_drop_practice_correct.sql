-- The progress bar counts words known instead of good Sprawdzian answers (lib/mastery.ts), so the
-- `correct` counter from 20261206220000 goes (it never held data) and log_practice() is back to
-- one argument, as in 20261206210000.

drop function public.log_practice(integer, integer);
alter table public.practice_days drop column correct;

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
