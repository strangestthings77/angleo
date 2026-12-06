import 'server-only';
import { normaliseTerm, splitGloss } from '@/lib/dictionary-terms';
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
