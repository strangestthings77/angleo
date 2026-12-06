'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { ArrowLeftIcon, CheckIcon, EyeIcon, EyeOffIcon, RepeatIcon } from '@/components/ui/Icon';
import type { Word, WordStatus } from '@/lib/auth';
import { plural, pluralForm } from '@/lib/blog';
import { createClient } from '@/lib/supabase/client';
import { ALL, categoryOptions, formatAdded, inCategory } from '@/lib/word-categories';
import { announceStatus, usePractice, useRated } from '@/components/progress/usePractice';
import { CategoryFilter } from './CategoryFilter';

type Phase =
  | { name: 'start' }
  | ({
      name: 'card';
      queue: Word[];
      /** Cards in the round — the progress bar fills as words leave the queue. */
      total: number;
      revealed: boolean;
    } & Tally)
  | ({ name: 'done'; total: number } & Tally);

/** Per-round counts: "Umiem", "Za łatwe" and "Do powtórki" clicks. */
type Tally = { known: number; easy: number; repeated: number };

/** A "Do powtórki" word comes back this many cards later (or at the end, if fewer are left). */
const REPEAT_GAP = 4;

const pill =
  'inline-flex h-14 w-full items-center justify-center gap-2 rounded-full px-4 text-base font-medium whitespace-nowrap sm:px-6 transition-[background-color,border-color,scale] duration-200 ease-out active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent';
const inkButton = `${pill} bg-foreground text-background hover:bg-foreground/85`;
const knownButton = `${pill} bg-success text-background hover:bg-success/90`;
const repeatButton = `${pill} border border-foreground/20 bg-surface text-foreground hover:border-foreground/50`;

/**
 * Nauka — flashcards PL → EN. Two boxes: the Polish word (question) and the English one
 * (answer), blurred until "Sprawdź". Then "Umiem" (status known, the word leaves the round),
 * "Do powtórki" (status repeat, the card comes back a few cards later) or "Za łatwe" (status
 * easy, hidden everywhere except its own chip). Saved per word.
 */
export function WordStudy({ words }: { words: Word[] }) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [phase, setPhase] = useState<Phase>({ name: 'start' });
  const [category, setCategory] = useState(ALL);
  const [saveFailed, setSaveFailed] = useState(false);
  // Ratings made on this page (here or in Sprawdzian), so chips and pools are right at once.
  const rated = useRated();
  const checkButton = useRef<HTMLButtonElement>(null);
  const logPractice = usePractice();

  const current = words.map((w) => (rated[w.id] ? { ...w, status: rated[w.id] } : w));
  const options = categoryOptions(current, { hideKnown: true });
  const selected = options.find((o) => o.key === category);
  const key = selected ? category : ALL;
  const pool = inCategory(current, key, { hideKnown: true });
  const label = selected && key !== ALL ? selected.label : null;

  if (words.length === 0) {
    return (
      <p className="rounded-3xl border border-dashed border-border p-8 text-foreground-muted">
        Nauka ruszy, gdy dostaniesz pierwsze słówka.
      </p>
    );
  }

  function start() {
    const queue = shuffle(pool);
    const tally = { known: 0, easy: 0, repeated: 0 };
    setPhase({ name: 'card', queue, total: queue.length, revealed: false, ...tally });
  }

  function save(word: Word, status: WordStatus) {
    announceStatus(word.id, status);
    void supabase
      .rpc('set_word_status', { p_word: word.id, p_status: status })
      .then(({ error }) => {
        if (error) {
          console.error('[nauka] set_word_status', error);
          setSaveFailed(true);
        }
      });
  }

  function rate(status: WordStatus) {
    if (phase.name !== 'card') return;
    const [word, ...rest] = phase.queue;
    save(word, status);
    logPractice();
    const tally = {
      known: phase.known + (status === 'known' ? 1 : 0),
      easy: phase.easy + (status === 'easy' ? 1 : 0),
      repeated: phase.repeated + (status === 'repeat' ? 1 : 0),
    };
    const queue =
      status === 'repeat' ? [...rest.slice(0, REPEAT_GAP), word, ...rest.slice(REPEAT_GAP)] : rest;
    if (queue.length === 0) {
      setPhase({ name: 'done', total: phase.total, ...tally });
      // Updates the mastery bar, Słówka and Sprawdzian with the new ratings.
      router.refresh();
    } else {
      setPhase({ ...phase, ...tally, queue, revealed: false });
      requestAnimationFrame(() => checkButton.current?.focus());
    }
  }

  function stop() {
    setPhase({ name: 'start' });
    router.refresh();
  }

  if (phase.name === 'start') {
    return (
      <div className="flex w-full flex-col gap-8 rounded-3xl border border-border bg-surface p-6 sm:p-10">
        <div className="flex flex-col gap-2">
          <p className="font-serif text-display-sm tracking-display text-foreground">
            Nauka <em className="text-accent">słówek</em>
          </p>
          <p className="max-w-lg text-sm/6 text-foreground-muted">
            Zobaczysz słówko po polsku — przypomnij sobie angielskie i kliknij „Sprawdź”. „Umiem”
            odkłada słówko, „Do powtórki” pokaże je znowu za chwilę, a „Za łatwe” chowa je na dobre.
          </p>
        </div>
        {options.length > 0 && (
          <CategoryFilter options={options} value={key} onChange={setCategory} />
        )}
        {pool.length === 0 ? (
          <p className="rounded-2xl bg-surface-muted px-5 py-4 text-sm text-foreground">
            {key === ALL ? 'Wszystkie słówka umiesz — brawo!' : 'Nic tu nie zostało do nauki.'}
          </p>
        ) : (
          <button type="button" className={inkButton} onClick={start}>
            Zacznij naukę · {plural(pool.length, ['słówko', 'słówka', 'słówek'])}
          </button>
        )}
      </div>
    );
  }

  if (phase.name === 'done') {
    return (
      <div className="flex w-full animate-fade flex-col items-center gap-6 rounded-3xl border border-border bg-surface p-8 text-center sm:p-12">
        <span className="flex size-14 animate-pop items-center justify-center rounded-full bg-success/10 text-success">
          <CheckIcon size={28} />
        </span>
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium tracking-eyebrow text-accent uppercase">
            Koniec rundy{label && ` · ${label}`}
          </p>
          <p className="font-serif text-display-md leading-none tracking-display text-foreground">
            +{phase.known + phase.easy}{' '}
            {pluralForm(phase.known + phase.easy, ['słówko', 'słówka', 'słówek'])}
          </p>
          <p className="text-sm text-foreground-muted">
            {phase.easy > 0 && `W tym za łatwe: ${phase.easy}. `}
            {phase.repeated > 0
              ? `Po drodze powtórzone: ${phase.repeated}.`
              : 'Wszystko za pierwszym razem!'}
          </p>
        </div>
        {saveFailed && <SaveWarning />}
        <button
          type="button"
          className={`${inkButton} sm:w-auto`}
          onClick={() => setPhase({ name: 'start' })}
        >
          Ucz się dalej
        </button>
      </div>
    );
  }

  const [word] = phase.queue;
  const done = phase.total - phase.queue.length;
  const turn = phase.known + phase.easy + phase.repeated; // re-keys the boxes so each card animates in
  const [first, ...others] = word.translation.split(/\s*[/;]\s*/).filter(Boolean);

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={stop}
          className="-ml-3 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-foreground-muted transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          <ArrowLeftIcon size={16} />
          Wróć
        </button>
        <div
          role="progressbar"
          aria-label="Postęp rundy"
          aria-valuemin={0}
          aria-valuemax={phase.total}
          aria-valuenow={done}
          className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted"
        >
          <span
            className="block h-full origin-left rounded-full bg-accent transition-transform duration-500 ease-out-soft"
            style={{ transform: `scaleX(${done / phase.total})` }}
          />
        </div>
        <span className="text-sm font-medium text-foreground-muted tabular-nums">
          {done}/{phase.total}
        </span>
      </div>

      {/* Side by side from md up: question left, answer right; stacked on phones. */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Question — Polish: the first meaning large, alternatives small */}
        <div
          key={`q-${word.id}-${turn}`}
          className="flex min-h-56 animate-fade flex-col items-center justify-center gap-3 rounded-3xl border border-border bg-surface px-6 py-12 text-center md:min-h-80"
        >
          <span className="text-xs font-medium tracking-eyebrow text-foreground-muted uppercase">
            Po polsku{label && ` · ${label}`}
          </span>
          <span className="font-serif text-display-md tracking-display text-balance text-foreground">
            {first}
          </span>
          {others.length > 0 && (
            <span className="max-w-sm text-sm/6 text-balance text-foreground-muted">
              także: {others.join(', ')}
            </span>
          )}
          <span className="pt-2 text-xs text-foreground-muted/80">
            dodane {formatAdded(word.addedAt)}
          </span>
        </div>

        {/* Answer — English, blurred until "Sprawdź" */}
        <div
          key={`a-${word.id}-${turn}`}
          className={`flex min-h-44 flex-col items-center justify-center gap-3 rounded-3xl border px-6 py-10 text-center transition-[background-color,border-color] duration-300 ease-out md:min-h-80 ${
            phase.revealed ? 'border-accent/40 bg-surface' : 'border-transparent bg-surface-muted'
          }`}
        >
          <span className="inline-flex items-center gap-2 text-xs font-medium tracking-eyebrow text-foreground-muted uppercase">
            {!phase.revealed && <EyeIcon size={14} />}
            Po angielsku
          </span>
          <span
            aria-hidden={!phase.revealed}
            className={`font-serif text-display-sm tracking-display text-balance transition-[filter,color] duration-300 ease-out motion-reduce:transition-none md:text-display-md ${
              phase.revealed ? 'text-accent blur-none' : 'text-foreground/70 blur-sm select-none'
            }`}
          >
            {word.term}
          </span>
          {phase.revealed && word.example && (
            <span className="animate-fade text-sm text-foreground-muted italic">
              {word.example}
            </span>
          )}
        </div>
      </div>

      {!phase.revealed ? (
        <button
          ref={checkButton}
          type="button"
          autoFocus
          className={`${inkButton} mt-2`}
          onClick={() => setPhase({ ...phase, revealed: true })}
        >
          Sprawdź
        </button>
      ) : (
        <div className="flex animate-fade flex-col items-center gap-3 pt-2">
          <div className="grid w-full grid-cols-2 gap-3">
            <button type="button" className={repeatButton} onClick={() => rate('repeat')}>
              <RepeatIcon size={18} />
              Do powtórki
            </button>
            <button type="button" autoFocus className={knownButton} onClick={() => rate('known')}>
              <CheckIcon size={18} />
              Umiem
            </button>
          </div>
          <button
            type="button"
            onClick={() => rate('easy')}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm text-foreground-muted transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
          >
            <EyeOffIcon size={16} />
            Za łatwe — nie pokazuj więcej
          </button>
        </div>
      )}
      {saveFailed && <SaveWarning />}
    </div>
  );
}

function SaveWarning() {
  return (
    <p role="alert" className="text-sm text-danger">
      Nie udało się zapisać części ocen — odśwież stronę i spróbuj ponownie.
    </p>
  );
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
