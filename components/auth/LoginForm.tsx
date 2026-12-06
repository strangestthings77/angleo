'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useActionState, useEffect } from 'react';
import { Field, FormMessage, SubmitButton, inputClass } from '@/components/auth/fields';
import { signIn } from '@/lib/auth-actions';

export function LoginForm() {
  const params = useSearchParams();
  const [state, action] = useActionState(signIn, undefined);
  const redirectTo = state?.redirectTo;

  // Signed in: a full page load, so the panel's first render sees the new session cookie.
  useEffect(() => {
    if (redirectTo) window.location.assign(redirectTo);
  }, [redirectTo]);

  const linkError =
    params.get('blad') === 'link' ? 'Link wygasł lub jest nieprawidłowy. Zaloguj się.' : undefined;

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="next" value={params.get('next') ?? ''} />
      <Field label="E-mail">
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          className={inputClass}
        />
      </Field>
      <Field label="Hasło">
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={inputClass}
        />
      </Field>
      <FormMessage error={state?.error ?? linkError} />
      <SubmitButton pending="Logowanie…" busy={Boolean(redirectTo)}>
        Zaloguj się
      </SubmitButton>
      <Link
        href="/reset-hasla"
        className="self-center text-sm text-foreground-muted underline-offset-4 hover:text-foreground hover:underline"
      >
        Nie pamiętasz hasła?
      </Link>
    </form>
  );
}
