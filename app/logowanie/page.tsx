import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { LoginForm } from '@/components/auth/LoginForm';
import { StudentAreaComingSoon } from '@/components/auth/StudentAreaComingSoon';
import { MainLayout } from '@/layouts/MainLayout';
import { getViewer } from '@/lib/auth';
import { buildMetadata } from '@/lib/metadata';
import { site } from '@/content/site';
import { SIGN_UP_ENABLED, STUDENT_AREA_ENABLED } from '@/lib/student-area';

export const metadata = buildMetadata({
  title: 'Logowanie – strefa ucznia | Angleo',
  description: 'Zaloguj się do strefy ucznia Angleo, aby zobaczyć swoje słówka i ćwiczenia.',
  path: '/logowanie',
  noindex: true,
});

const footerLink = 'font-medium text-foreground underline underline-offset-4';

/**
 * Already signed in (e.g. "Zaloguj" clicked from the header) → straight to `next` or the
 * user's area, no form. Uses the same session check as /panel and /admin, so the two can't
 * bounce the browser between them; a failed profile read just shows the form.
 */
async function RedirectIfSignedIn({
  searchParams,
}: {
  searchParams: PageProps<'/logowanie'>['searchParams'];
}) {
  const user = await getViewer();
  if (!user) return null;
  const { next } = await searchParams;
  const safe = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//');
  redirect(safe ? next : user.role === 'admin' ? '/admin' : '/panel');
}

export default function LoginPage({ searchParams }: PageProps<'/logowanie'>) {
  if (!STUDENT_AREA_ENABLED) {
    return (
      <MainLayout>
        <StudentAreaComingSoon />
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <AuthShell
        eyebrow="Strefa ucznia"
        heading="Witaj *ponownie.*"
        lead="Zaloguj się, aby zobaczyć swoje słówka i ćwiczenia."
        footer={
          SIGN_UP_ENABLED ? (
            <>
              Nie masz konta?{' '}
              <Link href="/rejestracja" className={footerLink}>
                Załóż je
              </Link>
            </>
          ) : (
            <>
              Nie masz konta? Dostaniesz ode mnie link, żeby je założyć —{' '}
              <a href={`mailto:${site.contact.email}`} className={footerLink}>
                napisz do mnie
              </a>
              .
            </>
          )
        }
      >
        {/* One boundary: the form shows only once we know the visitor isn't signed in. */}
        <Suspense>
          <RedirectIfSignedIn searchParams={searchParams} />
          <LoginForm />
        </Suspense>
      </AuthShell>
    </MainLayout>
  );
}
