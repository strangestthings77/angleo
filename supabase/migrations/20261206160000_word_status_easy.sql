-- Nauka's third option: "Za łatwe" — the word is too easy and shouldn't be shown again.
alter table public.words drop constraint words_learning_status_check;
alter table public.words
  add constraint words_learning_status_check
  check (learning_status in ('known', 'repeat', 'easy'));

create or replace function public.set_word_status(p_word bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_status is not null and p_status not in ('known', 'repeat', 'easy') then
    raise exception 'invalid status' using errcode = '22023';
  end if;
  update public.words
    set learning_status = p_status
    where id = p_word and student_id = (select auth.uid());
  -- Fail loudly: a silent 0-row update once hid all exercise typing.
  if not found then
    raise exception 'word not found' using errcode = 'P0002';
  end if;
end;
$$;
