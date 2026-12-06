'use client';

import { useTransition } from 'react';
import { approveStudent, rejectStudent } from '@/lib/admin-actions';
import type { StudentListRow } from '@/lib/auth';

const dateFormat = new Intl.DateTimeFormat('pl-PL', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Warsaw',
});

const button =
  'inline-flex h-10 items-center justify-center rounded-full px-4 text-sm font-medium transition-[background-color,border-color,scale] duration-200 ease-out active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent disabled:opacity-60';

/** "Do zatwierdzenia" on /admin: people who signed up themselves, waiting for Nicole. */
export function PendingStudents({ students }: { students: StudentListRow[] }) {
  return (
    <section
      id="do-zatwierdzenia"
      aria-labelledby="pending-heading"
      className="flex animate-fade scroll-mt-24 flex-col gap-4 rounded-3xl border border-accent/30 bg-accent/5 p-6 sm:p-8"
    >
      <div className="flex flex-col gap-1">
        <h2 id="pending-heading" className="font-serif text-title tracking-display text-foreground">
          Do zatwierdzenia
        </h2>
        <p className="text-sm text-foreground-muted">
          Te osoby założyły konto same. Do czasu zatwierdzenia widzą tylko informację, że czekają.
        </p>
      </div>
      <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-surface">
        {students.map((student) => (
          <PendingRow key={student.id} student={student} />
        ))}
      </ul>
    </section>
  );
}

function PendingRow({ student }: { student: StudentListRow }) {
  const [pending, startTransition] = useTransition();
  const label = student.name ?? student.email;

  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="truncate font-medium text-foreground">{label}</p>
        <p className="truncate text-sm text-foreground-muted">
          <a href={`mailto:${student.email}`} className="hover:text-foreground">
            {student.email}
          </a>{' '}
          · {dateFormat.format(new Date(student.createdAt))}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => startTransition(() => approveStudent(student.id))}
          className={`${button} bg-foreground text-background hover:bg-foreground/85`}
        >
          Zatwierdź
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (window.confirm(`Odrzucić „${label}”? Konto zostanie usunięte.`)) {
              startTransition(() => rejectStudent(student.id));
            }
          }}
          className={`${button} border border-foreground/20 text-foreground hover:border-foreground/50`}
        >
          Odrzuć
        </button>
      </div>
    </li>
  );
}
