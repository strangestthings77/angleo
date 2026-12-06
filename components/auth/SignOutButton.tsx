'use client';

import { signOut } from '@/lib/auth-actions';
import { forgetAccount } from './useAccount';

/** "Wyloguj" — signs out on the server and clears the header's account at once. */
export function SignOutButton({ className }: { className: string }) {
  return (
    <form action={signOut} onSubmit={forgetAccount}>
      <button type="submit" className={className}>
        Wyloguj
      </button>
    </form>
  );
}
