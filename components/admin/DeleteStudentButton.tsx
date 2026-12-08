'use client';

import { useState, useTransition } from 'react';
import { deleteStudent } from '@/lib/admin-actions';
import { plural } from '@/lib/blog';

const button =
  'inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-medium transition-[background-color,border-color,scale] duration-200 ease-out active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent disabled:opacity-60';

/**
 * Student page, at the bottom: "Usuń ucznia" → a second step that says what goes with it
 * (words, lessons, exercises) before anything is deleted. Can't be undone.
 */
export function DeleteStudentButton({
  studentId,
  name,
  words,
  lessons,
  exercises,
}: {
  studentId: string;
  name: string;
  words: number;
  lessons: number;
  exercises: number;
}) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const goes = [
    plural(words, ['słówko', 'słówka', 'słówek']),
    plural(lessons, ['lekcja', 'lekcje', 'lekcji']),
    plural(exercises, ['ćwiczenie', 'ćwiczenia', 'ćwiczeń']),
  ].join(', ');

  function remove() {
    start(async () => {
      const result = await deleteStudent(studentId);
      if (result?.error) setError(result.error);
    });
  }

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className={`${button} border border-danger/30 text-danger hover:border-danger/60 hover:bg-danger/5`}
      >
        Usuń ucznia
      </button>
    );
  }

  return (
    <div
      role="alertdialog"
      aria-labelledby="delete-student-heading"
      className="flex max-w-xl animate-fade flex-col gap-4 rounded-3xl border border-danger/30 bg-danger/5 p-5 sm:p-6"
    >
      <div className="flex flex-col gap-1">
        <p id="delete-student-heading" className="text-sm font-semibold text-foreground">
          Usunąć ucznia {name} na zawsze?
        </p>
        <p className="text-sm text-foreground-muted">
          Zniknie konto i wszystko, co do niego należy: {goes}, postęp w nauce. Tego nie da się
          cofnąć.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={remove}
          disabled={pending}
          className={`${button} bg-danger text-background hover:bg-danger/90`}
        >
          {pending ? 'Usuwam…' : 'Usuń na zawsze'}
        </button>
        <button
          type="button"
          autoFocus
          onClick={() => setAsking(false)}
          disabled={pending}
          className={`${button} border border-foreground/20 bg-surface text-foreground hover:border-foreground/50`}
        >
          Anuluj
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
