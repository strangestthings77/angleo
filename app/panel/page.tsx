import { Suspense } from 'react';
import { PanelBar } from '@/components/auth/PanelBar';
import { PanelSkeleton } from '@/components/auth/PanelSkeleton';
import { WaitingForApproval } from '@/components/auth/WaitingForApproval';
import { BadgeCard } from '@/components/progress/BadgeCard';
import { StudentExerciseList } from '@/components/exercises/StudentExerciseList';
import { LessonList } from '@/components/lessons/LessonList';
import { Tabs, type Tab } from '@/components/ui/Tabs';
import { NewWordToasts } from '@/components/words/NewWordToasts';
import { WordBoard } from '@/components/words/WordBoard';
import { WordQuiz } from '@/components/words/WordQuiz';
import { WordStudy } from '@/components/words/WordStudy';
import { Heading } from '@/components/text/Heading';
import { Container } from '@/components/ui/Container';
import { MainLayout } from '@/layouts/MainLayout';
import { getMyPracticeDays, getMyWords, requireUser } from '@/lib/auth';
import { getMyExercises } from '@/lib/exercises';
import { getMyLessons } from '@/lib/lessons';
import { buildMetadata } from '@/lib/metadata';
import { PANEL_EXERCISES_TAB, PANEL_LESSONS_TAB } from '@/lib/student-area';

export const metadata = buildMetadata({
  title: 'Strefa ucznia | Angleo',
  description: 'Twoje słówka, postęp i ćwiczenia z angielskiego biznesowego w jednym miejscu.',
  path: '/panel',
  noindex: true,
});

export default function StudentPanelPage() {
  return (
    <MainLayout>
      <Suspense fallback={<PanelSkeleton />}>
        <StudentDashboard />
      </Suspense>
    </MainLayout>
  );
}

async function StudentDashboard() {
  const user = await requireUser('/panel');
  if (!user.approved) {
    return (
      <>
        <PanelBar user={user} area="student" />
        <WaitingForApproval />
      </>
    );
  }
  const [words, practice, exercises, lessons] = await Promise.all([
    getMyWords(),
    getMyPracticeDays(),
    PANEL_EXERCISES_TAB ? getMyExercises() : [],
    PANEL_LESSONS_TAB ? getMyLessons() : [],
  ]);

  const tabs: Tab[] = [
    { id: 'nauka', label: 'Nauka', content: <WordStudy words={words} /> },
    { id: 'sprawdzian', label: 'Sprawdzian', content: <WordQuiz words={words} /> },
    {
      id: 'slowka',
      label: 'Słówka',
      badge: words.length,
      content: (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <Heading size="sm">
              Moje <em>słówka</em>
            </Heading>
            <p className="text-sm text-foreground-muted">
              Wszystkie Twoje słówka do sprawdzenia. Najedź na słówko (albo je dotknij), żeby
              zobaczyć tłumaczenie.
            </p>
          </div>
          {words.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-border p-8 text-foreground-muted">
              Słówka z Twoich lekcji pojawią się tutaj.
            </p>
          ) : (
            <WordBoard words={words} />
          )}
        </div>
      ),
    },
  ];
  if (PANEL_LESSONS_TAB) {
    tabs.push({
      id: 'lekcje',
      label: 'Lekcje',
      badge: lessons.length || undefined,
      content: (
        <LessonList
          lessons={lessons}
          href={(lesson) => `/panel/lekcje/${lesson.id}`}
          empty={{
            title: 'Tu pojawią się Twoje lekcje',
            body: 'Każda lekcja ma wspólne notatki — piszemy w nich razem, na żywo.',
          }}
        />
      ),
    });
  }
  if (PANEL_EXERCISES_TAB) {
    tabs.push({
      id: 'cwiczenia',
      label: 'Ćwiczenia',
      badge: exercises.filter((e) => !e.attempt?.submittedAt).length || undefined,
      content: <StudentExerciseList exercises={exercises} />,
    });
  }

  return (
    <>
      <PanelBar user={user} area="student" />
      <NewWordToasts studentId={user.id} />

      <Container className="flex flex-col gap-12 pt-10 pb-section md:pt-14">
        <Tabs
          label="Strefa ucznia"
          tabs={tabs}
          aside={<BadgeCard words={words} log={practice} />}
        />
      </Container>
    </>
  );
}
