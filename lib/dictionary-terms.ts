/**
 * Lookup key for English terms, shared by the import script and the app:
 * lowercase, single spaces, no leading "to ", no placeholder objects —
 * so "To loop someone in" and "loop in" meet at the same key.
 */
export function normaliseTerm(term: string): string {
  return term
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/\b(someone|somebody|something|sb|sth|one's|oneself)\b/g, ' ')
    .replace(/^to\s+/, '')
    .replace(/[^a-z0-9' -]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits a Wiktionary gloss into individual Polish options:
 * "pieścić się, całować, obejmować" → ["pieścić się", "całować", "obejmować"].
 * Commas inside parentheses are kept; "o wodzie: bieżąca" → "bieżąca"; trailing "itp." dropped.
 */
export function splitGloss(gloss: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of gloss) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === ';') && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts
    .map((p) =>
      p
        .replace(/^[^:()]{1,25}:\s*/, '')
        .replace(/\s+itp\.?$/, '')
        .trim(),
    )
    .filter((p) => p.length > 0 && p.length <= 60);
}

/** Lookup key for Polish terms: lowercase, single spaces, no edge punctuation. Diacritics stay. */
export function normalisePolish(term: string): string {
  return term
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[\s.,;:!?"'„”()-]+|[\s.,;:!?"'„”()-]+$/g, '');
}

/**
 * Lookup key for Polish words that also matches typing without Polish letters:
 * normalisePolish(), then ą → a, ł → l, ż/ź → z, … ("Robić" and "robic" → "robic").
 */
export function foldPolish(term: string): string {
  return normalisePolish(term)
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Short English options from one English-Wiktionary sense, for chips:
 * "to make (to cause the existence of)" → ["make"]; "deal, agreement, arrangement" → three;
 * "to post, to mail" → ["post", "mail"]. Explanations in brackets and notes of 4+ words are dropped.
 */
export function senseOptions(sense: string): string[] {
  let depth = 0;
  let plain = '';
  for (const ch of sense) {
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) plain += ch;
  }
  return [
    ...new Set(
      plain
        .split(/[,;]/)
        .map((part) => part.replace(/\s+/g, ' ').trim().replace(/^to /, '').replace(/[.:]$/, ''))
        // Longer parts are notes, not translations ("used as a generic verb").
        .filter((part) => part.length > 0 && part.length <= 40 && part.split(' ').length <= 3),
    ),
  ];
}

/**
 * English words for a Polish word, found backwards in the EN→PL dictionary: an English term
 * counts when one of its Polish options *is* the word ("invoice" → "faktura, rachunek"), or —
 * ranked after those — a two-word option ending in it ("deadline" → "nieprzekraczalny termin").
 * Left out: the word first in a phrase ("castle" → "zrobić roszadę") and longer descriptions
 * ("zrobiony z cyny") — they explain, not translate.
 */
export function reverseMatches(
  polish: string,
  senses: { term: string; gloss: string }[],
): string[] {
  const word = normalisePolish(polish);
  if (!word) return [];
  const exact: string[] = [];
  const partial: string[] = [];
  for (const sense of senses) {
    const options = splitGloss(sense.gloss).map(normalisePolish);
    if (options.includes(word)) exact.push(sense.term);
    else if (options.some((o) => o.split(' ').length === 2 && o.endsWith(` ${word}`))) {
      partial.push(sense.term);
    }
  }
  return [...exact, ...partial];
}

const LOOSE_WORDS = new Set(['to', 'a', 'an', 'the', 'be', 'of']);

/**
 * Merges two lists of English words for one Polish word: words in both lists first, then the
 * rest of the first list, then the rest of the second. Case-insensitive, no repeats, no loose
 * function words (Wiktionary sometimes lists "likely" and "to" separately).
 */
export function mergeTranslations(first: string[], second: string[]): string[] {
  const key = (word: string) => word.toLowerCase();
  const real = (word: string) => !LOOSE_WORDS.has(key(word));
  first = first.filter(real);
  second = second.filter(real);
  const inFirst = new Set(first.map(key));
  const inSecond = new Set(second.map(key));
  const both = first.filter((word) => inSecond.has(key(word)));
  const seen = new Set<string>();
  return [...both, ...first, ...second].filter((word) => {
    const id = key(word);
    if (seen.has(id) || (!inFirst.has(id) && !inSecond.has(id))) return false;
    seen.add(id);
    return true;
  });
}

/** Credit line required by the CC BY-SA licence of the dictionary data. */
export const DICTIONARY_CREDIT = 'Słownik: Wikisłownik (CC BY-SA 4.0)';
export const DICTIONARY_CREDIT_URL = 'https://pl.wiktionary.org/';

/** Credit for Polish → English suggestions: English Wiktionary + Wikisłownik read backwards. */
export const DICTIONARY_CREDIT_PL = 'Słowniki: Wiktionary i Wikisłownik (CC BY-SA 4.0)';
export const DICTIONARY_CREDIT_PL_URL = 'https://en.wiktionary.org/';
