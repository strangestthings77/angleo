/** Public switch for the student area (sign-in, /panel). Keep the implementation intact while disabled. */
export const STUDENT_AREA_ENABLED = true;

/**
 * Open self sign-up on /rejestracja (name, e-mail, password, then Nicole approves). **Off since
 * 2026-12:** accounts start only from Nicole's links — she prepares an account in /admin, the
 * student opens /zaproszenie/<token> and creates it there (lib/invite-actions.ts). Off: /rejestracja
 * redirects to /logowanie and the action refuses; the real lock is Supabase's "Allow new users to
 * sign up" setting (the publishable key is public) — the admin API ignores it, so links still work.
 */
export const SIGN_UP_ENABLED = false;

/**
 * What a student sees in /panel — set per student by Nicole on their admin page
 * (`profiles.panel_*`, `set_panel_tab()`). Words = Nauka · Sprawdzian · Słówka. New students: words
 * only. The lesson and exercise routes and the admin side work either way.
 */
export type PanelTab = 'words' | 'exercises' | 'lessons';
export type PanelTabs = Record<PanelTab, boolean>;
export const PANEL_TABS: { id: PanelTab; label: string }[] = [
  { id: 'words', label: 'Słówka' },
  { id: 'exercises', label: 'Ćwiczenia' },
  { id: 'lessons', label: 'Lekcje' },
];

/** The progress card beside the panel tabs (BadgeCard: words known, badges, weekly streak). */
export const PANEL_PROGRESS_CARD = false;
