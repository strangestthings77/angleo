-- What each student sees in /panel, switched by Nicole on the student's admin page:
-- words (Nauka · Sprawdzian · Słówka), exercises (Ćwiczenia), lessons (Lekcje). Defaults match
-- what every student saw before (words only). Students can read their row but never change it —
-- profiles has no update policy; only set_panel_tab() writes, admins only.

alter table public.profiles
  add column panel_words boolean not null default true,
  add column panel_exercises boolean not null default false,
  add column panel_lessons boolean not null default false;

comment on column public.profiles.panel_words is 'Student sees Nauka, Sprawdzian and Słówka.';
comment on column public.profiles.panel_exercises is 'Student sees the Ćwiczenia tab.';
comment on column public.profiles.panel_lessons is 'Student sees the Lekcje tab.';

create function public.set_panel_tab(p_student uuid, p_tab text, p_visible boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  if p_tab not in ('words', 'exercises', 'lessons') then
    raise exception 'unknown tab %', p_tab using errcode = '22023';
  end if;
  update public.profiles
    set panel_words = case when p_tab = 'words' then p_visible else panel_words end,
        panel_exercises = case when p_tab = 'exercises' then p_visible else panel_exercises end,
        panel_lessons = case when p_tab = 'lessons' then p_visible else panel_lessons end
    where id = p_student and role = 'student';
end;
$$;

revoke execute on function public.set_panel_tab(uuid, text, boolean) from public, anon;
grant execute on function public.set_panel_tab(uuid, text, boolean) to authenticated;
