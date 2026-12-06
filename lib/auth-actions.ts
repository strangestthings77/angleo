'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { SIGN_UP_ENABLED, STUDENT_AREA_ENABLED } from '@/lib/student-area';
import { createClient } from '@/lib/supabase/server';

export type AuthState =
  | {
      error?: string;
      notice?: string;
      /** Signed in: where the form sends the browser (a full page load, see signIn). */
      redirectTo?: string;
    }
  | undefined;

/** Only same-site relative paths — never redirect to user-supplied hosts. */
function safeNext(value: FormDataEntryValue | null, fallback: string): string {
  const next = typeof value === 'string' ? value : '';
  return next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}

async function siteOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host');
  const proto = h.get('x-forwarded-proto') ?? (host?.startsWith('localhost') ? 'http' : 'https');
  return host
    ? `${proto}://${host}`
    : (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000');
}

const signInSchema = z.object({
  email: z.email('Podaj poprawny adres e-mail'),
  password: z.string().min(1, 'Podaj hasło'),
});

export async function signIn(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return {
      error:
        error.code === 'email_not_confirmed'
          ? 'Potwierdź adres e-mail — link wysłaliśmy przy rejestracji.'
          : 'Nieprawidłowy e-mail lub hasło.',
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .single();
  // No redirect() here: rendering /admin or /panel inside this action response, while the new
  // session cookie is only being set, could leave the page empty until a refresh. The form does
  // a full page load instead, so the first render reads the fresh session like any other.
  revalidatePath('/', 'layout');
  return {
    redirectTo: safeNext(formData.get('next'), profile?.role === 'admin' ? '/admin' : '/panel'),
  };
}

const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Podaj imię i nazwisko').max(100),
  email: z.email('Podaj poprawny adres e-mail'),
  password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków').max(72),
});

export async function signUp(_: AuthState, formData: FormData): Promise<AuthState> {
  if (!STUDENT_AREA_ENABLED || !SIGN_UP_ENABLED) {
    return { error: 'Rejestracja jest wyłączona — konto założy dla Ciebie lektorka.' };
  }
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.name },
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=/panel`,
    },
  });
  if (error) return { error: signUpError(error.code) };

  // Email confirmation off → signed in straight away: /panel shows the "waiting" notice. A full
  // page load (like signIn), so the first render reads the new session cookie.
  if (data.session) {
    revalidatePath('/', 'layout');
    return { redirectTo: '/panel' };
  }
  return {
    notice:
      'Sprawdź skrzynkę i kliknij link, żeby potwierdzić adres e-mail. Potem zatwierdzę Twoje ' +
      'konto — wtedy zobaczysz swoje słówka w strefie ucznia.',
  };
}

function signUpError(code: string | undefined): string {
  switch (code) {
    case 'user_already_exists':
    case 'email_exists':
      return 'Konto z tym adresem już istnieje — zaloguj się albo zresetuj hasło.';
    case 'weak_password':
      return 'Hasło jest zbyt proste — użyj dłuższego albo z cyframi i znakami.';
    case 'signup_disabled':
      return 'Rejestracja jest chwilowo wyłączona. Napisz do mnie, a założę Ci konto.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Za dużo prób naraz — spróbuj ponownie za kilka minut.';
    default:
      return 'Nie udało się utworzyć konta. Spróbuj ponownie.';
  }
}

const resetSchema = z.object({ email: z.email('Podaj poprawny adres e-mail') });

/**
 * "Nie pamiętasz hasła?" — e-mails a link that signs the user in on /auth/callback and lands on
 * /nowe-haslo. Same answer whether or not the address has an account (no account probing).
 */
export async function requestPasswordReset(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/nowe-haslo`,
  });
  if (error?.code === 'over_email_send_rate_limit' || error?.code === 'over_request_rate_limit') {
    return { error: 'Za dużo prób naraz — spróbuj ponownie za kilka minut.' };
  }
  return {
    notice:
      'Jeśli konto z tym adresem istnieje, wysłaliśmy link do ustawienia nowego hasła. ' +
      'Sprawdź skrzynkę (także spam) i otwórz link w tej samej przeglądarce.',
  };
}

const newPasswordSchema = z
  .object({
    password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków').max(72),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'Hasła się różnią — wpisz je jeszcze raz.' });

/** Sets a new password for the signed-in user (after the reset link, or any time). */
export async function updatePassword(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = newPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) {
    return { error: 'Link wygasł — poproś o nowy na stronie „Nie pamiętasz hasła?”.' };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return {
      error:
        error.code === 'same_password'
          ? 'To jest Twoje obecne hasło — wpisz inne.'
          : error.code === 'weak_password'
            ? 'Hasło jest zbyt proste — użyj dłuższego albo z cyframi i znakami.'
            : 'Nie udało się zmienić hasła. Spróbuj ponownie.',
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', claims.claims.sub)
    .single();
  revalidatePath('/', 'layout');
  return { redirectTo: profile?.role === 'admin' ? '/admin' : '/panel' };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}
