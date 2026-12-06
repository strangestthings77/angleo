'use client';

import { useActionState, useEffect } from 'react';
import { Field, FormMessage, SubmitButton, inputClass } from '@/components/auth/fields';
import { signUp } from '@/lib/auth-actions';

export function SignUpForm() {
  const [state, action] = useActionState(signUp, undefined);
  const redirectTo = state?.redirectTo;

  // Signed in straight away (no e-mail confirmation): a full page load, as in LoginForm.
  useEffect(() => {
    if (redirectTo) window.location.assign(redirectTo);
  }, [redirectTo]);

  if (state?.notice) return <FormMessage notice={state.notice} />;

  return (
    <form action={action} className="flex flex-col gap-5">
      <Field label="Imię i nazwisko">
        <input name="name" required minLength={2} autoComplete="name" className={inputClass} />
      </Field>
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
      <Field label="Hasło" hint="min. 8 znaków">
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
      </Field>
      <FormMessage error={state?.error} />
      <SubmitButton pending="Tworzenie konta…" busy={Boolean(redirectTo)}>
        Załóż konto
      </SubmitButton>
    </form>
  );
}
