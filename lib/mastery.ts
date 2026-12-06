/**
 * Progress = how many of their words the student knows. A word is mastered when they rated it
 * "Umiem" or "Za łatwe" in Nauka, in progress when it's "Do powtórki", new when not rated yet.
 * Pure (no server imports): used by the panel, the admin pages and tests.
 */
import type { WordStatus } from '@/lib/auth';

export type Mastery = {
  total: number;
  /** "Umiem" + "Za łatwe". */
  mastered: number;
  /** "Do powtórki". */
  learning: number;
  /** Not rated yet. */
  fresh: number;
};

export function masteryFor(words: { status: WordStatus | null }[]): Mastery {
  let mastered = 0;
  let learning = 0;
  for (const { status } of words) {
    if (status === 'known' || status === 'easy') mastered++;
    else if (status === 'repeat') learning++;
  }
  return { total: words.length, mastered, learning, fresh: words.length - mastered - learning };
}

/** Stones per set on the panel's progress bar; every stone is a badge. */
export const BADGE_STONES = 5;
/** The first set's step; each next set's step is this much bigger (5 → 10 → 15 …). */
const STEP = 5;

/** Words known at the start of set k: 0, 25, 75, 150, 250… */
const setStart = (k: number) => (STEP * BADGE_STONES * k * (k + 1)) / 2;

/**
 * The stones to show for `mastered` words known, getting further apart set by set:
 * 5 · 10 · 15 · 20 · 25, then 35 · 45 · 55 · 65 · 75, then 90 · 105 · 120 · 135 · 150, and so on.
 * `from` = where the shown set starts (the bar's left end), `badges` = stones reached so far,
 * `last` = the highest stone reached (0 = none). A full set stays on screen until the next word.
 */
export function badgeTrack(mastered: number): {
  from: number;
  marks: number[];
  badges: number;
  last: number;
} {
  let k = 0;
  while (setStart(k + 1) < mastered) k++;
  const from = setStart(k);
  const step = STEP * (k + 1);
  const marks = Array.from({ length: BADGE_STONES }, (_, i) => from + (i + 1) * step);
  const reached = marks.filter((mark) => mark <= mastered);
  return {
    from,
    marks,
    badges: k * BADGE_STONES + reached.length,
    last: reached.at(-1) ?? from,
  };
}

/** How full (0–1) the path from `from` to `to` is at `value`. */
export function pathFill(value: number, from: number, to: number): number {
  return Math.min(1, Math.max(0, (value - from) / (to - from)));
}

/** A share as a label: "2%", "<1%" for a start that would round to nothing, "100%". */
export function percentLabel(part: number, total: number): string {
  if (total === 0 || part === 0) return '0%';
  const value = Math.round((part / total) * 100);
  return value === 0 ? '<1%' : `${value}%`;
}
