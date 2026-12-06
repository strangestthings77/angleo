-- Self sign-up with approval: a new account waits until Nicole approves it in /admin. Until
-- then /panel shows a "waiting for approval" screen (the app checks approved_at; a waiting
-- account has no words, lessons or exercises, and RLS keeps everyone to their own rows anyway).
-- Every account that exists today is approved.

alter table public.profiles add column approved_at timestamptz;
update public.profiles set approved_at = created_at;

comment on column public.profiles.approved_at is
  'When an admin approved the account (null = waiting). Admins and older accounts: set.';

-- Admin approves a waiting student.
create function public.approve_student(p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  update public.profiles
    set approved_at = now()
    where id = p_student and role = 'student' and approved_at is null;
end;
$$;

-- Admin rejects a waiting student: the account is deleted (profile and the rest cascade).
-- Approved students can't be deleted this way.
create function public.reject_student(p_student uuid)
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
    where u.id = p_student and p.id = u.id and p.role = 'student' and p.approved_at is null;
end;
$$;

revoke execute on function public.approve_student(uuid) from public, anon;
revoke execute on function public.reject_student(uuid) from public, anon;
grant execute on function public.approve_student(uuid) to authenticated;
grant execute on function public.reject_student(uuid) to authenticated;
