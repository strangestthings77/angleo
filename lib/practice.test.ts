import { describe, expect, it } from 'vitest';
import { addDays, todayKey, weekStart, weekStreak, weekWords } from './practice';

const log = (entries: Record<string, number>) => new Map(Object.entries(entries));

describe('todayKey / addDays / weekStart', () => {
  it('uses the Warsaw calendar day', () => {
    expect(todayKey(new Date('2026-12-05T23:30:00Z'))).toBe('2026-12-06');
  });

  it('crosses months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-06')).toBe('2026-11-30'); // Sunday → previous Monday
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(weekStart('2026-12-02')).toBe('2026-11-30');
  });
});

describe('weekWords / weekStreak', () => {
  // Weeks: 16–22 Nov, 23–29 Nov, 30 Nov–6 Dec (today = Wed 2 Dec).
  const today = '2026-12-02';

  it('adds up the words of one week, any days', () => {
    expect(
      weekWords(log({ '2026-11-30': 20, '2026-12-06': 5, '2026-12-07': 99 }), '2026-11-30'),
    ).toBe(25);
  });

  it('counts weeks in a row with any practice — 3 words is enough', () => {
    const l = log({ '2026-11-17': 3, '2026-11-26': 1, '2026-12-01': 2 });
    expect(weekStreak(l, today)).toBe(3);
  });

  it('keeps the streak alive while this week has no practice yet', () => {
    expect(weekStreak(log({ '2026-11-17': 3, '2026-11-26': 3 }), today)).toBe(2);
  });

  it('breaks on a week without practice', () => {
    expect(weekStreak(log({ '2026-11-17': 60, '2026-12-01': 5 }), today)).toBe(1);
    expect(weekStreak(log({ '2026-11-17': 60 }), today)).toBe(0);
  });

  it('can still require a minimum', () => {
    expect(weekStreak(log({ '2026-11-26': 49, '2026-12-01': 50 }), today, 50)).toBe(1);
  });
});
