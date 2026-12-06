/** Words per Nauka / Sprawdzian round — 500 at once was too many to sit through. */
export const ROUND_SIZE = 30;

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * The next round: up to `size` words, taken from `first` before `then` (each picked at random),
 * returned shuffled. Nauka: "do powtórki" before new words. Sprawdzian: words not yet asked on
 * this visit before ones already asked.
 */
export function pickRound<T>(first: readonly T[], then: readonly T[], size = ROUND_SIZE): T[] {
  return shuffle([...shuffle(first), ...shuffle(then)].slice(0, size));
}
