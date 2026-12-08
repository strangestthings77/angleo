-- Accounts Nicole creates herself (/admin → "Dodaj ucznia"): the auth user is made by the server
-- with the secret key (no password, e-mail already confirmed, approved at once), and the student
-- gets a one-time link to /zaproszenie/<token>, where they set a password and land in /panel.
-- One row per invited student; a new link replaces the old token.

create table public.student_invites (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  -- Random, unguessable (24 bytes, base64url). Kept readable so Nicole can copy the link again;
  -- only admins can read it (RLS), the invite page looks it up on the server with the secret key.
  token text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  -- Set when the student chose a password — the link stops working.
  used_at timestamptz
);

comment on table public.student_invites is
  'One-time "set your password" links for accounts the admin created. Server writes only.';

alter table public.student_invites enable row level security;

-- Admins see the link and its state on the student page. No write policies: the server writes
-- with the secret key after checking the admin role.
create policy "student_invites: admins read"
  on public.student_invites for select to authenticated
  using ((select public.is_admin()));
