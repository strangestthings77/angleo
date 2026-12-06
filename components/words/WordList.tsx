'use client';

import type { Word } from '@/lib/auth';
import { STATUS_LABEL, translationClass } from './WordCard';

/**
 * Słówka as a plain list — English | Polish, one word per row. The translation is blurred like
 * on the tiles (hover, or tap / Enter on the row); `WordBoard` keeps which ones are shown.
 */
export function WordList({
  words,
  isShown,
  onToggle,
}: {
  words: Word[];
  isShown: (id: Word['id']) => boolean;
  onToggle: (id: Word['id']) => void;
}) {
  return (
    <ul className="animate-fade divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface">
      {words.map((word) => {
        const shown = isShown(word.id);
        return (
          <li key={word.id}>
            <button
              type="button"
              aria-pressed={shown}
              onClick={() => onToggle(word.id)}
              className="group flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors duration-200 hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-6">
                <span className="text-base font-semibold text-foreground sm:w-2/5 sm:shrink-0 sm:text-lg">
                  {word.term}
                </span>
                <span aria-hidden={!shown} className={`text-base ${translationClass(shown)}`}>
                  {word.translation}
                </span>
                {!shown && <span className="sr-only">ukryte — naciśnij, aby pokazać</span>}
              </span>
              {/* Same width with or without a pill, so the columns line up row to row. */}
              <span className="flex w-24 shrink-0 justify-end">
                {word.status && (
                  <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs whitespace-nowrap text-foreground-muted">
                    {STATUS_LABEL[word.status]}
                  </span>
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
