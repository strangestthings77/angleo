'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BookIcon, CloseIcon } from '@/components/ui/Icon';
import { createClient } from '@/lib/supabase/client';

type WordRow = { id: number; term: string; translation: string };
type Toast = WordRow & { leaving: boolean };

/** How long a toast stays up. */
const SHOW_MS = 10_000;
/** Matches the exit transition (duration-150) before the toast is removed. */
const EXIT_MS = 150;
const MAX_TOASTS = 3;
/** Inserts arriving within this window are handled together. */
const BATCH_MS = 1_000;
/** More words than this in one batch = a bulk import: no toasts, just one refresh. */
const MAX_TOASTED_BATCH = 2;

/**
 * Live "new word" toasts on /panel: when Nicole adds a word for this student (e.g. during a lesson),
 * Supabase Realtime delivers the insert and the panel refreshes so the Słówka tab shows it too.
 * Inserts are batched: one refresh per batch, and a bulk import (many words at once) shows no
 * toasts — 128 words once meant 128 refreshes.
 */
export function NewWordToasts({ studentId }: { studentId: string }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const pending = useRef<WordRow[]>([]);
  const flushTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const dismiss = useCallback((id: number) => {
    setToasts((all) => all.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), EXIT_MS);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;

    function flush() {
      const batch = pending.current;
      pending.current = [];
      if (batch.length <= MAX_TOASTED_BATCH) {
        setToasts((all) =>
          [...all, ...batch.map((w) => ({ ...w, leaving: false }))].slice(-MAX_TOASTS),
        );
        for (const { id } of batch) setTimeout(() => dismiss(id), SHOW_MS);
      }
      router.refresh();
    }

    async function connect() {
      // Join with the student's token — joined anonymously, RLS filters out every event.
      await supabase.auth.getSession();
      await supabase.realtime.setAuth();
      if (cancelled) return;
      channel = supabase
        .channel(`words-${studentId}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'words',
            filter: `student_id=eq.${studentId}`,
          },
          (payload) => {
            const { id, term, translation } = payload.new as WordRow;
            pending.current.push({ id, term, translation });
            // Wait for the batch to settle, then handle it in one go.
            clearTimeout(flushTimer.current);
            flushTimer.current = setTimeout(flush, BATCH_MS);
          },
        )
        .subscribe();
    }

    void connect();
    return () => {
      cancelled = true;
      clearTimeout(flushTimer.current);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [supabase, studentId, router, dismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-22 z-30 flex flex-col items-end gap-3 sm:right-6 sm:left-auto sm:w-80"
    >
      {toasts.map((toast) => (
        // Exit transition on the wrapper: animate-pop's fill holds opacity/translate on the card.
        <div
          key={toast.id}
          className={`pointer-events-auto w-full transition-[opacity,translate] duration-150 ease-out motion-reduce:transition-none ${toast.leaving ? '-translate-y-1 opacity-0' : ''}`}
        >
          <div className="flex animate-pop items-start gap-3 rounded-2xl border border-border bg-surface py-3 pr-2 pl-3 shadow-card">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-accent">
              <BookIcon size={14} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-0.5">
              <p className="text-xs text-foreground-muted">Nowe słówko</p>
              <p className="text-sm/5 font-medium break-words text-foreground">{toast.term}</p>
              <p className="text-sm/5 text-accent">{toast.translation}</p>
            </div>
            <button
              type="button"
              aria-label="Zamknij powiadomienie"
              onClick={() => dismiss(toast.id)}
              className="-my-1 flex size-10 shrink-0 items-center justify-center rounded-full text-foreground-muted transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
            >
              <CloseIcon />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
