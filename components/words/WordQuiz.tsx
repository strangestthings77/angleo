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
import { ALL, categoryOptions, inCategory } from '@/lib/word-categories';
import { announceStatus, usePractice, useRated } from '@/components/progress/usePractice';
import { CategoryFilter } from './CategoryFilter';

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

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const button =
  'inline-flex h-12 items-center justify-center rounded-full px-6 text-sm font-medium transition-[background-color,border-color,scale] duration-200 ease-out active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent';
const primary = `${button} bg-foreground text-background hover:bg-foreground/85`;
const secondary = `${button} border border-foreground/20 text-foreground hover:border-foreground/60`;

/**
 * PL → EN typing test over the student's words (all, or one category), in random order: the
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

  function start(pool: Word[]) {
    setScore({});
    setPhase({ name: 'ask', queue: shuffle(pool), index: 0 });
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
      <div className="flex flex-col items-start gap-6 rounded-3xl border border-border bg-surface p-8 sm:p-10">
        <div className="flex flex-col gap-2">
          <p className="font-serif text-title tracking-display text-foreground">
            Sprawdź, ile pamiętasz
          </p>
          <p className="max-w-lg text-sm/6 text-foreground-muted">
            Zobaczysz polskie słówko — wpisz je po angielsku. Wielkie litery, „to” przed
            czasownikiem i drobne literówki nie są problemem.
          </p>
        </div>
        {options.length > 0 && (
          <CategoryFilter options={options} value={selected?.key ?? ALL} onChange={setCategory} />
        )}
        <button type="button" className={primary} onClick={() => start(pool)}>
          Zacznij test · {pool.length}
        </button>
      </div>
    );
  }

  if (phase.name === 'done') {
    const known = phase.queue.filter((w) => score[w.id]).length;
    const missed = phase.queue.filter((w) => !score[w.id]);
    return (
      <div className="flex animate-fade flex-col items-start gap-6 rounded-3xl border border-border bg-surface p-8 sm:p-10">
        <p className="text-xs font-medium tracking-eyebrow text-accent uppercase">
          Wynik{selected && selected.key !== ALL && ` · ${selected.label}`}
        </p>
        <p className="font-serif text-display-md leading-none tracking-display text-foreground tabular-nums">
          {known} / {phase.queue.length}
        </p>
        {missed.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm text-foreground-muted">
            {missed.map((w) => (
              <li key={w.id}>
                <span className="text-foreground">{w.term}</span> — {w.translation}
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-3">
          {missed.length > 0 && (
            <button type="button" className={primary} onClick={() => start(missed)}>
              Powtórz błędne · {missed.length}
            </button>
          )}
          <button
            type="button"
            className={missed.length > 0 ? secondary : primary}
            onClick={() => start(pool)}
          >
            Nowy test
          </button>
          {options.length > 0 && (
            <button type="button" className={secondary} onClick={() => setPhase({ name: 'start' })}>
              Zmień kategorię
            </button>
          )}
        </div>
      </div>
    );
  }

  const word = phase.queue[phase.index];
  const feedback = phase.name === 'feedback' ? phase : null;
  const [prompt, ...alsoMeans] = word.translation.split(/\s*[/;]\s*/).filter(Boolean);

  return (
    <div className="flex flex-col gap-6 rounded-3xl border border-border bg-surface p-6 sm:p-10">
      <div className="flex items-center justify-between gap-4 text-xs text-foreground-muted tabular-nums">
        <span>
          {selected && selected.key !== ALL && `${selected.label} · `}
          {phase.index + 1} / {phase.queue.length}
        </span>
        <span className="h-1 flex-1 overflow-hidden rounded-full bg-surface-muted">
          <span
            className="block h-full origin-left rounded-full bg-accent transition-transform duration-300 ease-out-soft"
            style={{
              transform: `scaleX(${(phase.index + (feedback ? 1 : 0)) / phase.queue.length})`,
            }}
          />
        </span>
      </div>

      {/* The Polish meaning: the first one large, alternatives small. The English example would
          give the answer away, so it shows only after answering. */}
      <div key={word.id} className="flex animate-fade flex-col gap-2">
        <span className="text-xs font-medium tracking-eyebrow text-foreground-muted uppercase">
          Po polsku
        </span>
        <p className="font-serif text-display-sm tracking-display text-foreground">{prompt}</p>
        {alsoMeans.length > 0 && (
          <p className="text-sm text-foreground-muted">także: {alsoMeans.join(', ')}</p>
        )}
      </div>

      {!feedback ? (
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
          <label className="sr-only" htmlFor="quiz-answer">
            Po angielsku
          </label>
          <input
            ref={input}
            id="quiz-answer"
            name="answer"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            placeholder="Wpisz po angielsku…"
            className="h-12 flex-1 rounded-xl border border-border bg-background px-4 text-base text-foreground focus:border-foreground focus:outline-none"
          />
          <button type="submit" className={primary} disabled={checking}>
            {checking ? 'Sprawdzam…' : 'Sprawdź'}
          </button>
        </form>
      ) : (
        <div className="flex animate-fade flex-col gap-4">
          <p
            role="status"
            className={`rounded-xl px-4 py-3 text-sm ${
              feedback.verdict.result === 'wrong'
                ? 'border border-accent/30 bg-accent/5 text-foreground'
                : 'bg-surface-muted text-foreground'
            }`}
          >
            {feedback.verdict.result === 'correct' && <strong>Dobrze! </strong>}
            {feedback.verdict.result === 'almost' && (
              <strong>Prawie dobrze — zaliczamy to. </strong>
            )}
            {feedback.verdict.result === 'form' && (
              <strong>Dobrze, tylko w innej formie — zaliczamy to. </strong>
            )}
            {feedback.verdict.result === 'other' && (
              <strong>
                „{feedback.verdict.matched}” też tak się mówi — zaliczamy to, ale na lekcji było
                inne słówko.{' '}
              </strong>
            )}
            {feedback.verdict.result === 'wrong' && (
              <strong>{feedback.typed.trim() ? 'Nie tym razem. ' : 'Bez odpowiedzi. '}</strong>
            )}
            {feedback.verdict.result === 'other' ? 'Z lekcji: ' : 'Poprawnie: '}
            <span className="font-medium">{feedback.verdict.expected}</span>
          </p>
          {word.example && (
            <p className="-mt-1 text-sm text-foreground-muted italic">{word.example}</p>
          )}
          {feedback.fromDictionary && (
            <a
              href={DICTIONARY_CREDIT_URL}
              target="_blank"
              rel="noreferrer"
              className="-mt-2 text-xs text-foreground-muted hover:text-foreground"
            >
              {DICTIONARY_CREDIT}
            </a>
          )}
          <div className="flex flex-wrap gap-3">
            <button type="button" className={primary} onClick={() => next()} autoFocus>
              {phase.index + 1 < phase.queue.length ? 'Dalej' : 'Zobacz wynik'}
            </button>
            {feedback.verdict.result === 'wrong' && feedback.typed.trim() && (
              <button type="button" className={secondary} onClick={overrule}>
                Miałem(-am) rację
              </button>
            )}
          </div>
        </div>
      )}
    </div>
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
