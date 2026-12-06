import { describe, expect, it } from 'vitest';
import { pickRound, ROUND_SIZE } from './word-round';

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);

describe('pickRound', () => {
  it('takes at most a round', () => {
    expect(pickRound(range(0, 500), [])).toHaveLength(ROUND_SIZE);
    expect(pickRound(range(0, 12), range(12, 20))).toHaveLength(20);
  });

  it('takes every word of the first group before the second', () => {
    const first = range(0, 30);
    const round = pickRound(first, range(100, 400));
    expect(round).toHaveLength(ROUND_SIZE);
    expect(first.every((n) => round.includes(n))).toBe(true);
  });

  it('only the first group when it fills the round', () => {
    const round = pickRound(range(0, 80), range(100, 200));
    expect(round.every((n) => n < 80)).toBe(true);
  });

  it('never repeats a word', () => {
    const round = pickRound(range(0, 40), range(40, 90));
    expect(new Set(round).size).toBe(round.length);
  });
});
