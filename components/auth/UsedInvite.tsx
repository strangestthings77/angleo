'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { FormMessage } from '@/components/auth/fields';
import { useAccount } from '@/components/auth/useAccount';

/**
 * A link that's already been used. Right after the student sets their e-mail and password, the
 * sign-in cookie makes Next re-render this page — the invite now reads "used" and the form (with
 * its redirect) is gone. So a signed-in browser is sent on from here; anyone else is told to sign in.
 */
export function UsedInvite({ message, linkClass }: { message: string; linkClass: string }) {
  const account = useAccount();
  const target = account ? (account.admin ? '/admin' : '/panel') : null;

  useEffect(() => {
    if (target) window.location.assign(target);
  }, [target]);

  if (target) {
    return <p className="text-center text-sm text-foreground-muted">Konto gotowe — otwieram…</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      <FormMessage error={message} />
      <Link href="/logowanie" className={`${linkClass} text-center text-sm`}>
        Przejdź do logowania
      </Link>
    </div>
  );
}
