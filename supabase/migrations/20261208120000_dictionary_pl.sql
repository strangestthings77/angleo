-- Polish → English dictionary from English Wiktionary (via kaikki.org / wiktextract): Polish words
-- with their English senses. Licence: CC BY-SA 4.0 — credit English Wiktionary wherever it shows.
-- Filled by `pnpm dict:import` (scripts/import-dictionary.mts), not by this migration. Kept small
-- for the free plan: one row per word and part of speech, at most 8 senses, no proper names.

create table public.dictionary_pl (
  id bigint generated always as identity primary key,
  term text not null,
  -- foldPolish(term): lowercase, no Polish letters — "robic" finds "robić".
  term_norm text not null,
  pos text,
  -- English senses as written, e.g. "to make (to cause the existence of)".
  senses text[] not null
);

comment on table public.dictionary_pl is
  'PL→EN from en.wiktionary (CC BY-SA 4.0). One row per word and part of speech.';

create index dictionary_pl_term_norm_idx on public.dictionary_pl (term_norm);

alter table public.dictionary_pl enable row level security;

create policy "dictionary_pl: signed-in users read"
  on public.dictionary_pl for select to authenticated
  using (true);
