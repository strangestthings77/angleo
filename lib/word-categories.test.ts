import { describe, expect, it } from 'vitest';
import type { WordStatus } from './auth';
import {
  ALL,
  EASY,
  KNOWN,
  NEW,
  NONE,
  REPEAT,
  categoryNames,
  categoryOptions,
  formatAdded,
  inCategory,
} from './word-categories';

const word = (
  id: number,
  category: string | null,
  status: WordStatus | null = null,
  addedAt = '2026-11-20T10:00:00Z',
) => ({ id, category, status, addedAt });

const words = [
  word(9, 'Spotkania', 'known'),
  word(8, null),
  word(5, 'Firma', 'repeat'),
  word(4, 'Spotkania'),
  word(2, 'Firma'),
];

describe('categoryNames', () => {
  it('orders categories by their oldest word', () => {
    expect(categoryNames(words)).toEqual(['Firma', 'Spotkania']);
  });
});

describe('categoryOptions', () => {
  it('lists all, statuses, categories oldest first, then uncategorised', () => {
    expect(categoryOptions(words)).toEqual([
      { key: ALL, label: 'Wszystkie', count: 5, kind: 'status' },
      { key: REPEAT, label: 'Do powtórki', count: 1, kind: 'status' },
      { key: KNOWN, label: 'Umiem', count: 1, kind: 'status' },
      { key: 'cat:Firma', label: 'Firma', count: 2, kind: 'topic' },
      { key: 'cat:Spotkania', label: 'Spotkania', count: 2, kind: 'topic' },
      { key: NONE, label: 'Pozostałe', count: 1, kind: 'topic' },
    ]);
  });

  it('hideKnown leaves known words out of every count but "Umiem"', () => {
    const counts = Object.fromEntries(
      categoryOptions(words, { hideKnown: true }).map((o) => [o.key, o.count]),
    );
    expect(counts).toEqual({
      [ALL]: 4,
      [REPEAT]: 1,
      [KNOWN]: 1,
      'cat:Firma': 2,
      'cat:Spotkania': 1,
      [NONE]: 1,
    });
  });

  it('is empty when there is nothing to filter by', () => {
    expect(categoryOptions([word(1, null)])).toEqual([]);
    expect(categoryOptions([])).toEqual([]);
  });

  it('keeps "Za łatwe" words out of every option but their own', () => {
    const withEasy = [...words, word(1, 'Firma', 'easy')];
    const counts = Object.fromEntries(categoryOptions(withEasy).map((o) => [o.key, o.count]));
    expect(counts[ALL]).toBe(5);
    expect(counts['cat:Firma']).toBe(2);
    expect(counts[EASY]).toBe(1);
    expect(inCategory(withEasy, ALL).map((w) => w.id)).not.toContain(1);
    expect(inCategory(withEasy, 'cat:Firma').map((w) => w.id)).toEqual([5, 2]);
    expect(inCategory(withEasy, EASY).map((w) => w.id)).toEqual([1]);
  });

  it('shows statuses even without categories, but no "Pozostałe"', () => {
    const keys = categoryOptions([word(1, null, 'repeat'), word(2, null)]).map((o) => o.key);
    expect(keys).toEqual([ALL, REPEAT]);
  });
});

describe('"Nowe" (latest batch)', () => {
  // 23:30 UTC on 5 Dec is already 6 Dec in Warsaw — same lesson day as the 10:00 word.
  const batch = [
    word(1, 'Firma', null, '2026-11-20T10:00:00Z'),
    word(2, 'Firma', null, '2026-12-05T23:30:00Z'),
    word(3, null, 'known', '2026-12-06T10:00:00Z'),
    word(4, null, 'easy', '2026-12-07T09:00:00Z'),
  ];

  it('is the latest Warsaw day among words that are not "Za łatwe"', () => {
    const option = categoryOptions(batch).find((o) => o.key === NEW);
    expect(option).toEqual({ key: NEW, label: 'Nowe · 6 grudnia', count: 2, kind: 'status' });
    expect(inCategory(batch, NEW).map((w) => w.id)).toEqual([2, 3]);
  });

  it('respects hideKnown', () => {
    expect(inCategory(batch, NEW, { hideKnown: true }).map((w) => w.id)).toEqual([2]);
  });

  it('is hidden when every word is from the same day', () => {
    const sameDay = [word(1, 'Firma'), word(2, 'Firma')];
    expect(categoryOptions(sameDay).map((o) => o.key)).not.toContain(NEW);
  });

  it('formats the day in Polish', () => {
    expect(formatAdded('2026-12-05T23:30:00Z')).toBe('6 grudnia');
  });
});

describe('inCategory', () => {
  const ids = (list: { id: number }[]) => list.map((w) => w.id);

  it('filters by key', () => {
    expect(ids(inCategory(words, ALL))).toEqual([9, 8, 5, 4, 2]);
    expect(ids(inCategory(words, 'cat:Firma'))).toEqual([5, 2]);
    expect(ids(inCategory(words, NONE))).toEqual([8]);
    expect(ids(inCategory(words, REPEAT))).toEqual([5]);
    expect(ids(inCategory(words, KNOWN))).toEqual([9]);
    expect(inCategory(words, 'cat:Brak')).toEqual([]);
  });

  it('hideKnown drops known words except under "Umiem"', () => {
    expect(ids(inCategory(words, ALL, { hideKnown: true }))).toEqual([8, 5, 4, 2]);
    expect(ids(inCategory(words, 'cat:Spotkania', { hideKnown: true }))).toEqual([4]);
    expect(ids(inCategory(words, KNOWN, { hideKnown: true }))).toEqual([9]);
  });
});
