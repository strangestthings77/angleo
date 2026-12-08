-- Admin removes a student for good (/admin/uczniowie/<id> → "Usuń ucznia"): the auth user is
-- deleted and everything of theirs cascades — profile, words, lessons, exercises and attempts,
-- practice log, invite link. Students only: an admin account can never be deleted this way.

create function public.delete_student(p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  delete from auth.users u
    using public.profiles p
    where u.id = p_student and p.id = u.id and p.role = 'student';
  if not found then
    raise exception 'not a student' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.delete_student(uuid) from public, anon;
grant execute on function public.delete_student(uuid) to authenticated;
