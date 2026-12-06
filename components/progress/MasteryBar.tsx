import type { WordStatus } from '@/lib/auth';
import { masteryFor } from '@/lib/mastery';
import { latestBatch } from '@/lib/word-categories';

type Item = { status: WordStatus | null; addedAt: string };

/**
 * "Opanowane słówka": one bar split into mastered (Umiem + Za łatwe), in progress (Do powtórki)
 * and new, with the count of mastered words as the headline and a line for Nicole's latest batch.
 * Fills from the left on load. Student panel (beside the tabs) and the admin student page.
 */
export function MasteryBar({ words, label }: { words: Item[]; label: string }) {
  const { total, mastered, learning, fresh } = masteryFor(words);
  if (total === 0) return null;
  const batch = latestBatch(words);
  const batchMastered = batch ? masteryFor(batch.words).mastered : 0;

  return (
    <div className="flex w-full flex-col gap-3 sm:w-112">
      <div className="flex items-end justify-between gap-4">
        <p className="text-xs font-medium tracking-eyebrow text-accent uppercase">{label}</p>
        <p className="text-sm text-foreground-muted tabular-nums">
          <span className="font-serif text-display-sm leading-none tracking-display text-foreground">
            {mastered}
          </span>{' '}
          / {total} opanowane
        </p>
      </div>

      <div
        role="progressbar"
        aria-label={`Opanowane słówka: ${mastered} z ${total}`}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={mastered}
        className="h-2.5 overflow-hidden rounded-full bg-surface-muted"
      >
        <div className="flex size-full animate-grow-x gap-0.5">
          {/* Widths follow the data, so flex-grow is set inline. */}
          {mastered > 0 && (
            <span className="rounded-full bg-accent" style={{ flex: `${mastered} 1 0%` }} />
          )}
          {learning > 0 && (
            <span className="rounded-full bg-accent/35" style={{ flex: `${learning} 1 0%` }} />
          )}
          {fresh > 0 && <span style={{ flex: `${fresh} 1 0%` }} />}
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground-muted tabular-nums">
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-accent" />
          Opanowane {mastered}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-accent/35" />
          Do powtórki {learning}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full border border-border bg-surface-muted" />
          Jeszcze nie ćwiczone {fresh}
        </li>
      </ul>

      {batch && (
        <p className="text-xs text-foreground-muted">
          Nowe z {batch.label}:{' '}
          <span className="font-medium text-foreground tabular-nums">
            {batchMastered} / {batch.words.length}
          </span>{' '}
          opanowane
        </p>
      )}
    </div>
  );
}
