/** Public switch for the student area (sign-in, /panel). Keep the implementation intact while disabled. */
export const STUDENT_AREA_ENABLED = true;

/**
 * Self sign-up on /rejestracja (name, e-mail, password). A new account waits until Nicole approves
 * it in /admin — until then /panel shows a waiting notice. Off: the form is hidden, and the real
 * lock is Supabase's "Allow new users to sign up" setting (the publishable key is public).
 */
export const SIGN_UP_ENABLED = true;

/**
 * /panel tabs for lessons (shared notes) and gap-fill exercises. Hidden for now — the panel is
 * about words (Nauka · Sprawdzian · Słówka). The routes and the admin side keep working.
 */
export const PANEL_LESSONS_TAB = false;
export const PANEL_EXERCISES_TAB = false;
