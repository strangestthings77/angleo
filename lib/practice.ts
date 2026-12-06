/**
 * Weekly streak for the student panel: weeks in a row (Monday–Sunday) with any practice at all —
 * no word target, so a student with 3 words a lesson keeps it as easily as one with 30. Practice
 * is logged per Warsaw calendar day (`practice_days`, one word per Nauka rating / Sprawdzian
 * answer). Pure, so the server render, live client updates and tests agree.
 */

const TZ = 'Europe/Warsaw';
const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }); // → 2026-12-06

/** Words practised per day, keyed YYYY-MM-DD. */
export type PracticeLog = ReadonlyMap<string, number>;

/** Today's (or `now`'s) Warsaw calendar day as YYYY-MM-DD. */
export function todayKey(now = new Date()): string {
  return dayKeyFormat.format(now);
}

/** Calendar arithmetic on YYYY-MM-DD keys (UTC only — no DST surprises). */
export function addDays(key: string, days: number): string {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The Monday of the week `key` falls in (Polish weeks start on Monday). */
export function weekStart(key: string): string {
  const weekday = (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7; // Mon = 0 … Sun = 6
  return addDays(key, -weekday);
}

/** Words practised in the week starting on `monday`. */
export function weekWords(log: PracticeLog, monday: string): number {
  let total = 0;
  for (let i = 0; i < 7; i++) total += log.get(addDays(monday, i)) ?? 0;
  return total;
}

/**
 * Weeks in a row with at least `goal` words practised (default: any). The current week counts
 * once reached; until then the streak is still alive (there's time until Sunday).
 */
export function weekStreak(log: PracticeLog, today: string, goal = 1): number {
  let monday = weekStart(today);
  let count = weekWords(log, monday) >= goal ? 1 : 0;
  monday = addDays(monday, -7);
  while (weekWords(log, monday) >= goal) {
    count++;
    monday = addDays(monday, -7);
  }
  return count;
}

/** The practice goal beside the panel tabs: this many words … */
export const GOAL_WORDS = 30;
/** … within this many days — today and the days before it (a rolling window). */
export const GOAL_DAYS = 3;

export type GoalDay = { day: string; words: number };

/**
 * Progress towards the goal: the last `GOAL_DAYS` days (oldest first, today last), the words
 * practised in them, and whether that reaches `GOAL_WORDS`.
 */
export function goalProgress(
  log: PracticeLog,
  today: string,
): { days: GoalDay[]; total: number; reached: boolean } {
  const days = Array.from({ length: GOAL_DAYS }, (_, i) => {
    const day = addDays(today, i - (GOAL_DAYS - 1));
    return { day, words: log.get(day) ?? 0 };
  });
  const total = days.reduce((sum, d) => sum + d.words, 0);
  return { days, total, reached: total >= GOAL_WORDS };
}

const WEEKDAY = ['nd', 'pon', 'wt', 'śr', 'czw', 'pt', 'sob'];

/** Short Polish label for a day in the goal: "dziś", "wczoraj", else the weekday ("pt"). */
export function goalDayLabel(day: string, today: string): string {
  if (day === today) return 'dziś';
  if (day === addDays(today, -1)) return 'wczoraj';
  return WEEKDAY[new Date(`${day}T00:00:00Z`).getUTCDay()];
}
