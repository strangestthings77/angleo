import Link from 'next/link';
import { Suspense } from 'react';
import { PanelBar } from '@/components/auth/PanelBar';
import { PanelSkeleton } from '@/components/auth/PanelSkeleton';
import { AddStudentForm } from '@/components/admin/AddStudentForm';
import { PendingStudents } from '@/components/admin/PendingStudents';
import { Eyebrow } from '@/components/text/Eyebrow';
import { Heading } from '@/components/text/Heading';
import { Container } from '@/components/ui/Container';
import { ArrowRightIcon } from '@/components/ui/Icon';
import { MainLayout } from '@/layouts/MainLayout';
import { getStudents, requireAdmin } from '@/lib/auth';
import { pluralForm } from '@/lib/blog';
import { getInvitedStudentIds, isPlaceholderEmail } from '@/lib/invites';
import { buildMetadata } from '@/lib/metadata';

export const metadata = buildMetadata({
  title: 'Panel administratora | Angleo',
  description: 'Lista uczniów i zarządzanie strefą ucznia Angleo.',
  path: '/admin',
  noindex: true,
});

export default function AdminPage() {
  return (
    <MainLayout>
      <Suspense fallback={<PanelSkeleton />}>
        <AdminDashboard />
      </Suspense>
    </MainLayout>
  );
}

const dateFormat = new Intl.DateTimeFormat('pl-PL', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Warsaw',
});

async function AdminDashboard() {
  const user = await requireAdmin();
  const [all, invited] = await Promise.all([getStudents(), getInvitedStudentIds()]);
  const waiting = all.filter((s) => s.approvedAt === null);
  const students = all.filter((s) => s.approvedAt !== null);

  return (
    <>
      <PanelBar user={user} area="admin" />

      <Container className="flex flex-col gap-10 py-section">
        {waiting.length > 0 && <PendingStudents students={waiting} />}
        <AddStudentForm />

        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-4">
            <Eyebrow>Uczniowie</Eyebrow>
            <Heading size="md">
              Wszyscy <em>uczniowie</em>
            </Heading>
          </div>
          <p className="font-serif text-display-sm tracking-display text-foreground tabular-nums">
            {students.length}
            <span className="ml-2 font-sans text-sm text-foreground-muted">
              {pluralForm(students.length, ['konto', 'konta', 'kont'])}
            </span>
          </p>
        </div>

        {students.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-border p-8 text-foreground-muted">
            Nie masz jeszcze uczniów. Dodaj pierwszego powyżej — przygotujesz mu słówka i wyślesz
            link do założenia konta.
          </p>
        ) : (
          <div className="animate-fade overflow-x-auto rounded-3xl border border-border bg-surface">
            <table className="w-full min-w-3xl text-left text-sm">
              <thead className="border-b border-border text-xs tracking-eyebrow text-foreground-muted uppercase">
                <tr>
                  <th scope="col" className="px-6 py-4 font-medium">
                    Imię i nazwisko
                  </th>
                  <th scope="col" className="px-6 py-4 font-medium">
                    E-mail
                  </th>
                  <th scope="col" className="px-6 py-4 font-medium">
                    Opanowane słówka
                  </th>
                  <th scope="col" className="px-6 py-4 font-medium">
                    Dołączył(a)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {students.map((student) => (
                  <tr
                    key={student.id}
                    className="transition-colors duration-150 hover:bg-background"
                  >
                    <td className="px-6 py-4 font-medium text-foreground">
                      <Link
                        href={`/admin/uczniowie/${student.id}`}
                        className="group inline-flex items-center gap-2 hover:text-accent"
                      >
                        {student.name ?? student.email}
                        {invited.has(student.id) && (
                          <span className="rounded-full bg-warning/20 px-2 py-0.5 text-xs font-normal text-foreground">
                            czeka na ucznia
                          </span>
                        )}
                        <ArrowRightIcon className="text-foreground-muted transition-transform duration-200 ease-out-soft group-hover:translate-x-0.5 group-hover:text-accent motion-reduce:transition-none" />
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-foreground-muted">
                      {isPlaceholderEmail(student.email) ? (
                        '—'
                      ) : (
                        <a href={`mailto:${student.email}`} className="hover:text-foreground">
                          {student.email}
                        </a>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {student.mastery.total === 0 ? (
                        <span className="text-foreground-muted">Brak słówek</span>
                      ) : (
                        <span className="tabular-nums">
                          <span className="font-medium text-foreground">
                            {student.mastery.mastered}
                          </span>
                          <span className="text-foreground-muted">
                            {' '}
                            / {student.mastery.total}
                            {student.mastery.learning > 0 &&
                              ` · do powtórki ${student.mastery.learning}`}
                          </span>
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-foreground-muted tabular-nums">
                      {dateFormat.format(new Date(student.createdAt))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Container>
    </>
  );
}
