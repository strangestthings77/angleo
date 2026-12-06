'use client';

import { useSearchParams } from 'next/navigation';
import { useActionState } from 'react';
import { Field, FormMessage, SubmitButton, inputClass } from '@/components/auth/fields';
import { requestPasswordReset } from '@/lib/auth-actions';

/** /reset-hasla: e-mail → reset link. */
export function ResetPasswordForm() {
  const params = useSearchParams();
  const [state, action] = useActionState(requestPasswordReset, undefined);

  if (state?.notice) return <FormMessage notice={state.notice} />;

  const linkError =
    params.get('blad') === 'link'
      ? 'Link wygasł albo był już użyty — poproś o nowy poniżej.'
      : undefined;

  return (
    <form action={action} className="flex flex-col gap-5">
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
      <FormMessage error={state?.error ?? linkError} />
      <SubmitButton pending="Wysyłanie…">Wyślij link</SubmitButton>
    </form>
  );
}
