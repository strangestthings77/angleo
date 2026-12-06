-- Nauka (flashcards): the student marks each word "Umiem" (known) or "Do powtórki" (repeat).
-- Stored on the word itself — words are per student — so Nicole sees it too. null = not yet rated.
alter table public.words
  add column learning_status text check (learning_status in ('known', 'repeat'));

-- Students have no write access to words; this is their only way to change one, and only
-- this column of their own words.
create function public.set_word_status(p_word bigint, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_status is not null and p_status not in ('known', 'repeat') then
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

revoke execute on function public.set_word_status(bigint, text) from public, anon;
grant execute on function public.set_word_status(bigint, text) to authenticated;
