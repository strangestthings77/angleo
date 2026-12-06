'use client';

import { useActionState, useEffect } from 'react';
import { Field, FormMessage, SubmitButton, inputClass } from '@/components/auth/fields';
import { updatePassword } from '@/lib/auth-actions';

/** /nowe-haslo: new password twice, then on to the user's area (full page load, as LoginForm). */
export function NewPasswordForm() {
  const [state, action] = useActionState(updatePassword, undefined);
  const redirectTo = state?.redirectTo;

  useEffect(() => {
    if (redirectTo) window.location.assign(redirectTo);
  }, [redirectTo]);

  return (
    <form action={action} className="flex flex-col gap-5">
      <Field label="Nowe hasło" hint="min. 8 znaków">
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
      </Field>
      <Field label="Powtórz hasło">
        <input
          name="confirm"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={inputClass}
        />
      </Field>
      <FormMessage error={state?.error} />
      <SubmitButton pending="Zapisywanie…" busy={Boolean(redirectTo)}>
        Ustaw nowe hasło
      </SubmitButton>
    </form>
  );
}
