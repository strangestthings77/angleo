'use client';

import { useCallback, useEffect, useState } from 'react';
import type { WordStatus } from '@/lib/auth';
import { createClient } from '@/lib/supabase/client';

/** Fired on `window` after a logged word; `detail.words` = today's total from the DB. */
export const PRACTICE_EVENT = 'angleo:practice';
export type PracticeEventDetail = { words: number };

/**
 * Logs one practised word (a Nauka rating, a Sprawdzian answer) to today's row in
 * `practice_days`, then tells the BadgeCard so the weekly streak moves live.
 */
export function usePractice() {
  const [supabase] = useState(() => createClient());
  return useCallback(() => {
    void supabase.rpc('log_practice', { p_words: 1 }).then(({ data, error }) => {
      if (error || typeof data !== 'number') {
        if (error) console.error('[practice] log_practice', error);
        return;
      }
      const detail: PracticeEventDetail = { words: data };
      window.dispatchEvent(new CustomEvent(PRACTICE_EVENT, { detail }));
    });
  }, [supabase]);
}

/** Fired on `window` when a word's rating changes (Nauka rating, correct Sprawdzian answer). */
export const WORD_STATUS_EVENT = 'angleo:word-status';
export type WordStatusEventDetail = { id: number; status: WordStatus };

export function announceStatus(id: number, status: WordStatus) {
  const detail: WordStatusEventDetail = { id, status };
  window.dispatchEvent(new CustomEvent(WORD_STATUS_EVENT, { detail }));
}

/**
 * Ratings changed on this page so far (word id → status), from any tab — so Nauka, Sprawdzian
 * and the BadgeCard agree before the page data refreshes.
 */
export function useRated(): Record<number, WordStatus> {
  const [rated, setRated] = useState<Record<number, WordStatus>>({});
  useEffect(() => {
    const onStatus = (e: Event) => {
      const { id, status } = (e as CustomEvent<WordStatusEventDetail>).detail;
      setRated((r) => ({ ...r, [id]: status }));
    };
    window.addEventListener(WORD_STATUS_EVENT, onStatus);
    return () => window.removeEventListener(WORD_STATUS_EVENT, onStatus);
  }, []);
  return rated;
}
