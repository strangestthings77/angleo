'use client';

import { useRef, useState } from 'react';
import { checkAnswer, meansPrompt, type Verdict } from '@/lib/answer-check';
import type { Word } from '@/lib/auth';
import {
  DICTIONARY_CREDIT,
  DICTIONARY_CREDIT_URL,
  normaliseTerm,
  splitGloss,
} from '@/lib/dictionary-terms';
import { createClient } from '@/lib/supabase/client';
import { plural } from '@/lib/blog';
import { percentLabel } from '@/lib/mastery';
import { ALL, categoryOptions, inCategory } from '@/lib/word-categories';
import { pickRound, ROUND_SIZE, shuffle } from '@/lib/word-round';
import { announceStatus, usePractice, useRated } from '@/components/progress/usePractice';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  CloseIcon,
  RepeatIcon,
} from '@/components/ui/Icon';
import { backButton, inkButton, repeatButton } from './buttons';
import { CategoryFilter } from './CategoryFilter';
import { setAskedWords, useAskedWords } from './useAskedWords';

type Round = { queue: Word[] };
type Phase =
  | { name: 'start' }
  | ({ name: 'ask'; index: number } & Round)
  | ({
      name: 'feedback';
      index: number;
      typed: string;
      verdict: Verdict;
      /** The "other" meaning came from the dictionary (show its credit). */
      fromDictionary: boolean;
    } & Round)
  | ({ name: 'done' } & Round);

type Score = Record<number, boolean>; // word id → counted as known

/**
 * PL → EN typing test over the student's words (all, or one category), in random rounds of
 * up to 30 — words not asked yet first (remembered in this browser, `useAskedWords`), so rounds go
 * through the whole list and the start shows "Sprawdzone: N z M". The
 * Polish meaning is shown, the student types the English word. Another English word that means
 * the same (one of their own words, or from the dictionary) counts as "other". The score stays in
 * the browser; a right answer (or "Miałem(-am) rację") marks the word "Umiem", like in Nauka,
 * so it is +1 on the panel's progress bar (BadgeCard) — once per word. Each
 * answer counts as practice for the weekly streak.
 */
export function WordQuiz({ words }: { words: Word[] }) {
  const [phase, setPhase] = useState<Phase>({ name: 'start' });
  const [score, setScore] = useState<Score>({});
  const [category, setCategory] = useState(ALL);
  const input = useRef<HTMLInputElement>(null);
  const logPractice = usePractice();
  const [supabase] = useState(() => createClient());
  const [checking, setChecking] = useState(false);
  const rated = useRated();
  const options = categoryOptions(words);
  const selected = options.find((o) => o.key === category);
  const pool = inCategory(words, selected ? category : ALL);
  // Words asked before (kept in this browser) — the next round takes others first.
  const asked = useAskedWords();
  const askedHere = pool.filter((w) => asked.has(w.id)).length;
  const roundSize = Math.min(ROUND_SIZE, pool.length);

  if (words.length === 0) {
    return (
      <p className="rounded-3xl border border-dashed border-border p-8 text-foreground-muted">
        Test pojawi się, gdy dostaniesz pierwsze słówka.
      </p>
    );
  }

  /** Right answer → "Umiem" (unless already Umiem / Za łatwe), saved like a Nauka rating. */
  function markKnown(word: Word) {
    const status = rated[word.id] ?? word.status;
    if (status === 'known' || status === 'easy') return;
    announceStatus(word.id, 'known');
    void supabase
      .rpc('set_word_status', { p_word: word.id, p_status: 'known' })
      .then(({ error }) => {
        if (error) console.error('[sprawdzian] set_word_status', error);
      });
  }

  function start(queue: Word[]) {
    setScore({});
    setPhase({ name: 'ask', queue: shuffle(queue), index: 0 });
  }

  function startRound() {
    const fresh = pool.filter((w) => !asked.has(w.id));
    // Every word here asked already → start this list over (other categories keep their count).
    const restart = fresh.length === 0;
    const round = restart
      ? pickRound(pool, [])
      : pickRound(
          fresh,
          pool.filter((w) => asked.has(w.id)),
        );
    const kept = restart ? [...asked].filter((id) => !pool.some((w) => w.id === id)) : asked;
    setAskedWords(new Set([...kept, ...round.map((w) => w.id)]));
    start(round);
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (phase.name !== 'ask' || checking) return;
    const typed = String(new FormData(e.currentTarget).get('answer') ?? '');
    const word = phase.queue[phase.index];
    const others = words.filter((w) => w.id !== word.id);
    let verdict = checkAnswer(typed, word.term, [], {
      lang: 'en',
      others: others.map((w) => w.term),
    });
    let fromDictionary = false;

    if (verdict.result === 'wrong' && typed.trim()) {
      const other = synonym(typed, word, others);
      if (other) verdict = other;
      else {
        // Maybe a real English word for this meaning that just wasn't taught ("firm" for "firma").
        setChecking(true);
        const { data } = await supabase
          .from('dictionary')
          .select('gloss')
          .eq('term_norm', normaliseTerm(typed))
          .limit(20);
        setChecking(false);
        const senses = (data ?? []).flatMap((row) => splitGloss(row.gloss));
        if (meansPrompt(word.translation, senses)) {
          verdict = { result: 'other', expected: word.term, matched: typed.trim() };
          fromDictionary = true;
        }
      }
    }

    setScore((s) => ({ ...s, [word.id]: verdict.result !== 'wrong' }));
    if (verdict.result !== 'wrong') markKnown(word);
    if (typed.trim()) logPractice();
    setPhase({ ...phase, name: 'feedback', typed, verdict, fromDictionary });
  }

  function next() {
    if (phase.name !== 'feedback') return;
    const { queue } = phase;
    const index = phase.index + 1;
    if (index >= queue.length) setPhase({ name: 'done', queue });
    else setPhase({ name: 'ask', queue, index });
    // Keep the keyboard flow: focus the input for the next word.
    requestAnimationFrame(() => input.current?.focus());
  }

  function overrule() {
    if (phase.name !== 'feedback') return;
    const word = phase.queue[phase.index];
    setScore((s) => ({ ...s, [word.id]: true }));
    markKnown(word);
    next();
  }

  if (phase.name === 'start') {
    return (
      <div className="flex w-full flex-col gap-8 rounded-3xl border border-border bg-surface p-6 sm:p-10">
        <div className="flex flex-col gap-2">
          <p className="font-serif text-display-sm tracking-display text-foreground">
            Sprawdzian <em className="text-accent">ze słówek</em>
          </p>
          <p className="max-w-lg text-sm/6 text-foreground-muted">
            Zobaczysz słówko po polsku — wpisz je po angielsku. Wielkie litery, „to” przed
            czasownikiem i drobne literówki nie są problemem.
          </p>
        </div>
        <div className="flex flex-col gap-5 rounded-2xl bg-surface-muted p-5">
          {options.length > 0 && (
            <CategoryFilter options={options} value={selected?.key ?? ALL} onChange={setCategory} />
          )}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
              <p className="text-sm text-foreground-muted tabular-nums">
                Sprawdzone:{' '}
                <span className="font-medium text-foreground">
                  {askedHere} z {plural(pool.length, ['słówka', 'słówek', 'słówek'])}
                </span>
              </p>
              <p className="font-serif text-display-sm leading-none tracking-display text-foreground tabular-nums">
                {percentLabel(askedHere, pool.length)}
              </p>
            </div>
            <div
              role="progressbar"
              aria-label={`Sprawdzone słówka: ${askedHere} z ${pool.length}`}
              aria-valuemin={0}
              aria-valuemax={pool.length}
              aria-valuenow={askedHere}
              className="h-2.5 overflow-hidden rounded-full bg-background"
            >
              <span
                className="block h-full origin-left rounded-full bg-accent transition-transform duration-500 ease-out-soft"
                style={{ transform: `scaleX(${pool.length ? askedHere / pool.length : 0})` }}
              />
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" className={inkButton} onClick={startRound}>
            Zacznij test · {plural(roundSize, ['słówko', 'słówka', 'słówek'])}
          </button>
          {pool.length > ROUND_SIZE && (
            <p className="text-center text-xs text-foreground-muted">
              Losowo {ROUND_SIZE} z {pool.length} — każda kolejna runda bierze następne.
            </p>
          )}
        </div>
      </div>
    );
  }

  if (phase.name === 'done') {
    const known = phase.queue.filter((w) => score[w.id]).length;
    const missed = phase.queue.filter((w) => !score[w.id]);
    return (
      <div className="flex w-full animate-fade flex-col items-center gap-6 rounded-3xl border border-border bg-surface p-8 text-center sm:p-12">
        {missed.length === 0 && (
          <span className="flex size-14 animate-pop items-center justify-center rounded-full bg-success/10 text-success">
            <CheckIcon size={28} />
          </span>
        )}
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium tracking-eyebrow text-accent uppercase">
            Wynik{selected && selected.key !== ALL && ` · ${selected.label}`}
          </p>
          <p className="font-serif text-display-md leading-none tracking-display text-foreground tabular-nums">
            {known} / {phase.queue.length}
          </p>
          <p className="text-sm text-foreground-muted">
            {missed.length === 0
              ? 'Wszystko dobrze!'
              : `Do poprawki: ${plural(missed.length, ['słówko', 'słówka', 'słówek'])}.`}
          </p>
        </div>
        <div className="flex w-full flex-col items-center gap-3 sm:flex-row sm:justify-center">
          {missed.length > 0 && (
            <button
              type="button"
              className={`${inkButton} sm:w-auto`}
              onClick={() => start(missed)}
            >
              <RepeatIcon size={18} />
              Powtórz błędne · {missed.length}
            </button>
          )}
          <button
            type="button"
            className={`${missed.length > 0 ? repeatButton : inkButton} sm:w-auto`}
            onClick={startRound}
          >
            {pool.length > ROUND_SIZE ? `Następne ${roundSize}` : 'Nowy test'}
          </button>
        </div>
        {options.length > 0 && (
          <button
            type="button"
            onClick={() => setPhase({ name: 'start' })}
            className="inline-flex min-h-11 items-center rounded-full px-4 text-sm text-foreground-muted transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          >
            Zmień kategorię
          </button>
        )}
        {missed.length > 0 && (
          <ul className="flex w-full max-w-lg flex-col divide-y divide-border rounded-2xl bg-surface-muted px-5 py-2 text-left text-sm">
            {missed.map((w) => (
              <li key={w.id} className="flex flex-wrap justify-between gap-x-4 py-2">
                <span className="font-medium text-foreground">{w.term}</span>
                <span className="text-foreground-muted">{w.translation}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const word = phase.queue[phase.index];
  const feedback = phase.name === 'feedback' ? phase : null;
  const right = feedback ? feedback.verdict.result !== 'wrong' : false;
  const done = phase.index + (feedback ? 1 : 0);
  const [prompt, ...alsoMeans] = word.translation.split(/\s*[/;]\s*/).filter(Boolean);

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => setPhase({ name: 'start' })} className={backButton}>
          <ArrowLeftIcon size={16} />
          Wróć
        </button>
        <div
          role="progressbar"
          aria-label="Postęp testu"
          aria-valuemin={0}
          aria-valuemax={phase.queue.length}
          aria-valuenow={done}
          className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted"
        >
          <span
            className="block h-full origin-left rounded-full bg-accent transition-transform duration-500 ease-out-soft"
            style={{ transform: `scaleX(${done / phase.queue.length})` }}
          />
        </div>
        <span className="text-sm font-medium text-foreground-muted tabular-nums">
          {phase.index + 1}/{phase.queue.length}
        </span>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-4">
        {/* Side by side from md up: question left, answer right; stacked on phones. */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Question — Polish: the first meaning large, alternatives small. The English example
              would give the answer away, so it shows only after answering. */}
          <div
            key={`q-${word.id}-${phase.index}`}
            className="flex min-h-40 animate-fade flex-col items-center justify-center gap-3 rounded-3xl border border-border bg-surface px-6 py-10 text-center md:min-h-80"
          >
            <span className="text-xs font-medium tracking-eyebrow text-foreground-muted uppercase">
              Po polsku
            </span>
            <span className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              {prompt}
            </span>
            {alsoMeans.length > 0 && (
              <span className="max-w-sm text-sm/6 text-balance text-foreground-muted">
                także: {alsoMeans.join(', ')}
              </span>
            )}
          </div>

          {/* Answer — typed in English; after "Sprawdź" the verdict and the lesson's word. */}
          <div
            className={`relative flex min-h-44 flex-col items-center justify-center gap-3 rounded-3xl border px-6 py-10 text-center transition-[background-color,border-color] duration-300 ease-out md:min-h-80 ${
              !feedback
                ? 'border-transparent bg-surface-muted'
                : right
                  ? 'border-success/50 bg-surface'
                  : 'border-danger/40 bg-surface'
            }`}
          >
            <label
              htmlFor="quiz-answer"
              className="text-xs font-medium tracking-eyebrow text-foreground-muted uppercase"
            >
              Po angielsku
            </label>
            {!feedback ? (
              <input
                key={`a-${word.id}-${phase.index}`}
                ref={input}
                id="quiz-answer"
                name="answer"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                autoFocus
                placeholder="wpisz tutaj…"
                className="w-full max-w-sm border-b border-foreground/25 bg-transparent pb-2 text-center text-2xl font-semibold tracking-tight text-foreground transition-colors duration-200 placeholder:text-foreground/30 focus:border-foreground focus:outline-none md:text-3xl"
              />
            ) : (
              <Feedback feedback={feedback} example={word.example} />
            )}
          </div>
        </div>

        {!feedback ? (
          <button type="submit" className={`${inkButton} mt-2`} disabled={checking}>
            {checking ? 'Sprawdzam…' : 'Sprawdź'}
          </button>
        ) : (
          <div
            className={`mt-2 grid animate-fade gap-3 ${
              !right && feedback.typed.trim() ? 'grid-cols-2' : ''
            }`}
          >
            {!right && feedback.typed.trim() && (
              <button type="button" className={repeatButton} onClick={overrule}>
                <CheckIcon size={18} className="hidden sm:block" />
                Miałem(-am) rację
              </button>
            )}
            <button type="button" className={inkButton} onClick={() => next()} autoFocus>
              {phase.index + 1 < phase.queue.length ? 'Dalej' : 'Zobacz wynik'}
              <ArrowRightIcon size={18} />
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

/** Said above the lesson's word — none when simply right: the big tick says it. */
const HEADLINE: Record<Verdict['result'], string | null> = {
  correct: null,
  almost: 'Prawie dobrze — zaliczamy to',
  form: 'Dobrze, tylko w innej formie — zaliczamy to',
  other: 'Też tak się mówi — zaliczamy to. Na lekcji było:',
  wrong: 'Poprawnie:',
};

/**
 * The answer box after "Sprawdź": a big tick (counted) or red cross (not) in its top-right
 * corner, the lesson's word, what was typed, the example.
 */
function Feedback({
  feedback,
  example,
}: {
  feedback: { typed: string; verdict: Verdict; fromDictionary: boolean };
  example: string | null;
}) {
  const { verdict } = feedback;
  const typed = feedback.typed.trim();
  const right = verdict.result !== 'wrong';
  const headline = HEADLINE[verdict.result];
  return (
    <>
      <span
        role="status"
        className={`absolute top-4 right-4 grid size-12 animate-pop place-items-center rounded-full text-background sm:top-5 sm:right-5 sm:size-14 ${
          right ? 'bg-success' : 'bg-danger'
        }`}
      >
        <span className="sr-only">{right ? 'Dobrze' : 'Źle'}</span>
        {right ? <CheckIcon size={28} /> : <CloseIcon size={28} />}
      </span>
      <div className="flex animate-fade flex-col items-center gap-3">
        {(headline || (!right && !typed)) && (
          <p className={`text-sm font-medium ${right ? 'text-success' : 'text-foreground-muted'}`}>
            {!right && !typed ? 'Bez odpowiedzi — poprawnie:' : headline}
          </p>
        )}
        <p className="text-3xl font-semibold tracking-tight text-balance text-accent md:text-4xl">
          {verdict.expected}
        </p>
        {typed && verdict.result !== 'correct' && (
          <p className="text-sm text-foreground-muted">
            Wpisane:{' '}
            <span className={verdict.result === 'wrong' ? 'line-through' : 'text-foreground'}>
              {verdict.result === 'other' ? verdict.matched : typed}
            </span>
          </p>
        )}
        {example && <p className="text-sm text-foreground-muted italic">{example}</p>}
        {feedback.fromDictionary && (
          <a
            href={DICTIONARY_CREDIT_URL}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-foreground-muted hover:text-foreground"
          >
            {DICTIONARY_CREDIT}
          </a>
        )}
      </div>
    </>
  );
}

/**
 * The student typed another of their own words that means the same in Polish — "business" when
 * the prompt is "firma" (company): right meaning, different word from the lesson.
 */
function synonym(typed: string, word: Word, others: Word[]): Verdict | null {
  const match = others.find(
    (w) => checkAnswer(typed, w.term, [], { lang: 'en' }).result === 'correct',
  );
  if (!match) return null;
  const senses = match.translation.split(/\s*[/;]\s*/).filter(Boolean);
  return meansPrompt(word.translation, senses)
    ? { result: 'other', expected: word.term, matched: match.term }
    : null;
}
