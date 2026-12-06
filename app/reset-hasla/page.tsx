import Link from 'next/link';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { StudentAreaComingSoon } from '@/components/auth/StudentAreaComingSoon';
import { MainLayout } from '@/layouts/MainLayout';
import { buildMetadata } from '@/lib/metadata';
import { STUDENT_AREA_ENABLED } from '@/lib/student-area';

export const metadata = buildMetadata({
  title: 'Nie pamiętasz hasła? – strefa ucznia | Angleo',
  description: 'Ustaw nowe hasło do strefy ucznia Angleo — wyślemy link na Twój adres e-mail.',
  path: '/reset-hasla',
  noindex: true,
});

export default function ResetPasswordPage() {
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
        heading="Nie pamiętasz *hasła?*"
        lead="Podaj e-mail konta — wyślemy link do ustawienia nowego hasła."
        footer={
          <>
            Pamiętasz hasło?{' '}
            <Link
              href="/logowanie"
              className="font-medium text-foreground underline underline-offset-4"
            >
              Zaloguj się
            </Link>
          </>
        }
      >
        <Suspense>
          <ResetPasswordForm />
        </Suspense>
      </AuthShell>
    </MainLayout>
  );
}
