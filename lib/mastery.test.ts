import { describe, expect, it } from 'vitest';
import type { WordStatus } from './auth';
import { badgeTrack, masteryFor, pathFill, percentLabel } from './mastery';
import { latestBatch } from './word-categories';

const word = (status: WordStatus | null, addedAt = '2026-11-20T10:00:00Z') => ({ status, addedAt });

describe('masteryFor', () => {
  it('counts "Umiem" and "Za łatwe" as mastered, "Do powtórki" as learning, the rest as new', () => {
    const words = [word('known'), word('easy'), word('repeat'), word(null), word(null)];
    expect(masteryFor(words)).toEqual({ total: 5, mastered: 2, learning: 1, fresh: 2 });
  });

  it('is all zeros without words', () => {
    expect(masteryFor([])).toEqual({ total: 0, mastered: 0, learning: 0, fresh: 0 });
  });
});

describe('latestBatch', () => {
  it("is the latest Warsaw day's words, easy ones included", () => {
    const words = [
      word('known', '2026-11-20T10:00:00Z'),
      word('easy', '2026-12-05T23:30:00Z'), // 6 Dec in Warsaw
      word(null, '2026-12-06T10:00:00Z'),
    ];
    const batch = latestBatch(words);
    expect(batch?.label).toBe('6 grudnia');
    expect(batch?.words).toHaveLength(2);
  });

  it('is null when every word is from the same day', () => {
    expect(latestBatch([word(null), word('known')])).toBeNull();
    expect(latestBatch([])).toBeNull();
  });
});

describe('badgeTrack', () => {
  it('starts with a stone every 5 words', () => {
    expect(badgeTrack(0)).toEqual({ from: 0, marks: [5, 10, 15, 20, 25], badges: 0, last: 0 });
    expect(badgeTrack(12)).toEqual({ from: 0, marks: [5, 10, 15, 20, 25], badges: 2, last: 10 });
    expect(badgeTrack(25)).toEqual({ from: 0, marks: [5, 10, 15, 20, 25], badges: 5, last: 25 });
  });

  it('spaces each next set 5 words further apart', () => {
    expect(badgeTrack(26)).toEqual({
      from: 25,
      marks: [35, 45, 55, 65, 75],
      badges: 5,
      last: 25,
    });
    expect(badgeTrack(75).badges).toBe(10);
    expect(badgeTrack(76).marks).toEqual([90, 105, 120, 135, 150]);
    expect(badgeTrack(151).marks).toEqual([170, 190, 210, 230, 250]);
    expect(badgeTrack(170)).toMatchObject({ badges: 16, last: 170 });
  });
});

describe('pathFill', () => {
  it('fills the path between two points', () => {
    expect(pathFill(3, 0, 25)).toBe(0.12);
    expect(pathFill(25, 25, 50)).toBe(0);
    expect(pathFill(40, 25, 50)).toBe(0.6);
    expect(pathFill(80, 25, 50)).toBe(1);
  });
});

describe('percentLabel', () => {
  it('rounds, but never shows a start as 0%', () => {
    expect(percentLabel(0, 512)).toBe('0%');
    expect(percentLabel(1, 512)).toBe('<1%');
    expect(percentLabel(30, 512)).toBe('6%');
    expect(percentLabel(512, 512)).toBe('100%');
    expect(percentLabel(0, 0)).toBe('0%');
  });
});
