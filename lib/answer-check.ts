/**
 * Forgiving answer check for the word test — Polish (`lang: 'pl'`, the default) or English
 * answers (`lang: 'en'`, Sprawdzian asks PL → EN).
 *
 * The admin's translation is the source of truth, written with two conventions:
 *   "całować się / obściskiwać się"  → either alternative is accepted ("/" or ";")
 *   "całować (się)"                  → text in parentheses is optional
 *
 * A typed answer is compared after normalising case, spacing, punctuation and Polish
 * diacritics, so "calowac sie" matches "całować się". Small typos still count, as "almost";
 * another form of the same word ("nuda" for "nudny", "zmęczenie" for "zmęczony") counts as
 * "form" — the student knows the word, the feedback shows the exact one.
 */

export type Verdict =
  | { result: 'correct'; expected: string }
  | { result: 'almost'; expected: string }
  /** Same word family, different form: "nuda" for "nudny". */
  | { result: 'form'; expected: string }
  /** Matches another dictionary meaning of the word, not the one from the lesson. */
  | { result: 'other'; expected: string; matched: string }
  | { result: 'wrong'; expected: string };

const DIACRITICS: Record<string, string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l', // ł doesn't decompose under NFD, so it needs mapping
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
};

export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (c) => DIACRITICS[c] ?? c)
    .normalize('NFD')
    .replace(/\p{M}/gu, '') // any other accents
    .replace(/[^\p{L}\p{N}\s]/gu, ' ') // punctuation → space
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * English: "to employ" = "employ", "a discount" = "discount", and placeholder objects are
 * optional — "speak with" = "speak with someone".
 */
const ENGLISH_LEAD = /^(?:to|a|an|the) /;
const PLACEHOLDERS = /\b(?:someone|somebody|something|sb|sth)\b/g;
const normaliseEnglish = (text: string) =>
  normalise(normalise(text).replace(PLACEHOLDERS, ' ')).replace(ENGLISH_LEAD, '');

/** Every acceptable answer: split alternatives, then expand optional "(…)" parts. */
export function acceptedAnswers(translation: string, lang: Lang = 'pl'): string[] {
  const clean = lang === 'en' ? normaliseEnglish : normalise;
  const variants = new Set<string>();
  for (const alternative of translation.split(/[/;]/)) {
    const optional = [...alternative.matchAll(/\(([^)]*)\)/g)];
    // Each "(…)" can be in or out: 2^n combinations (n is tiny in practice; capped at 4).
    const count = Math.min(optional.length, 4);
    for (let mask = 0; mask < 1 << count; mask++) {
      let i = 0;
      const text = alternative.replace(/\(([^)]*)\)/g, (_, inner: string) =>
        i < count && mask & (1 << i++) ? ` ${inner} ` : ' ',
      );
      const variant = clean(text);
      if (variant) variants.add(variant);
    }
  }
  return [...variants];
}

/** Damerau–Levenshtein (optimal string alignment): insert, delete, substitute, swap. */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** Typos allowed for an answer of this length — none for short words ("kot" ≠ "kod"). */
function tolerance(length: number): number {
  if (length <= 4) return 0;
  if (length <= 9) return 1;
  return 2;
}

const matches = (answer: string, candidate: string) =>
  editDistance(answer, candidate) <= tolerance(candidate.length);

/**
 * Polish endings (without diacritics) cut off to compare word families — adjective, noun, verb
 * and participle forms. A rough stemmer on purpose: it only has to say "same word, other form".
 */
const ENDINGS = [
  'owego',
  'owemu',
  'owych',
  'owymi',
  'anie',
  'enie',
  'ania',
  'enia',
  'aniu',
  'eniu',
  'nosc',
  'osci',
  'owac',
  'ywac',
  'iwac',
  'awac',
  'owym',
  'owej',
  'nego',
  'nemu',
  'nych',
  'nymi',
  'ego',
  'emu',
  'ych',
  'ymi',
  'ami',
  'ach',
  'osc',
  'owa',
  'owe',
  'owy',
  'owi',
  'ony',
  'ona',
  'one',
  'any',
  'ana',
  'ane',
  'nym',
  'nej',
  'ny',
  'na',
  'ne',
  'ni',
  'ym',
  'ej',
  'om',
  'ow',
  'em',
  'ie',
  'ia',
  'ac',
  'ic',
  'yc',
  'ec',
  'a',
  'o',
  'e',
  'y',
  'i',
  'u',
].sort((a, b) => b.length - a.length);

/** Shortest stem kept — "kot" stays "kot", so short words never collapse into each other. */
const MIN_STEM = 3;

export function stem(word: string): string {
  for (const ending of ENDINGS) {
    if (word.endsWith(ending) && word.length - ending.length >= MIN_STEM) {
      return word.slice(0, -ending.length);
    }
  }
  return word;
}

/** Normalised words → stems; "się" is left out ("upewnić" for "upewnić się" is the same word). */
const stems = (normalised: string) =>
  normalised
    .split(' ')
    .filter((w) => w && w !== 'sie')
    .map(stem);

/** Stems this long may also be off by a typo — shorter ones ("sprzęt" / "sprzedawać") may not. */
const TYPO_STEM = 7;

/**
 * Same words in another form: word by word, equal stems. `typos` also lets a long stem be off by
 * one letter ("konkurencja" for "konkurent").
 */
export function sameFamily(answer: string, candidate: string, typos = false): boolean {
  const a = stems(answer);
  const b = stems(candidate);
  return (
    a.length > 0 &&
    a.length === b.length &&
    a.every(
      (s, i) =>
        s === b[i] ||
        (typos && b[i].length >= TYPO_STEM && editDistance(s, b[i]) <= tolerance(b[i].length)),
    )
  );
}

export type Lang = 'pl' | 'en';

type CheckOptions = {
  /** Language of the answer: Polish gets word-family matching, English skips "to" / articles. */
  lang?: Lang;
  /**
   * The student's other words (same language as the answer). Typing one of them is a different
   * word, never a typo: "employer" for "employee" is wrong, not "almost".
   */
  others?: readonly string[];
};

/**
 * `alternatives` = other meanings of the word from the dictionary (Polish answers only). A hit
 * there is reported as "other" — a real meaning, just not the one taught in the lesson.
 */
export function checkAnswer(
  typed: string,
  translation: string,
  alternatives: readonly string[] = [],
  { lang = 'pl', others = [] }: CheckOptions = {},
): Verdict {
  const expected = translation.trim();
  const answer = lang === 'en' ? normaliseEnglish(typed) : normalise(typed);
  if (!answer) return { result: 'wrong', expected };

  const accepted = acceptedAnswers(translation, lang);
  if (accepted.includes(answer)) return { result: 'correct', expected };
  if (others.some((other) => acceptedAnswers(other, lang).includes(answer))) {
    return { result: 'wrong', expected };
  }
  if (lang === 'en') {
    return accepted.some((a) => matches(answer, a))
      ? { result: 'almost', expected }
      : { result: 'wrong', expected };
  }
  // Another form of the word beats "almost": "nudne" for "nudny" isn't a typo.
  if (accepted.some((a) => sameFamily(answer, a))) return { result: 'form', expected };
  if (accepted.some((a) => matches(answer, a))) return { result: 'almost', expected };
  if (accepted.some((a) => sameFamily(answer, a, true))) return { result: 'form', expected };

  for (const alternative of alternatives) {
    if (
      acceptedAnswers(alternative).some((a) => matches(answer, a) || sameFamily(answer, a, true))
    ) {
      return { result: 'other', expected, matched: alternative };
    }
  }
  return { result: 'wrong', expected };
}

/**
 * PL → EN: does an English word the student typed mean the Polish prompt? `senses` = Polish
 * options from the dictionary for the typed word ("firm" → "firma", "przedsiębiorstwo", …).
 */
export function meansPrompt(prompt: string, senses: readonly string[]): string | null {
  return senses.find((sense) => checkAnswer(sense, prompt).result !== 'wrong') ?? null;
}
