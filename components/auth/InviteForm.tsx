'use client';

import { useActionState, useEffect, useState } from 'react';
import { Field, FormMessage, SubmitButton, inputClass } from '@/components/auth/fields';
import { EyeIcon, EyeOffIcon } from '@/components/ui/Icon';
import { acceptInvite } from '@/lib/invite-actions';

/**
 * /zaproszenie/<token>: the student's own e-mail + a new password → set on the account Nicole
 * prepared, signed in, then a full page load into /panel (as LoginForm does).
 */
export function InviteForm({ token }: { token: string }) {
  const [state, action] = useActionState(acceptInvite, undefined);
  const [visible, setVisible] = useState(false);
  const redirectTo = state?.redirectTo;

  useEffect(() => {
    if (redirectTo) window.location.assign(redirectTo);
  }, [redirectTo]);

  return (
    // Re-keyed per result so the typed e-mail (sent back by the action) refills after an error.
    <form key={state?.error} action={action} className="flex flex-col gap-5">
      <input type="hidden" name="token" value={token} />
      <Field label="Twój e-mail" hint="nim będziesz się logować">
        <input
          name="email"
          type="email"
          required
          autoFocus
          defaultValue={state?.email}
          autoComplete="email"
          className={inputClass}
        />
      </Field>
      <Field label="Hasło" hint="min. 8 znaków — wymyśl własne">
        <span className="relative">
          <input
            name="password"
            type={visible ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete="new-password"
            className={`${inputClass} pr-12`}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Ukryj hasło' : 'Pokaż hasło'}
            aria-pressed={visible}
            className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-foreground-muted transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          >
            {visible ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
          </button>
        </span>
      </Field>
      <FormMessage error={state?.error} />
      <SubmitButton pending="Zapisuję…" busy={Boolean(redirectTo)}>
        Załóż konto i wejdź
      </SubmitButton>
    </form>
  );
}
