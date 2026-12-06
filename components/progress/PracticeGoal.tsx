'use client';

import { useEffect, useState } from 'react';
import { CheckIcon, FlameIcon } from '@/components/ui/Icon';
import type { PracticeDay } from '@/lib/auth';
import { plural } from '@/lib/blog';
import { GOAL_DAYS, GOAL_WORDS, goalDayLabel, goalProgress, todayKey } from '@/lib/practice';
import { PRACTICE_EVENT, type PracticeEventDetail } from './usePractice';

/**
 * Beside the panel tabs: "Cel: 30 słówek w 3 dni" — words practised today and the two days
 * before (each Nauka rating / Sprawdzian answer = 1). Yellow until the goal is met, green once it
 * is; below, the three days — green with practice, yellow without. Moves live with usePractice.
 */
export function PracticeGoal({ log }: { log: PracticeDay[] }) {
  const [today] = useState(() => todayKey());
  const [liveToday, setLiveToday] = useState(0);

  useEffect(() => {
    const onPractice = (e: Event) =>
      setLiveToday((e as CustomEvent<PracticeEventDetail>).detail.words);
    window.addEventListener(PRACTICE_EVENT, onPractice);
    return () => window.removeEventListener(PRACTICE_EVENT, onPractice);
  }, []);

  const byDay = new Map(log.map((d) => [d.day, d.words]));
  byDay.set(today, Math.max(byDay.get(today) ?? 0, liveToday));
  const { days, total, reached } = goalProgress(byDay, today);
  const missing = GOAL_WORDS - total;

  return (
    <section
      aria-label="Cel nauki"
      className={`flex w-full flex-col gap-3.5 rounded-3xl border p-4 transition-colors duration-500 sm:w-96 ${
        reached ? 'border-success/30 bg-success/5' : 'border-warning/60 bg-warning/10'
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          key={String(reached)}
          className={`grid size-11 shrink-0 animate-pop place-items-center rounded-full text-background ${
            reached ? 'bg-success' : 'bg-warning'
          }`}
        >
          {reached ? <CheckIcon size={22} /> : <FlameIcon size={20} />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-xs font-medium tracking-eyebrow text-foreground-muted uppercase">
            Cel: {GOAL_WORDS} słówek w {GOAL_DAYS} dni
          </p>
          <p className="text-sm font-medium text-foreground" aria-live="polite">
            {reached
              ? 'Cel zaliczony — brawo!'
              : `Brakuje ${plural(missing, ['słówka', 'słówek', 'słówek'])} — wystarczy jedna runda.`}
          </p>
        </div>
        <span className="text-sm font-semibold text-foreground tabular-nums">
          {total}/{GOAL_WORDS}
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={`Słówka w ostatnich ${GOAL_DAYS} dniach: ${total} z ${GOAL_WORDS}`}
        aria-valuemin={0}
        aria-valuemax={GOAL_WORDS}
        aria-valuenow={Math.min(total, GOAL_WORDS)}
        className="h-2 overflow-hidden rounded-full bg-background"
      >
        <span
          className={`block h-full origin-left rounded-full transition-[transform,background-color] duration-500 ease-out-soft motion-reduce:transition-none ${
            reached ? 'bg-success' : 'bg-warning'
          }`}
          style={{ transform: `scaleX(${Math.min(total / GOAL_WORDS, 1)})` }}
        />
      </div>

      <ul className="grid grid-cols-3 gap-2">
        {days.map(({ day, words }) => (
          <li
            key={day}
            className={`flex items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-xs tabular-nums ${
              words > 0
                ? 'bg-success/15 font-medium text-success'
                : 'bg-warning/20 text-foreground-muted'
            }`}
          >
            {words > 0 && <CheckIcon size={12} className="shrink-0" />}
            {goalDayLabel(day, today)} · {words}
          </li>
        ))}
      </ul>
    </section>
  );
}
