import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { masteryFor, type Mastery } from '@/lib/mastery';
import type { PanelTabs } from '@/lib/student-area';
import { createClient } from '@/lib/supabase/server';

/** Data Access Layer for the student area: every read re-checks the session server-side. */

export type Role = 'admin' | 'student';
export type CurrentUser = {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  /** Nicole approved the account (always true for admins). Waiting accounts see a notice. */
  approved: boolean;
  /** Which /panel tabs Nicole turned on for this student. */
  panel: PanelTabs;
};

const PANEL_COLUMNS = 'panel_words, panel_exercises, panel_lessons';
type PanelColumns = { panel_words: boolean; panel_exercises: boolean; panel_lessons: boolean };
const toPanel = (p: PanelColumns): PanelTabs => ({
  words: p.panel_words,
  exercises: p.panel_exercises,
  lessons: p.panel_lessons,
});

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  // Same check as proxy.ts (verifies the JWT), so the two never disagree about "signed in".
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const { data: profile, error } = await supabase
    .from('profiles')
    .select(`full_name, role, approved_at, ${PANEL_COLUMNS}`)
    .eq('id', claims.sub)
    .single();
  // A failed read is an error, not "signed out" — redirecting here could loop with the proxy.
  if (error || !profile) throw new Error('Nie udało się wczytać profilu.');

  return {
    id: claims.sub,
    email: typeof claims.email === 'string' ? claims.email : '',
    name: profile.full_name ?? null,
    role: (profile.role as Role | undefined) ?? 'student',
    approved: profile.role === 'admin' || profile.approved_at !== null,
    panel: toPanel(profile),
  };
}

/**
 * Like getCurrentUser(), but never throws — for public pages that only personalise. Cached per
 * request: the header's account link and admin badge share one session read.
 */
export const getViewer = cache(async (): Promise<CurrentUser | null> => {
  try {
    return await getCurrentUser();
  } catch {
    return null;
  }
});

export async function requireUser(next = '/panel'): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/logowanie?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser('/admin');
  if (user.role !== 'admin') redirect('/panel');
  return user;
}

export type WordStatus = 'known' | 'repeat' | 'easy';

export type Word = {
  id: number;
  term: string;
  translation: string;
  example: string | null;
  /** Lesson topic the word belongs to (filter + per-category test); null = uncategorised. */
  category: string | null;
  /** Student's own rating from Nauka: "Umiem" / "Do powtórki" / "Za łatwe"; null = not rated. */
  status: WordStatus | null;
  /** When Nicole added it (ISO timestamp) — "dodane …" and the "Nowe" chip. */
  addedAt: string;
  /** true = added for this student, false = shared starter word. */
  personal: boolean;
};

const WORD_COLUMNS =
  'id, term, translation, example, category, learning_status, student_id, created_at';

type WordRow = {
  id: number;
  term: string;
  translation: string;
  example: string | null;
  category: string | null;
  learning_status: WordStatus | null;
  student_id: string | null;
  created_at: string;
};

const toWord = (w: WordRow): Word => ({
  id: w.id,
  term: w.term,
  translation: w.translation,
  example: w.example,
  category: w.category,
  status: w.learning_status,
  addedAt: w.created_at,
  personal: w.student_id !== null,
});

/** The signed-in user's words: their own first (newest first), then shared starter words. */
export async function getMyWords(): Promise<Word[]> {
  const user = await requireUser();
  const supabase = await createClient();
  // Explicit filter: admins can read every row via RLS, but their panel shows only their own.
  const { data } = await supabase
    .from('words')
    .select(WORD_COLUMNS)
    .or(`student_id.is.null,student_id.eq.${user.id}`)
    .order('id', { ascending: false });
  const words = (data ?? []).map(toWord);
  return [...words.filter((w) => w.personal), ...words.filter((w) => !w.personal).reverse()];
}

export type StudentRow = {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
  /** null = signed up and waiting for Nicole's approval. */
  approvedAt: string | null;
};

/** A student in the admin list, with how many of their words they've mastered. */
export type StudentListRow = StudentRow & { mastery: Mastery };

export async function getStudents(): Promise<StudentListRow[]> {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data }, { data: words }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, full_name, created_at, approved_at')
      .eq('role', 'student')
      .order('created_at', { ascending: false }),
    supabase.from('words').select('student_id, learning_status').not('student_id', 'is', null),
  ]);
  const statuses = new Map<string, { status: WordStatus | null }[]>();
  for (const w of words ?? []) {
    const list = statuses.get(w.student_id) ?? [];
    list.push({ status: w.learning_status as WordStatus | null });
    statuses.set(w.student_id, list);
  }
  return (data ?? []).map((p) => ({
    id: p.id,
    email: p.email,
    name: p.full_name,
    createdAt: p.created_at,
    approvedAt: p.approved_at,
    mastery: masteryFor(statuses.get(p.id) ?? []),
  }));
}

/**
 * Sign-ups waiting for approval — for the header badge on every page. 0 for everyone but an
 * admin, and never throws (a public page must render even if the read fails).
 */
export async function getPendingSignupCount(): Promise<number> {
  const viewer = await getViewer();
  if (viewer?.role !== 'admin') return 0;
  const supabase = await createClient();
  const { count } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'student')
    .is('approved_at', null);
  return count ?? 0;
}

export type StudentDetail = StudentRow & { panel: PanelTabs };

/** One student, for the admin detail page. `null` when the id isn't a student. */
export async function getStudent(id: string): Promise<StudentDetail | null> {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from('profiles')
    .select(`id, email, full_name, created_at, approved_at, ${PANEL_COLUMNS}`)
    .eq('id', id)
    .eq('role', 'student')
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    email: data.email,
    name: data.full_name,
    createdAt: data.created_at,
    approvedAt: data.approved_at,
    panel: toPanel(data),
  };
}

/** Words added for one student (admin view), newest first. */
export async function getStudentWords(studentId: string): Promise<Word[]> {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from('words')
    .select(WORD_COLUMNS)
    .eq('student_id', studentId)
    .order('id', { ascending: false });
  return (data ?? []).map(toWord);
}

/** One Warsaw day of practice: words practised (Nauka ratings + Sprawdzian answers). */
export type PracticeDay = { day: string; words: number };

/** The signed-in student's practice log (streak + daily goal), last ~13 months, newest first. */
export async function getMyPracticeDays(): Promise<PracticeDay[]> {
  const user = await requireUser();
  const supabase = await createClient();
  const since = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const { data } = await supabase
    .from('practice_days')
    .select('day, words')
    .eq('student_id', user.id)
    .gte('day', since)
    .order('day', { ascending: false });
  return data ?? [];
}
