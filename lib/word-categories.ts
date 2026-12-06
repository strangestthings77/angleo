/**
 * Word filters — the chips above Nauka, Sprawdzian and Słówka: lesson categories plus the
 * student's own "Do powtórki" / "Umiem" / "Za łatwe" ratings. "Za łatwe" words are out of every
 * list except their own chip (so a mis-click can be undone). Pure helpers (no server imports),
 * shared by client components and tests.
 */
import type { WordStatus } from '@/lib/auth';

type Filterable = {
  id: number;
  category: string | null;
  status: WordStatus | null;
  addedAt: string;
};

/** Filter keys. Categories are `cat:<name>`, so no category name can clash with these. */
export const ALL = 'all';
export const NONE = 'none';
export const REPEAT = 'status:repeat';
export const KNOWN = 'status:known';
export const EASY = 'status:easy';
/** Words from Nicole's latest batch — everything added on the most recent day. */
export const NEW = 'new';
const categoryKey = (name: string) => `cat:${name}`;

/** Lessons are in Polish time, so "the day it was added" is a Warsaw calendar day. */
const TZ = 'Europe/Warsaw';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }); // → 2026-12-06
const dayLabel = new Intl.DateTimeFormat('pl-PL', { timeZone: TZ, day: 'numeric', month: 'long' });

/** "6 grudnia" — for "dodane …" and the "Nowe" chip. */
export function formatAdded(iso: string): string {
  return dayLabel.format(new Date(iso));
}

/** The latest day words were added on, or null when there are none. */
function newestDay(words: Pick<Filterable, 'addedAt'>[]): string | null {
  let newest: string | null = null;
  for (const { addedAt } of words) {
    const day = dayKey.format(new Date(addedAt));
    if (newest === null || day > newest) newest = day;
  }
  return newest;
}

const addedOn = (day: string | null) => (w: Pick<Filterable, 'addedAt'>) =>
  day !== null && dayKey.format(new Date(w.addedAt)) === day;

/**
 * Nicole's latest batch: the words added on the most recent day — null when there are no words
 * or every word is from that day (then the batch is simply "all of them").
 */
export function latestBatch<T extends Pick<Filterable, 'addedAt'>>(
  words: T[],
): { label: string; words: T[] } | null {
  const latest = newestDay(words);
  const batch = words.filter(addedOn(latest));
  if (batch.length === 0 || batch.length === words.length) return null;
  return { label: formatAdded(batch[0].addedAt), words: batch };
}

/** `status` = how well the student knows the words (Nowe, Umiem…); `topic` = Nicole's categories. */
export type CategoryOption = {
  key: string;
  label: string;
  count: number;
  kind: 'status' | 'topic';
};
type Options = {
  /** Nauka: "Umiem" words are done — every option except "Umiem" leaves them out. */
  hideKnown?: boolean;
};

/** Category names, oldest first (the order lessons added them). */
export function categoryNames(words: Pick<Filterable, 'id' | 'category'>[]): string[] {
  const first = new Map<string, number>(); // category → lowest word id
  for (const { id, category } of words) {
    if (category !== null) first.set(category, Math.min(first.get(category) ?? id, id));
  }
  return [...first.keys()].sort((a, b) => first.get(a)! - first.get(b)!);
}

/**
 * "Wszystkie", "Nowe" (latest batch), "Do powtórki", "Umiem" and "Za łatwe" (when any), the
 * categories, then "Pozostałe" for
 * uncategorised words. Empty when there is nothing to filter by — then the chips are hidden.
 */
export function categoryOptions(words: Filterable[], { hideKnown = false }: Options = {}) {
  const visible = words.filter((w) => w.status !== 'easy');
  const pool = hideKnown ? visible.filter((w) => w.status !== 'known') : visible;
  const known = visible.filter((w) => w.status === 'known').length;
  const easy = words.length - visible.length;
  const repeat = pool.filter((w) => w.status === 'repeat').length;
  const names = categoryNames(pool);
  const uncategorised = pool.filter((w) => w.category === null).length;
  // "Nowe" = the latest day's words; pointless when every word is from that day.
  const latest = newestDay(visible);
  const fresh = pool.filter(addedOn(latest));
  const showNew = fresh.length > 0 && visible.some((w) => !addedOn(latest)(w));
  if (names.length === 0 && repeat === 0 && known === 0 && easy === 0 && !showNew) return [];

  const options: CategoryOption[] = [
    { key: ALL, label: 'Wszystkie', count: pool.length, kind: 'status' },
  ];
  if (showNew) {
    const label = `Nowe · ${formatAdded(fresh[0].addedAt)}`;
    options.push({ key: NEW, label, count: fresh.length, kind: 'status' });
  }
  if (repeat > 0)
    options.push({ key: REPEAT, label: 'Do powtórki', count: repeat, kind: 'status' });
  if (known > 0) options.push({ key: KNOWN, label: 'Umiem', count: known, kind: 'status' });
  if (easy > 0) options.push({ key: EASY, label: 'Za łatwe', count: easy, kind: 'status' });
  for (const name of names) {
    const count = pool.filter((w) => w.category === name).length;
    options.push({ key: categoryKey(name), label: name, count, kind: 'topic' });
  }
  if (names.length > 0 && uncategorised > 0) {
    options.push({ key: NONE, label: 'Pozostałe', count: uncategorised, kind: 'topic' });
  }
  return options;
}

export function inCategory<T extends Filterable>(
  words: T[],
  key: string,
  { hideKnown = false }: Options = {},
): T[] {
  if (key === KNOWN) return words.filter((w) => w.status === 'known');
  if (key === EASY) return words.filter((w) => w.status === 'easy');
  const visible = words.filter((w) => w.status !== 'easy');
  const pool = hideKnown ? visible.filter((w) => w.status !== 'known') : visible;
  if (key === ALL) return pool;
  if (key === REPEAT) return pool.filter((w) => w.status === 'repeat');
  if (key === NEW) return pool.filter(addedOn(newestDay(visible)));
  if (key === NONE) return pool.filter((w) => w.category === null);
  return pool.filter((w) => w.category !== null && categoryKey(w.category) === key);
}
