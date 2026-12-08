import 'server-only';
import {
  foldPolish,
  mergeTranslations,
  normalisePolish,
  normaliseTerm,
  reverseMatches,
  senseOptions,
  splitGloss,
} from '@/lib/dictionary-terms';
import { createClient } from '@/lib/supabase/server';

/** Server-side reads of public.dictionary (EN→PL senses, Polish Wiktionary). */

export type Sense = { pos: string | null; gloss: string; options: string[] };

const POS_PL: Record<string, string> = {
  noun: 'rzeczownik',
  verb: 'czasownik',
  adj: 'przymiotnik',
  adv: 'przysłówek',
  phrase: 'wyrażenie',
  prep: 'przyimek',
};

export const posLabel = (pos: string | null) => (pos ? (POS_PL[pos] ?? pos) : null);

/** Every sense for an English term, e.g. "to make out" → 6 meanings. */
export async function lookupTerm(term: string): Promise<Sense[]> {
  const key = normaliseTerm(term);
  if (!key) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from('dictionary')
    .select('pos, gloss')
    .eq('term_norm', key)
    .order('id')
    .limit(20);
  return (data ?? []).map((s) => ({ pos: s.pos, gloss: s.gloss, options: splitGloss(s.gloss) }));
}

/** Terms per firstMeanings query — keeps the `in (…)` URL short and the rows under 1000. */
const TERMS_PER_QUERY = 100;

/**
 * The first dictionary meaning of each term — for pasted word lists (up to 500), a few queries
 * of 100 terms side by side. Keyed by the term as given; terms the dictionary doesn't have are
 * left out.
 */
export async function firstMeanings(terms: string[]): Promise<Map<string, string[]>> {
  const keys = new Map(terms.map((term) => [term, normaliseTerm(term)] as const));
  const wanted = [...new Set([...keys.values()].filter(Boolean))];
  if (wanted.length === 0) return new Map();
  const supabase = await createClient();
  const batches = await Promise.all(
    Array.from({ length: Math.ceil(wanted.length / TERMS_PER_QUERY) }, (_, i) =>
      supabase
        .from('dictionary')
        .select('term_norm, gloss')
        .in('term_norm', wanted.slice(i * TERMS_PER_QUERY, (i + 1) * TERMS_PER_QUERY))
        .order('id')
        .limit(1000),
    ),
  );
  const first = new Map<string, string[]>();
  for (const sense of batches.flatMap(({ data }) => data ?? [])) {
    const options = splitGloss(sense.gloss);
    if (options.length > 0 && !first.has(sense.term_norm)) first.set(sense.term_norm, options);
  }
  const result = new Map<string, string[]>();
  for (const [term, key] of keys) {
    const options = first.get(key);
    if (options) result.set(term, options);
  }
  return result;
}

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (ch) => `\\${ch}`);

/**
 * English words for a Polish word, from two sources: English Wiktionary's page for the word
 * (public.dictionary_pl, matched without Polish letters, so "robic" finds "robić") and the
 * EN→PL dictionary read backwards (reverseMatches — catches "termin" → deadline). Words both
 * sources agree on come first (mergeTranslations). At most 20.
 */
type PolishEntry = { term: string; senses: string[] };

/** Typed with Polish letters → that spelling only ("źle", not "żle"); otherwise every match. */
function chooseEntries(entries: PolishEntry[], typed: string): PolishEntry[] {
  const exact = entries.filter((entry) => normalisePolish(entry.term) === typed);
  return exact.length > 0 ? exact : entries;
}

export async function lookupPolish(term: string): Promise<string[]> {
  const typed = normalisePolish(term);
  const key = foldPolish(term);
  if (!key) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from('dictionary_pl')
    .select('term, senses')
    .eq('term_norm', key)
    .order('id')
    .limit(10);
  const chosen = chooseEntries((data ?? []) as PolishEntry[], typed);
  const polish = chosen[0] ? normalisePolish(chosen[0].term) : typed;

  const { data: backwards } = await supabase
    .from('dictionary')
    .select('term, gloss')
    .ilike('gloss', `%${escapeLike(polish)}%`)
    .order('id')
    .limit(400);

  const fromPage = chosen.flatMap((entry) => entry.senses.flatMap(senseOptions));
  return mergeTranslations(fromPage, reverseMatches(polish, backwards ?? [])).slice(0, 20);
}

/**
 * English options for many Polish words from their Wiktionary pages only (public.dictionary_pl,
 * indexed — queries of 100 words side by side). No backwards search: that one scans the whole
 * EN→PL table (~0.4 s a word), fine for one word, minutes for a 500-word paste. Words without
 * a page are left out.
 */
export async function polishPages(terms: string[]): Promise<Map<string, string[]>> {
  const keys = new Map(terms.map((term) => [term, foldPolish(term)] as const));
  const wanted = [...new Set([...keys.values()].filter(Boolean))];
  if (wanted.length === 0) return new Map();
  const supabase = await createClient();
  const batches = await Promise.all(
    Array.from({ length: Math.ceil(wanted.length / TERMS_PER_QUERY) }, (_, i) =>
      supabase
        .from('dictionary_pl')
        .select('term, term_norm, senses')
        .in('term_norm', wanted.slice(i * TERMS_PER_QUERY, (i + 1) * TERMS_PER_QUERY))
        .order('id')
        .limit(1000),
    ),
  );
  const byKey = new Map<string, PolishEntry[]>();
  for (const entry of batches.flatMap(({ data }) => data ?? [])) {
    byKey.set(entry.term_norm, [...(byKey.get(entry.term_norm) ?? []), entry as PolishEntry]);
  }
  const result = new Map<string, string[]>();
  for (const [term, key] of keys) {
    const chosen = chooseEntries(byKey.get(key) ?? [], normalisePolish(term));
    const options = [...new Set(chosen.flatMap((entry) => entry.senses.flatMap(senseOptions)))];
    if (options.length > 0) result.set(term, options);
  }
  return result;
}
