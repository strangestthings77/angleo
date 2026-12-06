/**
 * Imports the dictionaries into Supabase:
 *
 *   pnpm dict:import         both
 *   pnpm dict:import en      EN→PL only (public.dictionary)
 *   pnpm dict:import pl      PL→EN only (public.dictionary_pl)
 *
 * EN→PL: Polish Wiktionary's English words with their Polish senses (grammar-only ones dropped).
 * PL→EN: English Wiktionary's Polish words with their English senses — no proper names, no
 * "inflection of …" lines, one row per word and part of speech, at most 8 senses (kept small:
 * the database is on the free plan).
 *
 * Both stream wiktextract dumps from kaikki.org (gzip, nothing big is written to disk) and insert
 * in batches through the Supabase CLI (`supabase db query --linked`, so it uses your CLI login —
 * run `pnpm exec supabase login` + `pnpm db:link` once). Re-running replaces the data.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';
import { foldPolish, normaliseTerm } from '../lib/dictionary-terms.ts';

const EN_PL_SOURCE = 'https://kaikki.org/dictionary/downloads/pl/pl-extract.jsonl.gz';
const PL_EN_SOURCE = 'https://kaikki.org/dictionary/Polish/kaikki.org-dictionary-Polish.jsonl.gz';
const BATCH = 2000;
const MAX_SENSES = 8;

/** Senses that describe grammar instead of meaning ("imiesłów czasownika to meet"). */
const GRAMMAR_ONLY =
  /^(imiesłów|forma |liczba mnoga|l\. mn\.|czas przeszły|3\.? os|trzecia osoba|stopień (wyższy|najwyższy)|zob\.|zobacz|skrót od|pisownia)/i;

/** Parts of speech left out of PL→EN: place and first names, word parts, symbols. */
const SKIP_POS = new Set([
  'name',
  'suffix',
  'prefix',
  'infix',
  'interfix',
  'affix',
  'circumfix',
  'character',
  'symbol',
  'punct',
]);

type Sense = { glosses?: string[]; tags?: string[]; form_of?: unknown; alt_of?: unknown };
type Entry = { lang_code?: string; word?: string; pos?: string; senses?: Sense[] };

type EnRow = { term: string; term_norm: string; pos: string | null; gloss: string };
type PlRow = { term: string; term_norm: string; pos: string | null; senses: string[] };

const sql = (s: string | null) => (s === null ? 'null' : `'${s.replaceAll("'", "''")}'`);
const sqlArray = (items: string[]) => `array[${items.map(sql).join(',')}]::text[]`;

async function* entries(url: string): AsyncGenerator<Entry> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed: ${res.status} ${url}`);
  const lines = createInterface({
    input: Readable.fromWeb(res.body as never).pipe(createGunzip()),
    crlfDelay: Infinity,
  });
  for await (const line of lines) {
    try {
      yield JSON.parse(line) as Entry;
    } catch {
      // A broken line — skip it.
    }
  }
}

async function readEnPl(): Promise<EnRow[]> {
  const rows: EnRow[] = [];
  for await (const entry of entries(EN_PL_SOURCE)) {
    if (entry.lang_code !== 'en' || !entry.word) continue;
    for (const sense of entry.senses ?? []) {
      const gloss = (sense.glosses ?? []).join(' ').replace(/\s+/g, ' ').trim();
      if (!gloss || GRAMMAR_ONLY.test(gloss) || gloss.length > 300) continue;
      rows.push({
        term: entry.word,
        term_norm: normaliseTerm(entry.word),
        pos: entry.pos ?? null,
        gloss,
      });
    }
  }
  return rows;
}

async function readPlEn(): Promise<PlRow[]> {
  const rows: PlRow[] = [];
  for await (const entry of entries(PL_EN_SOURCE)) {
    if (!entry.word || (entry.pos && SKIP_POS.has(entry.pos))) continue;
    const senses: string[] = [];
    for (const sense of entry.senses ?? []) {
      const tags = sense.tags ?? [];
      if (sense.form_of || sense.alt_of || tags.includes('form-of') || tags.includes('alt-of')) {
        continue;
      }
      // Sub-senses repeat their parent's gloss first — the last one is the specific meaning.
      const gloss = (sense.glosses ?? []).at(-1)?.replace(/\s+/g, ' ').trim();
      if (gloss && gloss.length <= 160 && !senses.includes(gloss)) senses.push(gloss);
    }
    if (senses.length === 0) continue;
    rows.push({
      term: entry.word,
      term_norm: foldPolish(entry.word),
      pos: entry.pos ?? null,
      senses: senses.slice(0, MAX_SENSES),
    });
  }
  return rows;
}

function run(query: string, dir: string) {
  const file = join(dir, 'batch.sql');
  writeFileSync(file, query);
  const res = spawnSync('pnpm', ['exec', 'supabase', 'db', 'query', '--linked', '-f', file], {
    encoding: 'utf8',
  });
  if (res.status !== 0) throw new Error(res.stderr || res.stdout);
}

function replaceTable<T>(
  dir: string,
  table: string,
  columns: string,
  rows: T[],
  values: (row: T) => string,
) {
  run(`truncate public.${table} restart identity;`, dir);
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows
      .slice(i, i + BATCH)
      .map(values)
      .join(',\n');
    run(`insert into public.${table} (${columns}) values\n${batch};`, dir);
    process.stdout.write(`\r${table}: ${Math.min(i + BATCH, rows.length)} / ${rows.length}`);
  }
  run(`analyze public.${table};`, dir);
  console.log();
}

async function main() {
  const only = process.argv[2];
  if (only && only !== 'en' && only !== 'pl') throw new Error('Use: dict:import [en|pl]');

  const dir = mkdtempSync(join(tmpdir(), 'angleo-dict-'));
  try {
    if (only !== 'pl') {
      const rows = await readEnPl();
      console.log(`EN→PL: ${rows.length} senses. Importing…`);
      replaceTable(
        dir,
        'dictionary',
        'term, term_norm, pos, gloss',
        rows,
        (r) => `(${[r.term, r.term_norm, r.pos, r.gloss].map(sql).join(',')})`,
      );
    }
    if (only !== 'en') {
      const rows = await readPlEn();
      console.log(`PL→EN: ${rows.length} words. Importing…`);
      replaceTable(
        dir,
        'dictionary_pl',
        'term, term_norm, pos, senses',
        rows,
        (r) => `(${sql(r.term)},${sql(r.term_norm)},${sql(r.pos)},${sqlArray(r.senses)})`,
      );
    }
    console.log('Done.');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

await main();
