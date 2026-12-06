'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAccount } from '@/components/auth/useAccount';
import { UserIcon } from '@/components/ui/Icon';
import { createClient } from '@/lib/supabase/client';

/**
 * Header marker for Nicole: new sign-ups waiting for approval, linking to them on /admin.
 * Renders nothing for anyone else or when nobody is waiting. Counted in the browser (RLS: only an
 * admin can read other profiles), so public pages stay static.
 */
export function PendingSignupsBadge() {
  const account = useAccount();
  const admin = account?.admin === true;
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!admin) return;
    let live = true;
    createClient()
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'student')
      .is('approved_at', null)
      .then(({ count: waiting }) => {
        if (live) setCount(waiting ?? 0);
      });
    return () => {
      live = false;
    };
  }, [admin]);

  if (!admin || count === 0) return null;

  return (
    <Link
      href="/admin#do-zatwierdzenia"
      aria-label={`Do zatwierdzenia: ${count}`}
      className="inline-flex h-9 animate-pop items-center gap-1.5 rounded-full bg-accent px-3 text-xs font-medium text-background transition-[background-color,scale] duration-200 ease-out hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent active:scale-97"
    >
      <UserIcon size={14} />
      <span className="hidden sm:inline">Do zatwierdzenia:</span>
      <span className="tabular-nums">{count}</span>
    </Link>
  );
}
