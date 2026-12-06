import { Suspense } from 'react';
import { PanelBar } from '@/components/auth/PanelBar';
import { PanelSkeleton } from '@/components/auth/PanelSkeleton';
import { WaitingForApproval } from '@/components/auth/WaitingForApproval';
import { BadgeCard } from '@/components/progress/BadgeCard';
import { StudentExerciseList } from '@/components/exercises/StudentExerciseList';
import { LessonList } from '@/components/lessons/LessonList';
import { Tabs, type Tab } from '@/components/ui/Tabs';
import { NewWordToasts } from '@/components/words/NewWordToasts';
import { PracticeGoal } from '@/components/progress/PracticeGoal';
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
import { PANEL_PROGRESS_CARD } from '@/lib/student-area';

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
  // Which tabs this student sees — Nicole switches them on the student's admin page.
  const { panel } = user;
  const [words, practice, exercises, lessons] = await Promise.all([
    panel.words ? getMyWords() : [],
    panel.words ? getMyPracticeDays() : [],
    panel.exercises ? getMyExercises() : [],
    panel.lessons ? getMyLessons() : [],
  ]);

  const tabs: Tab[] = [];
  if (panel.words) {
    tabs.push(
      {
        id: 'nauka',
        label: 'Nauka',
        hint: 'fiszki: polski → angielski',
        content: <WordStudy words={words} />,
      },
      {
        id: 'sprawdzian',
        label: 'Sprawdzian',
        hint: 'wpisujesz po angielsku',
        content: <WordQuiz words={words} />,
      },
      {
        id: 'slowka',
        label: 'Słówka',
        hint: 'cała lista',
        badge: words.length,
        content: (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <Heading size="sm">
                Moje <em>słówka</em>
              </Heading>
              <p className="text-sm text-foreground-muted">
                Wszystkie Twoje słówka do sprawdzenia. Najedź na słówko (albo je dotknij), żeby
                zobaczyć tłumaczenie — albo pokaż wszystkie naraz.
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
    );
  }
  if (panel.lessons) {
    tabs.push({
      id: 'lekcje',
      label: 'Lekcje',
      hint: 'notatki z lekcji',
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
  if (panel.exercises) {
    tabs.push({
      id: 'cwiczenia',
      label: 'Ćwiczenia',
      hint: 'teksty z lukami',
      badge: exercises.filter((e) => !e.attempt?.submittedAt).length || undefined,
      content: <StudentExerciseList exercises={exercises} />,
    });
  }

  return (
    <>
      <PanelBar user={user} area="student" />
      {panel.words && <NewWordToasts studentId={user.id} />}

      <Container className="flex flex-col gap-12 pt-10 pb-section md:pt-14">
        {tabs.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-border p-8 text-foreground-muted">
            Wkrótce coś tu dla Ciebie przygotuję.
          </p>
        ) : (
          <div className="flex flex-col gap-6">
            {panel.words && words.length > 0 && (
              <p className="max-w-2xl text-sm/6 text-foreground-muted">
                Zacznij od <span className="text-foreground">Nauki</span> — poznasz słówka na
                fiszkach. Potem sprawdź się w <span className="text-foreground">Sprawdzianie</span>.
                W <span className="text-foreground">Słówkach</span> masz całą listę.
              </p>
            )}
            <Tabs
              label="Strefa ucznia"
              tabs={tabs}
              aside={
                !panel.words || words.length === 0 ? undefined : PANEL_PROGRESS_CARD ? (
                  <BadgeCard words={words} log={practice} />
                ) : (
                  <PracticeGoal log={practice} />
                )
              }
            />
          </div>
        )}
      </Container>
    </>
  );
}
