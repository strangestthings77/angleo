'use client';

import { Fragment, useEffect, useState } from 'react';
import { FlameIcon, SparkleIcon, StarIcon } from '@/components/ui/Icon';
import type { PracticeDay, WordStatus } from '@/lib/auth';
import { pluralForm } from '@/lib/blog';
import { badgeTrack, masteryFor, pathFill } from '@/lib/mastery';
import { todayKey, weekStreak } from '@/lib/practice';
import { PRACTICE_EVENT, type PracticeEventDetail, useRated } from './usePractice';

type Item = { id: number; status: WordStatus | null };

// Literal class names so Tailwind generates them. On load the bar fills in place, one piece at a
// time: the path into stone i = step 2i, stone i = step 2i + 1.
const FILL_STEP = [
  'fill-step-0',
  'fill-step-1',
  'fill-step-2',
  'fill-step-3',
  'fill-step-4',
  'fill-step-5',
  'fill-step-6',
  'fill-step-7',
  'fill-step-8',
  'fill-step-9',
];

const wordsLabel = (n: number) => `${n} ${pluralForm(n, ['słówko', 'słówka', 'słówek'])}`;
const weeksLabel = (n: number) => `${n} ${pluralForm(n, ['tydzień', 'tygodnie', 'tygodni'])}`;

/**
 * Beside the panel tabs — rewards only, never what's missing. Circle = words the student knows
 * (Umiem + Za łatwe; only grows — Umiem in Nauka or a good Sprawdzian answer adds one). Bar = the
 * same count on numbered stones, further apart set by set — 5 · 10 · 15 · 20 · 25, then
 * 35 … 75, then 90 … 150 (`badgeTrack()`); every
 * stone is a badge, and the star shows how many. Below: weeks in a row with any practice.
 * Moves live with the events from usePractice.
 */
export function BadgeCard({ words, log }: { words: Item[]; log: PracticeDay[] }) {
  const [today] = useState(() => todayKey());
  const [liveToday, setLiveToday] = useState(0);
  const rated = useRated();

  useEffect(() => {
    const onPractice = (e: Event) =>
      setLiveToday((e as CustomEvent<PracticeEventDetail>).detail.words);
    window.addEventListener(PRACTICE_EVENT, onPractice);
    return () => window.removeEventListener(PRACTICE_EVENT, onPractice);
  }, []);

  const { mastered } = masteryFor(words.map((w) => ({ status: rated[w.id] ?? w.status })));
  const { from, marks, badges, last } = badgeTrack(mastered);
  // Badges when the page loaded — more than that is a "new badge" moment.
  const [startBadges] = useState(badges);
  const justEarned = badges > startBadges;
  const next = marks.find((mark) => mark > mastered);

  const byDay = new Map(log.map((d) => [d.day, d.words]));
  byDay.set(today, Math.max(byDay.get(today) ?? 0, liveToday));
  const streak = weekStreak(byDay, today);

  if (words.length === 0) return null;

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto">
      <div className="flex items-center gap-4 rounded-3xl border border-border bg-surface p-3 pr-4 sm:w-112">
        {/* Words the student knows. */}
        <div className="flex shrink-0 flex-col items-center gap-1">
          <span className="grid size-14 place-items-center rounded-full border-2 border-accent bg-background font-serif text-display-sm leading-none text-accent italic tabular-nums">
            {mastered}
          </span>
          <span className="text-xs leading-none text-foreground-muted">umiesz</span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <p className="text-xs font-medium tracking-eyebrow text-accent uppercase">
              Twoje słówka
            </p>
            {next && (
              <p className="text-xs whitespace-nowrap text-foreground-muted tabular-nums">
                {mastered}/{next}
              </p>
            )}
          </div>

          {/* Words known on numbered stones, then the star with the badges earned. */}
          <div
            role="progressbar"
            aria-label={`Słówka, które umiesz: ${mastered}`}
            aria-valuemin={from}
            aria-valuemax={marks[marks.length - 1]}
            aria-valuenow={Math.min(mastered, marks[marks.length - 1])}
            className="flex items-center"
          >
            {marks.map((mark, i) => {
              const reached = mastered >= mark;
              const fill = pathFill(mastered, i === 0 ? from : marks[i - 1], mark);
              return (
                <Fragment key={mark}>
                  <span
                    aria-hidden
                    className="relative h-0.5 min-w-1 flex-1 overflow-hidden rounded-full bg-border"
                  >
                    {fill > 0 && (
                      // The share of the path is data, so its scale is set inline.
                      <span
                        className="absolute inset-0 origin-left transition-transform duration-500 ease-out-soft motion-reduce:transition-none"
                        style={{ transform: `scaleX(${fill})` }}
                      >
                        <span
                          className={`absolute inset-0 animate-fill-x rounded-full bg-accent ${FILL_STEP[2 * i]}`}
                        />
                      </span>
                    )}
                  </span>
                  <span
                    aria-hidden
                    className="relative grid h-7 min-w-7 shrink-0 place-items-center rounded-full border border-border bg-surface px-0.5 text-xs text-foreground-muted tabular-nums sm:h-8 sm:min-w-8 sm:px-1"
                  >
                    {mark === next && (
                      <span className="absolute -inset-px animate-beacon rounded-full bg-accent/25" />
                    )}
                    {reached && (
                      <span
                        className={`absolute -inset-px animate-fill-in rounded-full bg-accent ${FILL_STEP[2 * i + 1]}`}
                      />
                    )}
                    <span className={`relative font-medium ${reached ? 'text-background' : ''}`}>
                      {mark}
                    </span>
                  </span>
                </Fragment>
              );
            })}
            <span
              aria-label={`Odznaki: ${badges}`}
              className={`ml-1.5 flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-sm font-medium tabular-nums transition-colors duration-500 sm:ml-2 sm:h-8 sm:px-2.5 ${
                justEarned
                  ? 'animate-pop bg-accent text-background'
                  : badges > 0
                    ? 'bg-accent/15 text-accent'
                    : 'bg-surface-muted text-foreground-muted'
              }`}
            >
              <StarIcon size={14} />
              {badges}
            </span>
          </div>

          <p className="text-xs text-foreground-muted" aria-live="polite">
            {justEarned ? (
              <>
                <span className="font-medium text-foreground">
                  Nowa odznaka — {wordsLabel(last)}!
                </span>{' '}
                Brawo!
              </>
            ) : (
              <>Każde „Umiem” i dobra odpowiedź w Sprawdzianie to +1.</>
            )}
          </p>
        </div>
      </div>
      <p className="flex items-center gap-1.5 px-1 text-xs text-foreground-muted/80">
        {streak > 0 ? (
          <FlameIcon size={12} className="shrink-0 text-accent" />
        ) : (
          <SparkleIcon size={12} className="shrink-0 text-accent" />
        )}
        {streak > 0
          ? `${weeksLabel(streak)} z rzędu z nauką`
          : 'Każda runda się liczy — nawet 3 słówka.'}
      </p>
    </div>
  );
}
