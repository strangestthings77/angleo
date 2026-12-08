import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PanelSkeleton } from '@/components/auth/PanelSkeleton';
import { LessonList } from '@/components/lessons/LessonList';
import { NewLessonForm } from '@/components/lessons/NewLessonForm';
import { MasteryBar } from '@/components/progress/MasteryBar';
import { Eyebrow } from '@/components/text/Eyebrow';
import { Heading } from '@/components/text/Heading';
import { Container } from '@/components/ui/Container';
import { Tabs } from '@/components/ui/Tabs';
import { AddWordForm } from '@/components/words/AddWordForm';
import { PasteWords } from '@/components/words/PasteWords';
import { WordTable } from '@/components/words/WordTable';
import { DeleteStudentButton } from '@/components/admin/DeleteStudentButton';
import { InviteLink } from '@/components/admin/InviteLink';
import { PanelTabSwitches } from '@/components/admin/PanelTabSwitches';
import { AdminExerciseList } from '@/components/exercises/AdminExerciseList';
import { ExerciseForm } from '@/components/exercises/ExerciseForm';
import { MainLayout } from '@/layouts/MainLayout';
import { getStudent, getStudentWords } from '@/lib/auth';
import { categoryNames } from '@/lib/word-categories';
import { getStudentExercises } from '@/lib/exercises';
import { getStudentInvite, isPlaceholderEmail } from '@/lib/invites';
import { getStudentLessons } from '@/lib/lessons';
import { buildMetadata } from '@/lib/metadata';

export const metadata = buildMetadata({
  title: 'Uczeń – panel administratora | Angleo',
  description: 'Postęp i słówka ucznia w panelu administratora Angleo.',
  path: '/admin',
  noindex: true,
});

const dateFormat = new Intl.DateTimeFormat('pl-PL', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Warsaw',
});

export default function StudentPage({ params }: PageProps<'/admin/uczniowie/[id]'>) {
  return (
    <MainLayout>
      <Suspense fallback={<PanelSkeleton />}>
        <StudentDetail params={params} />
      </Suspense>
    </MainLayout>
  );
}

async function StudentDetail({ params }: { params: PageProps<'/admin/uczniowie/[id]'>['params'] }) {
  const { id } = await params;
  // getStudent() runs requireAdmin() — non-admins are redirected before any data is read.
  const student = await getStudent(id);
  if (!student) notFound();
  const [words, exercises, lessons, invite] = await Promise.all([
    getStudentWords(student.id),
    getStudentExercises(student.id),
    getStudentLessons(student.id),
    getStudentInvite(student.id),
  ]);

  return (
    <>
      <section className="border-b border-border">
        <Container className="flex flex-col gap-6 pt-10 pb-10 md:pt-14">
          <Link
            href="/admin"
            className="animate-rise self-start text-sm text-foreground-muted hover:text-foreground"
          >
            ← Wszyscy uczniowie
          </Link>
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="flex animate-rise flex-col gap-3 rise-step-1">
              <Eyebrow>Uczeń</Eyebrow>
              <Heading as="h1" size="lg">
                {student.name ?? student.email}
              </Heading>
              <p className="text-sm text-foreground-muted">
                {isPlaceholderEmail(student.email)
                  ? 'Bez e-maila — uczeń poda go sam'
                  : student.email}{' '}
                · {isPlaceholderEmail(student.email) ? 'konto z' : 'dołączył(a)'}{' '}
                {dateFormat.format(new Date(student.createdAt))}
              </p>
              <div className="pt-2">
                <PanelTabSwitches studentId={student.id} panel={student.panel} />
              </div>
              {invite && invite.state !== 'used' && (
                <div className="pt-2">
                  <InviteLink studentId={student.id} name={student.name} invite={invite} />
                </div>
              )}
            </div>
            {words.length > 0 && (
              <div className="w-full animate-rise rounded-3xl border border-border bg-surface p-5 rise-step-2 md:w-auto">
                <MasteryBar words={words} label="Słówka ucznia" />
              </div>
            )}
          </div>
        </Container>
      </section>

      <Container className="pt-10 pb-section md:pt-14">
        <Tabs
          label="Uczeń"
          tabs={[
            {
              id: 'slowka',
              label: 'Słówka',
              badge: words.length,
              content: (
                <section className="flex flex-col gap-6">
                  <div className="flex flex-col gap-3">
                    <SectionEyebrow hidden={!student.panel.words}>Słówka ucznia</SectionEyebrow>
                    <p className="text-sm text-foreground-muted">
                      {words.length === 0
                        ? 'Brak słówek — wklej kilka poniżej albo dodaj pierwsze w „Dodaj słówko”.'
                        : 'Kliknij pole, żeby je poprawić. Enter zapisuje, Esc cofa. Najnowsze są na górze.'}
                    </p>
                  </div>
                  <PasteWords studentId={student.id} existing={words.map((w) => w.term)} />
                  {words.length > 0 && <WordTable words={words} studentId={student.id} />}
                </section>
              ),
            },
            {
              id: 'dodaj-slowko',
              label: 'Dodaj słówko',
              content: (
                <section className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-14">
                  <div className="flex flex-col gap-3">
                    <SectionEyebrow hidden={!student.panel.words}>Słówka ucznia</SectionEyebrow>
                    <Heading size="sm">
                      Dodaj <em>słówko</em>
                    </Heading>
                    <p className="text-sm text-foreground-muted">
                      Uczeń zobaczy je w „Moje słówka” i w teście. Test wybacza brak polskich znaków
                      i drobne literówki.
                    </p>
                  </div>
                  <div className="rounded-3xl border border-border bg-surface p-6 sm:p-8">
                    <AddWordForm studentId={student.id} categories={categoryNames(words)} />
                  </div>
                </section>
              ),
            },
            {
              id: 'cwiczenia',
              label: 'Ćwiczenia',
              badge: exercises.length,
              content: (
                <section className="flex flex-col gap-6">
                  <div className="flex flex-col gap-3">
                    <SectionEyebrow hidden={!student.panel.exercises}>
                      Ćwiczenia ucznia
                    </SectionEyebrow>
                    <Heading size="sm">
                      Dodaj <em>ćwiczenie</em>
                    </Heading>
                    <p className="text-sm text-foreground-muted">
                      Tekst z lukami do uzupełnienia. W „Podgląd na żywo” widzisz, co uczeń wpisuje.
                    </p>
                  </div>
                  <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                    <div className="rounded-3xl border border-border bg-surface p-6 sm:p-8">
                      <ExerciseForm studentId={student.id} />
                    </div>
                    <AdminExerciseList studentId={student.id} exercises={exercises} />
                  </div>
                </section>
              ),
            },
            {
              id: 'lekcje',
              label: 'Lekcje',
              badge: lessons.length,
              content: (
                <section className="flex flex-col gap-6">
                  <div className="flex flex-col gap-3">
                    <SectionEyebrow hidden={!student.panel.lessons}>Lekcje ucznia</SectionEyebrow>
                    <Heading size="sm">
                      Notatki z <em>lekcji</em>
                    </Heading>
                    <p className="text-sm text-foreground-muted">
                      Każda lekcja ma wspólne notatki — Ty i uczeń piszecie w nich na żywo.
                    </p>
                  </div>
                  <NewLessonForm studentId={student.id} next={(lessons[0]?.number ?? 0) + 1} />
                  <LessonList
                    lessons={lessons}
                    href={(lesson) => `/admin/uczniowie/${student.id}/lekcje/${lesson.id}`}
                    empty={{
                      title: 'Brak lekcji',
                      body: 'Utwórz pierwszą — uczeń zobaczy ją w zakładce „Lekcje”.',
                    }}
                  />
                </section>
              ),
            },
          ]}
        />
      </Container>

      <Container className="pb-section">
        <section className="flex flex-col gap-3 border-t border-border pt-8">
          <p className="text-xs font-medium tracking-eyebrow text-foreground-muted uppercase">
            Usuwanie
          </p>
          <DeleteStudentButton
            studentId={student.id}
            name={student.name ?? student.email}
            words={words.length}
            lessons={lessons.length}
            exercises={exercises.length}
          />
        </section>
      </Container>
    </>
  );
}

/** Section label, with a note when the student doesn't see this part of the panel. */
function SectionEyebrow({ hidden, children }: { hidden: boolean; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Eyebrow>{children}</Eyebrow>
      {hidden && (
        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs text-foreground-muted">
          ukryte u ucznia
        </span>
      )}
    </div>
  );
}
