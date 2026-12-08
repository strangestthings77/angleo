'use client';

import { useId, useState, useTransition } from 'react';
import { FormMessage, inputClass } from '@/components/auth/fields';
import { CloseIcon, PlusIcon } from '@/components/ui/Icon';
import { addWords, fillTranslations, type WordLanguage } from '@/lib/admin-actions';
import { plural } from '@/lib/blog';
import {
  DICTIONARY_CREDIT,
  DICTIONARY_CREDIT_PL,
  DICTIONARY_CREDIT_PL_URL,
  DICTIONARY_CREDIT_URL,
} from '@/lib/dictionary-terms';
import { MAX_PASTE, parseWordList, type PastedWord } from '@/lib/word-paste';
import { LanguagePicker } from './LanguagePicker';

const wordCount = (n: number) => plural(n, ['słówko', 'słówka', 'słówek']);

/** Copy per language Nicole pastes in. Saved the same way either way: English + Polish. */
const LANGUAGE = {
  en: {
    source: 'Angielski',
    target: 'Polski',
    placeholder: 'deadline - termin; invoice - faktura; follow up, budget',
    example: '„deadline - termin”',
    credit: { text: DICTIONARY_CREDIT, url: DICTIONARY_CREDIT_URL },
  },
  pl: {
    source: 'Polski',
    target: 'Angielski',
    placeholder: 'termin - deadline; faktura - invoice; spotkanie, umowa',
    example: '„termin - deadline”',
    credit: { text: DICTIONARY_CREDIT_PL, url: DICTIONARY_CREDIT_PL_URL },
  },
} as const;

type Row = {
  key: number;
  /** The word as pasted (in the chosen language). */
  source: string;
  /** Its translation — pasted after the dash or filled from the dictionary. */
  target: string;
  fromDictionary: boolean;
  /** Looked up, but the dictionary has no entry (e.g. "done" — it only has "do"). */
  notInDictionary: boolean;
};

const button =
  'inline-flex h-11 items-center justify-center rounded-full px-5 text-sm font-medium transition-[background-color,border-color,opacity,scale] duration-150 active:scale-97 disabled:opacity-50';

/**
 * Above the admin's word list: paste several words at once — "deadline - termin; invoice,
 * meeting", or in Polish first — check them, add them all. Missing translations come from the
 * dictionary (marked, to check). New words land at the top of the list in pasted order. Category
 * suggestions come from AddWordForm's `word-categories` datalist on the same page.
 */
export function PasteWords({ studentId, existing }: { studentId: string; existing: string[] }) {
  const id = useId();
  const [text, setText] = useState('');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState<WordLanguage>('en');
  const copy = LANGUAGE[from];
  const [rows, setRows] = useState<Row[] | null>(null);
  /** Words past MAX_PASTE — back in the box once the first batch is added. */
  const [rest, setRest] = useState<PastedWord[]>([]);
  const [message, setMessage] = useState<{ error?: string; notice?: string }>({});
  const [pending, startTransition] = useTransition();
  const known = new Set(existing.map((term) => term.toLowerCase()));

  function review() {
    const all = parseWordList(text);
    if (all.length === 0) {
      setMessage({ error: 'Wklej słówka oddzielone przecinkiem, średnikiem lub nową linią.' });
      return;
    }
    const words = all.slice(0, MAX_PASTE);
    const left = all.slice(MAX_PASTE);
    setRest(left);
    setMessage(
      left.length > 0
        ? {
            notice: `Wklejono ${wordCount(all.length)} — naraz dodam ${MAX_PASTE}. Pozostałe ${left.length} wrócą do pola, gdy dodasz te.`,
          }
        : {},
    );
    startTransition(async () => {
      const missing = words.filter((w) => !w.translation).map((w) => w.term);
      const filled = missing.length > 0 ? await fillTranslations(missing, from) : {};
      setRows(
        words.map((word, key) => ({
          key,
          source: word.term,
          target: word.translation || filled[word.term] || '',
          fromDictionary: !word.translation && Boolean(filled[word.term]),
          notInDictionary: !word.translation && !filled[word.term],
        })),
      );
    });
  }

  function edit(key: number, change: Partial<Row>) {
    setRows(
      (current) => current?.map((row) => (row.key === key ? { ...row, ...change } : row)) ?? null,
    );
  }

  function save() {
    if (!rows) return;
    const words = rows.map((row) => {
      const [term, translation] =
        from === 'en' ? [row.source, row.target] : [row.target, row.source];
      return { term: term.trim(), translation: translation.trim() };
    });
    if (words.some((w) => !w.term || !w.translation)) {
      setMessage({ error: 'Uzupełnij tłumaczenia zaznaczonych słówek albo je usuń.' });
      return;
    }
    startTransition(async () => {
      const result = await addWords(studentId, words, category);
      if (result.error) {
        setMessage({ error: result.error });
        return;
      }
      setRows(null);
      setText(
        rest.map((w) => (w.translation ? `${w.term} - ${w.translation}` : w.term)).join('\n'),
      );
      setMessage({
        notice:
          `Dodano ${wordCount(result.added ?? 0)} — są na górze listy.` +
          (rest.length > 0 ? ` W polu zostało ${wordCount(rest.length)} — kliknij „Dalej”.` : ''),
      });
      setRest([]);
    });
  }

  return (
    <details className="group details-animate rounded-3xl border border-border bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-3xl px-6 py-4 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
        Wklej kilka słówek naraz
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-foreground transition-transform duration-200 ease-out-soft group-open:rotate-45 motion-reduce:transition-none"
        >
          <PlusIcon />
        </span>
      </summary>

      <div className="flex flex-col gap-5 border-t border-border px-6 pt-5 pb-6">
        {rows === null ? (
          <>
            <LanguagePicker value={from} onChange={setFrom} />
            <label htmlFor={`${id}-text`} className="flex flex-col gap-2">
              <span className="text-sm font-medium text-foreground">Słówka</span>
              <textarea
                id={`${id}-text`}
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={copy.placeholder}
                className={`${inputClass} h-auto resize-y py-3 leading-relaxed`}
              />
              <span className="text-xs text-foreground-muted">
                Oddziel słówka przecinkiem, średnikiem lub nową linią (do {MAX_PASTE}). Tłumaczenie
                po myślniku: {copy.example}. Bez tłumaczenia — podpowie słownik.
              </span>
            </label>
            <label htmlFor={`${id}-category`} className="flex flex-col gap-2 sm:max-w-sm">
              <span className="flex items-baseline justify-between text-sm font-medium text-foreground">
                Kategoria
                <span className="text-xs font-normal text-foreground-muted">opcjonalnie</span>
              </span>
              <input
                id={`${id}-category`}
                maxLength={60}
                autoComplete="off"
                list="word-categories"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              />
            </label>
            <FormMessage error={message.error} notice={message.notice} />
            <div>
              <button
                type="button"
                onClick={review}
                disabled={pending || !text.trim()}
                className={`${button} bg-foreground text-background hover:bg-foreground/85`}
              >
                {pending ? 'Szukam w słowniku…' : 'Dalej — sprawdź'}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-foreground-muted">
              Sprawdź i popraw. Tłumaczenia „ze słownika” to pierwsze znaczenie — upewnij się, że
              pasuje do lekcji.
              {category.trim() && (
                <>
                  {' '}
                  Kategoria: <span className="text-foreground">{category.trim()}</span>.
                </>
              )}
            </p>
            <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border">
              {rows.map((row) => (
                <li
                  key={row.key}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto]"
                >
                  <input
                    value={row.source}
                    aria-label={copy.source}
                    maxLength={from === 'en' ? 120 : 200}
                    autoComplete="off"
                    onChange={(e) => edit(row.key, { source: e.target.value })}
                    className="h-10 min-w-0 rounded-lg border border-transparent bg-transparent px-2 text-sm font-medium text-foreground outline-none hover:border-border focus:border-foreground/40 focus:bg-background"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setRows((current) => current?.filter((r) => r.key !== row.key) ?? null)
                    }
                    aria-label={`Usuń „${row.source}” z listy`}
                    title="Usuń z listy"
                    className="grid size-8 place-items-center rounded-full text-foreground-muted transition-colors duration-150 hover:bg-surface-muted hover:text-foreground sm:order-last"
                  >
                    <CloseIcon size={14} />
                  </button>
                  <span className="col-span-2 flex flex-col gap-1 sm:col-span-1">
                    <input
                      value={row.target}
                      aria-label={`${copy.target}: ${row.source}`}
                      aria-invalid={!row.target.trim()}
                      placeholder="tłumaczenie"
                      maxLength={from === 'en' ? 200 : 120}
                      autoComplete="off"
                      onChange={(e) =>
                        edit(row.key, { target: e.target.value, fromDictionary: false })
                      }
                      className="h-10 min-w-0 rounded-lg border border-border bg-background px-2 text-sm text-accent outline-none placeholder:text-foreground-muted/50 focus:border-foreground/40 aria-invalid:border-danger/60"
                    />
                    <RowNotes
                      notes={rowNotes(row, from === 'en' ? row.source : row.target, known)}
                    />
                  </span>
                </li>
              ))}
            </ul>
            {rows.some((row) => row.fromDictionary) && (
              <a
                href={copy.credit.url}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-foreground-muted hover:text-foreground"
              >
                {copy.credit.text}
              </a>
            )}
            <FormMessage error={message.error} notice={message.notice} />
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={save}
                disabled={pending || rows.length === 0}
                className={`${button} bg-foreground text-background hover:bg-foreground/85`}
              >
                {pending ? 'Dodawanie…' : `Dodaj ${wordCount(rows.length)}`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRows(null);
                  setMessage({});
                }}
                disabled={pending}
                className={`${button} border border-border text-foreground hover:border-foreground/50`}
              >
                Wróć
              </button>
            </div>
          </>
        )}
      </div>
    </details>
  );
}

type Note = { text: string; alert: boolean };

/** What to tell Nicole under a pasted word's translation. `english` = the row's English word. */
function rowNotes(row: Row, english: string, known: Set<string>): Note[] {
  const notes: Note[] = [];
  if (row.fromDictionary) notes.push({ text: 'ze słownika', alert: false });
  if (!row.target.trim()) {
    notes.push({
      text: row.notInDictionary ? 'brak w słowniku — wpisz tłumaczenie' : 'wpisz tłumaczenie',
      alert: true,
    });
  }
  if (known.has(english.trim().toLowerCase())) {
    notes.push({ text: 'już jest na liście', alert: true });
  }
  return notes;
}

function RowNotes({ notes }: { notes: Note[] }) {
  if (notes.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 px-2 text-xs text-foreground-muted">
      {notes.map((note) => (
        <span key={note.text} className={note.alert ? 'text-danger' : undefined}>
          {note.text}
        </span>
      ))}
    </span>
  );
}
