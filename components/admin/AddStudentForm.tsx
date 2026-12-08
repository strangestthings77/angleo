'use client';

import { useActionState } from 'react';
import { FormMessage, inputClass } from '@/components/auth/fields';
import { PlusIcon } from '@/components/ui/Icon';
import { createStudent } from '@/lib/invite-actions';

/**
 * /admin → "Dodaj ucznia": just a name → an empty account (no e-mail, no password) and the
 * student's page opens, where Nicole adds words and sends the link. The student sets their own
 * e-mail and password on it.
 */
export function AddStudentForm() {
  const [state, action, pending] = useActionState(createStudent, undefined);

  return (
    <section
      aria-labelledby="add-student-heading"
      className="flex flex-col gap-5 rounded-3xl border border-border bg-surface p-6 sm:p-8"
    >
      <div className="flex flex-col gap-1">
        <h2
          id="add-student-heading"
          className="font-serif text-title tracking-display text-foreground"
        >
          Dodaj <em className="text-accent">ucznia</em>
        </h2>
        <p className="max-w-2xl text-sm text-foreground-muted">
          Wystarczy imię. Przygotujesz mu materiały i wyślesz link — uczeń założy z niego konto
          (e-mail i hasło) i od razu zobaczy wszystko, co dla niego masz.
        </p>
      </div>
      <form
        key={state?.error}
        action={action}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <label className="flex flex-1 flex-col gap-2 sm:max-w-md">
          <span className="text-sm font-medium text-foreground">Imię i nazwisko</span>
          <input
            name="name"
            required
            minLength={2}
            autoComplete="off"
            placeholder="np. Anna Kowalska"
            defaultValue={state?.name}
            className={inputClass}
          />
        </label>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-[background-color,opacity,scale] duration-200 ease-out hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent active:scale-97 disabled:opacity-60"
        >
          <PlusIcon size={16} />
          {pending ? 'Zakładam konto…' : 'Załóż konto'}
        </button>
      </form>
      <FormMessage error={state?.error} />
    </section>
  );
}
