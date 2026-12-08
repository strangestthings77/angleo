'use server';

import { randomBytes, randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { AuthState } from '@/lib/auth-actions';
import { requireAdmin } from '@/lib/auth';
import { findInvite, INVITE_DAYS, placeholderEmail } from '@/lib/invites';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

const NO_KEY =
  'Brakuje klucza SUPABASE_SECRET_KEY na serwerze — bez niego nie da się założyć konta.';

const EMAIL_TAKEN = 'Ten e-mail ma już konto — zaloguj się nim albo wpisz inny.';

const newToken = () => randomBytes(24).toString('base64url');
const expiry = () => new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000).toISOString();

const nameSchema = z.string().trim().min(2, 'Wpisz imię ucznia').max(100);

export type CreateStudentState = { error?: string; name?: string } | undefined;

/**
 * Nicole adds a student by name only: an empty account (no e-mail of their own, no password,
 * approved) with a one-time link. Her page for that student opens — she adds words there and
 * sends the link; the student sets their e-mail and password on it (acceptInvite).
 */
export async function createStudent(
  _: CreateStudentState,
  formData: FormData,
): Promise<CreateStudentState> {
  await requireAdmin();
  const name = String(formData.get('name') ?? '');
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, name };
  const admin = createAdminClient();
  if (!admin) return { error: NO_KEY, name };

  const { data, error } = await admin.auth.admin.createUser({
    email: placeholderEmail(randomUUID()),
    email_confirm: true,
    user_metadata: { full_name: parsed.data },
  });
  if (error || !data.user) {
    console.error('[createStudent]', error);
    return { error: 'Nie udało się założyć konta. Spróbuj ponownie.', name };
  }

  const id = data.user.id;
  // The profile row comes from the sign-up trigger; Nicole made the account, so it's approved.
  const [{ error: approveError }, { error: inviteError }] = await Promise.all([
    admin.from('profiles').update({ approved_at: new Date().toISOString() }).eq('id', id),
    admin
      .from('student_invites')
      .insert({ student_id: id, token: newToken(), expires_at: expiry() }),
  ]);
  if (approveError || inviteError) {
    console.error('[createStudent]', approveError ?? inviteError);
    return { error: 'Konto powstało, ale coś poszło nie tak — odśwież listę uczniów.' };
  }

  revalidatePath('/admin');
  redirect(`/admin/uczniowie/${id}`);
}

/** A fresh link for a student who hasn't used theirs yet (the old one stops working). */
export async function renewInvite(studentId: string): Promise<{ error?: string }> {
  await requireAdmin();
  if (!z.uuid().safeParse(studentId).success) return { error: 'Nieznany uczeń.' };
  const admin = createAdminClient();
  if (!admin) return { error: NO_KEY };
  const { error } = await admin
    .from('student_invites')
    .update({ token: newToken(), expires_at: expiry(), created_at: new Date().toISOString() })
    .eq('student_id', studentId)
    .is('used_at', null);
  if (error) return { error: 'Nie udało się utworzyć nowego linku.' };
  revalidatePath(`/admin/uczniowie/${studentId}`);
  return {};
}

const acceptSchema = z.object({
  token: z.string().min(1),
  email: z.email('Wpisz poprawny adres e-mail'),
  password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków').max(72),
});

/**
 * /zaproszenie/<token>: the student types their e-mail and a password → both are set on the
 * account Nicole prepared, the link is used up, and they're signed in (the form then loads
 * /panel, as signIn does). From then on they sign in on /logowanie.
 */
/** The typed e-mail comes back on errors — React resets the form after an action. */
export type InviteState = (NonNullable<AuthState> & { email?: string }) | undefined;

export async function acceptInvite(_: InviteState, formData: FormData): Promise<InviteState> {
  const typed = String(formData.get('email') ?? '');
  const parsed = acceptSchema.safeParse({ ...Object.fromEntries(formData), email: typed.trim() });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, email: typed };
  const { token, password } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  const invite = await findInvite(token);
  if (!invite.ok) {
    return {
      email: typed,
      error:
        invite.reason === 'unavailable'
          ? 'Zakładanie kont jest chwilowo niedostępne. Napisz do mnie.'
          : 'Ten link już nie działa — poproś o nowy.',
    };
  }

  const admin = createAdminClient()!;
  // profiles.email mirrors every account's e-mail (lowercase, like auth). Checked first: for a taken address Supabase
  // only answers "Error updating user", with no code to tell it apart.
  const { data: taken } = await admin
    .from('profiles')
    .select('id')
    .eq('email', email)
    .neq('id', invite.studentId)
    .limit(1);
  if (taken?.length) return { email: typed, error: EMAIL_TAKEN };

  const { error } = await admin.auth.admin.updateUserById(invite.studentId, {
    email,
    email_confirm: true,
    password,
  });
  if (error) {
    console.error('[acceptInvite]', error.code, error.message);
    return {
      email: typed,
      error:
        error.code === 'email_exists' || error.code === 'user_already_exists'
          ? EMAIL_TAKEN
          : error.code === 'weak_password'
            ? 'Hasło jest zbyt proste — użyj dłuższego albo z cyframi i znakami.'
            : 'Nie udało się zapisać. Spróbuj ponownie.',
    };
  }
  await Promise.all([
    admin.from('profiles').update({ email }).eq('id', invite.studentId),
    admin
      .from('student_invites')
      .update({ used_at: new Date().toISOString() })
      .eq('student_id', invite.studentId),
  ]);

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  // No revalidatePath here: it would re-render this page as "link used" before the form's full
  // page load to /panel runs (the form unmounts, the student is stuck on the link page).
  return { redirectTo: signInError ? '/logowanie' : '/panel' };
}
