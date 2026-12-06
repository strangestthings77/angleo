import Link from 'next/link';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { NewPasswordForm } from '@/components/auth/NewPasswordForm';
import { StudentAreaComingSoon } from '@/components/auth/StudentAreaComingSoon';
import { FormMessage } from '@/components/auth/fields';
import { MainLayout } from '@/layouts/MainLayout';
import { getViewer } from '@/lib/auth';
import { buildMetadata } from '@/lib/metadata';
import { STUDENT_AREA_ENABLED } from '@/lib/student-area';

export const metadata = buildMetadata({
  title: 'Nowe hasło – strefa ucznia | Angleo',
  description: 'Ustaw nowe hasło do strefy ucznia Angleo.',
  path: '/nowe-haslo',
  noindex: true,
});

const footerLink = 'font-medium text-foreground underline underline-offset-4';

/** The reset link signs the user in (auth/callback); without a session the link has expired. */
async function NewPasswordGate() {
  const user = await getViewer();
  if (!user) {
    return (
      <div className="flex flex-col gap-5">
        <FormMessage error="Link wygasł albo był już użyty." />
        <Link href="/reset-hasla" className={`${footerLink} text-center text-sm`}>
          Poproś o nowy link
        </Link>
      </div>
    );
  }
  return <NewPasswordForm />;
}

export default function NewPasswordPage() {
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
        heading="Ustaw nowe *hasło.*"
        lead="Wpisz je dwa razy — potem przeniesiemy Cię do strefy ucznia."
        footer={
          <>
            Wolisz się zalogować?{' '}
            <Link href="/logowanie" className={footerLink}>
              Logowanie
            </Link>
          </>
        }
      >
        <Suspense>
          <NewPasswordGate />
        </Suspense>
      </AuthShell>
    </MainLayout>
  );
}
