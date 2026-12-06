'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { lookupTerm, posLabel } from '@/lib/dictionary';
import { parseExercise } from '@/lib/exercise';
import { PANEL_TABS, type PanelTab } from '@/lib/student-area';
import { createClient } from '@/lib/supabase/server';

const wordSchema = z.object({
  studentId: z.uuid(),
  term: z.string().trim().min(1, 'Wpisz słówko').max(120),
  translation: z.string().trim().min(1, 'Wpisz tłumaczenie').max(200),
  example: z.string().trim().max(300).optional(),
  category: z.string().trim().max(60, 'Kategoria może mieć do 60 znaków').optional(),
});

export type WordFormState = { error?: string; ok?: number } | undefined;

/** Admin adds a word for one student. RLS ("words: admins manage") re-checks the role. */
export async function addWord(_: WordFormState, formData: FormData): Promise<WordFormState> {
  await requireAdmin();
  const parsed = wordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const { studentId, term, translation, example, category } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from('words').insert({
    student_id: studentId,
    term,
    translation,
    example: example || null,
    category: category || null,
  });
  if (error) return { error: 'Nie udało się dodać słówka. Spróbuj ponownie.' };

  revalidatePath(`/admin/uczniowie/${studentId}`);
  return { ok: Date.now() };
}

const wordFields = {
  term: wordSchema.shape.term,
  translation: wordSchema.shape.translation,
  example: wordSchema.shape.example,
  category: wordSchema.shape.category,
};
export type WordField = keyof typeof wordFields;

/**
 * Admin edits one field of a word in place (the word table on the student's page). The
 * student's rating stays — a fixed typo shouldn't send a known word back to "new". Empty
 * example / category = none. RLS ("words: admins manage") re-checks.
 */
export async function updateWordField(
  studentId: string,
  wordId: number,
  field: WordField,
  value: string,
): Promise<{ error?: string }> {
  await requireAdmin();
  const schema = Object.hasOwn(wordFields, field) ? wordFields[field] : null;
  if (!schema || !Number.isInteger(wordId) || !z.uuid().safeParse(studentId).success) {
    return { error: 'Nie udało się zapisać.' };
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase
    .from('words')
    .update({ [field]: parsed.data || null })
    .eq('id', wordId)
    .eq('student_id', studentId);
  if (error) return { error: 'Nie udało się zapisać. Spróbuj ponownie.' };

  revalidatePath(`/admin/uczniowie/${studentId}`);
  return {};
}

export async function deleteWord(wordId: number, studentId: string): Promise<void> {
  await requireAdmin();
  if (!z.uuid().safeParse(studentId).success || !Number.isInteger(wordId)) return;
  const supabase = await createClient();
  await supabase.from('words').delete().eq('id', wordId).eq('student_id', studentId);
  revalidatePath(`/admin/uczniowie/${studentId}`);
}

export type Suggestion = { pos: string | null; options: string[] };

/** Dictionary meanings for the admin's "Podpowiedz" button. */
export async function suggestTranslations(term: string): Promise<Suggestion[]> {
  await requireAdmin();
  const clean = String(term ?? '').slice(0, 120);
  const senses = await lookupTerm(clean);
  return senses
    .filter((s) => s.options.length > 0)
    .map((s) => ({ pos: posLabel(s.pos), options: s.options }));
}

const exerciseSchema = z.object({
  studentId: z.uuid(),
  title: z.string().trim().min(1, 'Podaj tytuł').max(160),
  instructions: z.string().trim().max(500).optional(),
  content: z.string().trim().min(1, 'Wpisz treść ćwiczenia').max(10000),
});

export type ExerciseFormState = { error?: string; ok?: number } | undefined;

/** Admin creates a gap-fill exercise for one student. */
export async function createExercise(
  _: ExerciseFormState,
  formData: FormData,
): Promise<ExerciseFormState> {
  await requireAdmin();
  const parsed = exerciseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const { studentId, title, instructions, content } = parsed.data;
  const { template, hints, answers } = parseExercise(content);
  if (answers.length === 0) {
    return { error: 'Dodaj co najmniej jedną lukę w nawiasach: [[odpowiedź]].' };
  }
  if (answers.some((a) => a.length === 0)) return { error: 'Jedna z luk jest pusta.' };

  const supabase = await createClient();
  const { error } = await supabase.from('exercises').insert({
    student_id: studentId,
    title,
    instructions: instructions || null,
    template,
    hints,
    answers,
  });
  if (error) return { error: 'Nie udało się zapisać ćwiczenia. Spróbuj ponownie.' };

  revalidatePath(`/admin/uczniowie/${studentId}`);
  return { ok: Date.now() };
}

/** Admin edits an exercise; a submitted attempt is re-graded in the DB (update_exercise). */
export async function updateExercise(
  _: ExerciseFormState,
  formData: FormData,
): Promise<ExerciseFormState> {
  await requireAdmin();
  const parsed = exerciseSchema
    .extend({ exerciseId: z.uuid() })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const { exerciseId, studentId, title, instructions, content } = parsed.data;
  const { template, hints, answers } = parseExercise(content);
  if (answers.length === 0) {
    return { error: 'Dodaj co najmniej jedną lukę w nawiasach: [[odpowiedź]].' };
  }
  if (answers.some((a) => a.length === 0)) return { error: 'Jedna z luk jest pusta.' };

  const supabase = await createClient();
  const { error } = await supabase.rpc('update_exercise', {
    p_exercise: exerciseId,
    p_title: title,
    p_instructions: instructions || null,
    p_template: template,
    p_hints: hints,
    p_answers: answers,
  });
  if (error) return { error: 'Nie udało się zapisać zmian. Spróbuj ponownie.' };

  revalidatePath(`/admin/uczniowie/${studentId}`);
  revalidatePath(`/admin/uczniowie/${studentId}/cwiczenia/${exerciseId}`);
  redirect(`/admin/uczniowie/${studentId}`);
}

export async function deleteExercise(exerciseId: string, studentId: string): Promise<void> {
  await requireAdmin();
  if (!z.uuid().safeParse(exerciseId).success) return;
  const supabase = await createClient();
  await supabase.from('exercises').delete().eq('id', exerciseId);
  revalidatePath(`/admin/uczniowie/${studentId}`);
}

export async function reopenExercise(exerciseId: string, studentId: string): Promise<void> {
  await requireAdmin();
  if (!z.uuid().safeParse(exerciseId).success) return;
  const supabase = await createClient();
  await supabase.rpc('reopen_exercise', { p_exercise: exerciseId });
  revalidatePath(`/admin/uczniowie/${studentId}`);
  revalidatePath(`/admin/uczniowie/${studentId}/cwiczenia/${exerciseId}`);
}

const newLessonSchema = z.object({
  studentId: z.uuid(),
  topic: z.string().trim().max(120, 'Temat może mieć najwyżej 120 znaków').optional(),
});

export type NewLessonState = { error?: string } | undefined;

/** Admin starts the next numbered lesson for a student and lands in its notes. */
export async function createLesson(_: NewLessonState, formData: FormData): Promise<NewLessonState> {
  await requireAdmin();
  const parsed = newLessonSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const { studentId, topic } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('create_lesson', {
    p_student: studentId,
    p_topic: topic ?? '',
  });
  if (error || typeof data !== 'string') {
    return { error: 'Nie udało się utworzyć lekcji. Spróbuj ponownie.' };
  }

  revalidatePath(`/admin/uczniowie/${studentId}`);
  redirect(`/admin/uczniowie/${studentId}/lekcje/${data}`);
}

export async function deleteLesson(lessonId: string, studentId: string): Promise<void> {
  await requireAdmin();
  if (!z.uuid().safeParse(lessonId).success) return;
  const supabase = await createClient();
  await supabase.from('lessons').delete().eq('id', lessonId).eq('student_id', studentId);
  revalidatePath(`/admin/uczniowie/${studentId}`);
  redirect(`/admin/uczniowie/${studentId}`);
}

const studentId = z.uuid();

/** Admin approves a student who signed up themselves — /panel opens up for them. */
export async function approveStudent(id: string): Promise<void> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc('approve_student', { p_student: studentId.parse(id) });
  if (error) throw new Error('Nie udało się zatwierdzić konta.');
  revalidatePath('/admin');
}

/** Admin rejects a waiting sign-up: the account is deleted (only while it's still waiting). */
export async function rejectStudent(id: string): Promise<void> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc('reject_student', { p_student: studentId.parse(id) });
  if (error) throw new Error('Nie udało się odrzucić konta.');
  revalidatePath('/admin');
}

/** Admin shows or hides a /panel tab for one student (Słówka, Ćwiczenia, Lekcje). */
export async function setPanelTab(id: string, tab: PanelTab, visible: boolean): Promise<void> {
  await requireAdmin();
  if (!PANEL_TABS.some((t) => t.id === tab)) throw new Error('Nieznana zakładka.');
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_panel_tab', {
    p_student: studentId.parse(id),
    p_tab: tab,
    p_visible: visible === true,
  });
  if (error) throw new Error('Nie udało się zmienić widoczności.');
  revalidatePath(`/admin/uczniowie/${id}`);
}
