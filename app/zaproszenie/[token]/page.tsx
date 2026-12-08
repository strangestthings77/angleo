import Link from 'next/link';
import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/AuthShell';
import { InviteForm } from '@/components/auth/InviteForm';
import { UsedInvite } from '@/components/auth/UsedInvite';
import { FormMessage } from '@/components/auth/fields';
import { MainLayout } from '@/layouts/MainLayout';
import { findInvite } from '@/lib/invites';
import { buildMetadata } from '@/lib/metadata';
import { bindShortWords } from '@/lib/typography';

export const metadata = buildMetadata({
  title: 'Zaproszenie – strefa ucznia | Angleo',
  description: 'Ustaw hasło do swojego konta w strefie ucznia Angleo.',
  path: '/logowanie',
  noindex: true,
});

const footerLink = 'font-medium text-foreground underline underline-offset-4';

const BROKEN: Record<string, string> = {
  used: 'Konto z tego linku jest już założone. Zaloguj się swoim e-mailem i hasłem.',
  expired: 'Ten link wygasł. Napisz do mnie, a wyślę nowy.',
  invalid: 'Ten link nie działa. Sprawdź, czy skopiował się w całości, albo poproś o nowy.',
  unavailable: 'Zakładanie kont jest chwilowo niedostępne. Napisz do mnie.',
};

async function Invite({ params }: { params: PageProps<'/zaproszenie/[token]'>['params'] }) {
  const { token } = await params;
  const invite = await findInvite(token);
  if (!invite.ok && invite.reason === 'used') {
    return <UsedInvite message={BROKEN.used} linkClass={footerLink} />;
  }
  if (!invite.ok) {
    return (
      <div className="flex flex-col gap-5">
        <FormMessage error={BROKEN[invite.reason]} />
        <Link href="/logowanie" className={`${footerLink} text-center text-sm`}>
          Przejdź do logowania
        </Link>
      </div>
    );
  }
  const first = invite.name?.trim().split(/\s+/)[0];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 rounded-2xl bg-surface-muted px-5 py-4 text-sm/6 text-foreground">
        <p className="font-medium">{first ? `Cześć ${first}!` : 'Cześć!'}</p>
        <p>
          {bindShortWords(
            'Przygotowałam dla Ciebie materiały z naszych lekcji. Załóż konto, żeby z nich korzystać.',
          )}
        </p>
        <p className="text-foreground-muted">— Nicole</p>
      </div>
      <InviteForm token={token} />
    </div>
  );
}

export default function InvitePage({ params }: PageProps<'/zaproszenie/[token]'>) {
  return (
    <MainLayout>
      <AuthShell
        eyebrow="Strefa ucznia"
        heading="Załóż *konto.*"
        lead="Wpisz e-mail i hasło — i od razu wchodzisz do strefy ucznia."
        footer={
          <>
            Masz już hasło?{' '}
            <Link href="/logowanie" className={footerLink}>
              Zaloguj się
            </Link>
          </>
        }
      >
        <Suspense>
          <Invite params={params} />
        </Suspense>
      </AuthShell>
    </MainLayout>
  );
}
