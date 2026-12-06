'use client';

import { EyeIcon } from '@/components/ui/Icon';
import type { Word, WordStatus } from '@/lib/auth';
import { formatAdded } from '@/lib/word-categories';

export const STATUS_LABEL: Record<WordStatus, string> = {
  known: 'Umiem',
  repeat: 'Do powtórki',
  easy: 'Za łatwe',
};

/** The Polish translation: blurred until shown, or while the pointer is over its `group`. */
export const translationClass = (shown: boolean) =>
  `transition-[filter,color] duration-200 ease-out motion-reduce:transition-none ${
    shown
      ? 'text-accent blur-none'
      : 'text-foreground/70 blur-sm select-none group-hover:text-accent group-hover:blur-none group-hover:select-text'
  }`;

/**
 * Słówka tile — for checking, not learning: the English word, and the Polish translation
 * blurred until hover (pointer devices) or a tap / Enter (touch, keyboard). Whether it's shown
 * is kept by `WordBoard`, so "Pokaż wszystkie" and the list view share it.
 */
export function WordCard({
  word,
  shown,
  onToggle,
}: {
  word: Word;
  shown: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={shown}
      onClick={onToggle}
      className="group flex h-full w-full flex-col gap-4 rounded-3xl border border-border bg-surface p-5 text-left transition-colors duration-200 hover:border-foreground/25 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="text-xl font-semibold tracking-tight text-foreground">{word.term}</span>
        {word.status && (
          <span className="mt-1 shrink-0 rounded-full bg-surface-muted px-2.5 py-1 text-xs text-foreground-muted">
            {STATUS_LABEL[word.status]}
          </span>
        )}
      </span>

      <span
        data-shown={shown}
        className="flex flex-col gap-1 rounded-2xl bg-surface-muted px-4 py-3 transition-colors duration-200 group-hover:bg-accent/10 data-[shown=true]:bg-accent/10"
      >
        <span className="inline-flex items-center gap-1.5 text-xs tracking-eyebrow text-foreground-muted uppercase">
          <EyeIcon size={12} />
          Po polsku
        </span>
        <span aria-hidden={!shown} className={`text-base ${translationClass(shown)}`}>
          {word.translation}
        </span>
        {!shown && <span className="sr-only">ukryte — naciśnij, aby pokazać</span>}
      </span>

      {word.example && (
        <span className="text-sm/6 text-foreground-muted italic">{word.example}</span>
      )}

      <span className="mt-auto text-xs text-foreground-muted/80">
        dodane {formatAdded(word.addedAt)}
        {word.category && ` · ${word.category}`}
      </span>
    </button>
  );
}
