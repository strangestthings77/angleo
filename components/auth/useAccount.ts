'use client';

import type { Session } from '@supabase/supabase-js';
import { useEffect, useSyncExternalStore } from 'react';
import { createClient } from '@/lib/supabase/client';

/** Who is signed in, as the header shows it. Display only — pages re-check on the server. */
export type Account = { id: string; name: string; admin: boolean };

const STORAGE_KEY = 'angleo-account';

/**
 * The header's account state, read in the browser: the session is in a cookie the browser already
 * has, so the header knows at once — no server round trip, and public pages stay static (a server
 * read there can't refresh the session cookie). Name and admin role come from the profile once per
 * page load and are remembered in localStorage, so the next page shows them immediately.
 * `undefined` = not known yet (server render, first paint); `null` = signed out.
 */
let account: Account | null | undefined = readStored();
let profileLoadedFor: string | null = null;
const listeners = new Set<() => void>();

function readStored(): Account | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Account | null;
    return stored?.id ? stored : undefined;
  } catch {
    return undefined;
  }
}

function set(next: Account | null) {
  const same =
    next === account ||
    (next &&
      account &&
      next.id === account.id &&
      next.name === account.name &&
      next.admin === account.admin);
  if (same) return;
  account = next;
  try {
    if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode etc. — the header still works, just without the head start.
  }
  listeners.forEach((listener) => listener());
}

const firstName = (value: string) => value.trim().split(/[\s@]+/)[0] ?? '';

async function sync(session?: Session | null) {
  const supabase = createClient();
  const user =
    session === undefined ? (await supabase.auth.getSession()).data.session?.user : session?.user;
  if (!user) return set(null);

  const known = account?.id === user.id ? account : null;
  const meta =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : '';
  set(known ?? { id: user.id, name: firstName(meta || user.email || ''), admin: false });

  if (profileLoadedFor === user.id) return;
  profileLoadedFor = user.id;
  const { data } = await supabase
    .from('profiles')
    .select('full_name, role')
    .eq('id', user.id)
    .maybeSingle();
  if (data && account?.id === user.id) {
    set({
      id: user.id,
      name: firstName(data.full_name || meta || user.email || ''),
      admin: data.role === 'admin',
    });
  }
}

let started = false;
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!started) {
    started = true;
    createClient().auth.onAuthStateChange((event, session) => {
      // Never call Supabase inside this callback (it can deadlock) — defer.
      if (event === 'SIGNED_OUT') setTimeout(() => set(null));
      else setTimeout(() => void sync(session));
    });
  }
  return () => listeners.delete(listener);
}

/** Sign-out runs on the server and then navigates without a reload — forget the account now. */
export function forgetAccount() {
  profileLoadedFor = null;
  set(null);
}

export function useAccount(): Account | null | undefined {
  useEffect(() => {
    void sync();
  }, []);
  return useSyncExternalStore(
    subscribe,
    () => account,
    () => undefined,
  );
}
