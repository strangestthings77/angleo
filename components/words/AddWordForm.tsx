'use client';

import { useActionState, useState, useTransition } from 'react';
import { Field, FormMessage, SubmitButton, inputClass } from '@/components/auth/fields';
import {
  addWord,
  suggestEnglish,
  suggestTranslations,
  type Suggestion,
  type WordLanguage,
} from '@/lib/admin-actions';
import {
  DICTIONARY_CREDIT,
  DICTIONARY_CREDIT_PL,
  DICTIONARY_CREDIT_PL_URL,
  DICTIONARY_CREDIT_URL,
} from '@/lib/dictionary-terms';
import { LanguagePicker } from './LanguagePicker';

/**
 * Admin form: add a word for one student. Clears itself after each save, except the
 * category (words usually come in batches from one lesson topic) and the language Nicole types
 * in — English first with Polish suggestions, or Polish first with English ones. Saved the same
 * way either way: `term` = English, `translation` = Polish.
 */
export function AddWordForm({
  studentId,
  categories,
}: {
  studentId: string;
  /** The student's existing categories, offered as suggestions. */
  categories: string[];
}) {
  const [state, action] = useActionState(addWord, undefined);
  // Controlled, so React's post-action form reset leaves it alone.
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState<WordLanguage>('en');

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="studentId" value={studentId} />
      <LanguagePicker value={from} onChange={setFrom} />
      <Field label="Kategoria" hint="opcjonalnie — np. temat lekcji">
        <input
          name="category"
          maxLength={60}
          autoComplete="off"
          list="word-categories"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={inputClass}
        />
        <datalist id="word-categories">
          {categories.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </Field>
      {/* Re-keying on success (or a language switch) resets the fields for the next word. */}
      <WordFields key={`${state?.ok ?? 'new'}-${from}`} from={from} />
      <FormMessage error={state?.error} notice={state?.ok ? 'Dodano słówko.' : undefined} />
      <div className="sm:w-56">
        <SubmitButton pending="Dodawanie…">Dodaj słówko</SubmitButton>
      </div>
    </form>
  );
}

const split = (value: string) =>
  value
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);

/** Field labels and form names: the word Nicole types first, then its translation. */
const FIELDS = {
  en: {
    source: { name: 'term', label: 'Słówko / fraza (EN)', maxLength: 120 },
    target: { name: 'translation', label: 'Tłumaczenie (PL)', maxLength: 200 },
    hint: 'Kilka odpowiedzi oddziel „/”, słowo opcjonalne w nawiasie: całować (się)',
    pick: 'Kliknij znaczenia z lekcji — trafią do tłumaczenia i będą akceptowane w teście.',
    credit: { text: DICTIONARY_CREDIT, url: DICTIONARY_CREDIT_URL },
    suggest: suggestTranslations,
  },
  pl: {
    source: { name: 'translation', label: 'Słówko / fraza (PL)', maxLength: 200 },
    target: { name: 'term', label: 'Po angielsku (EN)', maxLength: 120 },
    hint: 'Kilka odpowiedzi oddziel „/” — uczeń może wpisać każdą z nich: deadline / due date',
    pick: 'Kliknij angielskie słowa z lekcji — trafią do pola „Po angielsku”.',
    credit: { text: DICTIONARY_CREDIT_PL, url: DICTIONARY_CREDIT_PL_URL },
    suggest: suggestEnglish,
  },
} as const;

function WordFields({ from }: { from: WordLanguage }) {
  const fields = FIELDS[from];
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const [looking, startLookup] = useTransition();
  const chosen = new Set(split(target));

  function suggest() {
    if (!source.trim()) return;
    startLookup(async () => setSuggestions(await fields.suggest(source)));
  }

  function toggle(option: string) {
    const parts = split(target);
    const next = chosen.has(option) ? parts.filter((p) => p !== option) : [...parts, option];
    setTarget(next.join(' / '));
  }

  return (
    <>
      <div className="flex flex-col gap-5">
        <Field label={fields.source.label}>
          <span className="flex gap-2">
            <input
              name={fields.source.name}
              required
              maxLength={fields.source.maxLength}
              autoComplete="off"
              value={source}
              onChange={(e) => {
                setSource(e.target.value);
                setSuggestions(null);
              }}
              onKeyDown={(e) => {
                // Enter here looks the word up instead of submitting a half-filled form.
                if (e.key === 'Enter') {
                  e.preventDefault();
                  suggest();
                }
              }}
              className={`${inputClass} min-w-0 flex-1`}
            />
            <button
              type="button"
              onClick={suggest}
              disabled={!source.trim() || looking}
              className="inline-flex h-12 shrink-0 items-center rounded-xl border border-border px-4 text-sm font-medium text-foreground transition-[border-color,opacity,scale] duration-150 ease-out hover:border-foreground/50 active:scale-97 disabled:opacity-40"
            >
              {looking ? 'Szukam…' : 'Podpowiedz'}
            </button>
          </span>
        </Field>
        <div className="flex flex-col gap-2">
          <Field label={fields.target.label}>
            <input
              name={fields.target.name}
              required
              maxLength={fields.target.maxLength}
              autoComplete="off"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className={inputClass}
            />
          </Field>
          <p className="text-xs text-foreground-muted">{fields.hint}</p>
        </div>
      </div>

      {suggestions && (
        <div className="flex animate-fade flex-col gap-4 rounded-2xl bg-surface-muted p-5">
          {suggestions.length === 0 ? (
            <p className="text-sm text-foreground-muted">
              Brak w słowniku — wpisz tłumaczenie ręcznie.
            </p>
          ) : (
            <>
              <p className="text-sm text-foreground">{fields.pick}</p>
              <ul className="flex flex-col gap-3">
                {suggestions.map((sense, i) => (
                  <li key={i} className="flex flex-col gap-2">
                    {sense.pos && (
                      <span className="text-xs tracking-eyebrow text-foreground-muted uppercase">
                        {sense.pos}
                      </span>
                    )}
                    <span className="flex flex-wrap gap-2">
                      {sense.options.map((option) => {
                        const on = chosen.has(option);
                        return (
                          <button
                            key={option}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggle(option)}
                            className={`inline-flex min-h-9 items-center rounded-full border px-3 text-sm transition-[background-color,border-color,color] duration-150 ${
                              on
                                ? 'border-foreground bg-foreground text-background'
                                : 'border-border bg-background text-foreground hover:border-foreground/40'
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <a
            href={fields.credit.url}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-foreground-muted hover:text-foreground"
          >
            {fields.credit.text}
          </a>
        </div>
      )}

      <Field label="Przykład użycia" hint="opcjonalnie">
        <input name="example" maxLength={300} autoComplete="off" className={inputClass} />
      </Field>
    </>
  );
}
