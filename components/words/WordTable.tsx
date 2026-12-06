'use client';

import { useRef, useState, useTransition } from 'react';
import { CheckIcon, CloseIcon } from '@/components/ui/Icon';
import { deleteWord, updateWordField, type WordField } from '@/lib/admin-actions';
import type { Word } from '@/lib/auth';
import { formatAdded } from '@/lib/word-categories';

/** The student's own rating from Nauka, as Nicole sees it. */
const STATUS_LABEL = { known: 'Umie', repeat: 'Do powtórki', easy: 'Za łatwe' } as const;

const COLUMNS: { field: WordField; label: string; className: string; required?: boolean }[] = [
  { field: 'term', label: 'Angielski', className: 'font-medium text-foreground', required: true },
  { field: 'translation', label: 'Polski', className: 'text-accent', required: true },
  {
    field: 'example',
    label: 'Przykład',
    className: 'col-span-2 text-foreground-muted italic lg:col-span-1',
  },
  { field: 'category', label: 'Kategoria', className: 'text-foreground-muted' },
];

// Text until hovered or focused — then it shows it's a field.
const cell =
  'w-full min-w-0 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm transition-colors duration-150 outline-none placeholder:text-foreground-muted/50 hover:border-border focus:border-foreground/40 focus:bg-background aria-invalid:border-danger/60';

const grid =
  'grid grid-cols-2 gap-x-2 gap-y-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,0.8fr)_auto] lg:items-center';

/**
 * The admin's word list for one student, editable in place: click a field, type, Enter or leave
 * the field saves (Escape undoes). Each field saves on its own; the student's rating stays.
 * Category suggestions come from AddWordForm's `word-categories` datalist on the same page.
 */
export function WordTable({ words, studentId }: { words: Word[]; studentId: string }) {
  return (
    <div className="overflow-hidden rounded-3xl border border-border bg-surface">
      <div
        aria-hidden
        className={`${grid} hidden border-b border-border px-5 py-3 text-xs tracking-eyebrow text-foreground-muted uppercase lg:grid`}
      >
        {COLUMNS.map((c) => (
          <span key={c.field} className="px-2">
            {c.label}
          </span>
        ))}
        <span className="w-44" />
      </div>
      <ul className="divide-y divide-border">
        {words.map((word) => (
          <WordRow key={word.id} word={word} studentId={studentId} />
        ))}
      </ul>
    </div>
  );
}

function WordRow({ word, studentId }: { word: Word; studentId: string }) {
  const initial: Record<WordField, string> = {
    term: word.term,
    translation: word.translation,
    example: word.example ?? '',
    category: word.category ?? '',
  };
  // Last saved value per field — a blur without a change doesn't save again.
  const saved = useRef(initial);
  const [state, setState] = useState<{
    field?: WordField;
    status?: 'saved' | 'error';
    message?: string;
  }>({});
  const [pending, startTransition] = useTransition();

  function save(field: WordField, input: HTMLInputElement) {
    const value = input.value.trim();
    if (value === saved.current[field]) return;
    if (!value && COLUMNS.find((c) => c.field === field)?.required) {
      input.value = saved.current[field];
      setState({ field, status: 'error', message: 'To pole nie może być puste.' });
      return;
    }
    startTransition(async () => {
      const result = await updateWordField(studentId, word.id, field, value);
      if (result.error) {
        setState({ field, status: 'error', message: result.error });
        return;
      }
      saved.current[field] = value;
      input.value = value;
      setState({ field, status: 'saved' });
    });
  }

  function remove() {
    if (!window.confirm(`Usunąć „${word.term}”?`)) return;
    startTransition(() => deleteWord(word.id, studentId));
  }

  const meta = [formatAdded(word.addedAt), word.status && STATUS_LABEL[word.status]]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className={`${grid} px-3 py-3 lg:px-5 lg:py-2 ${pending ? 'opacity-70' : ''}`}>
      {COLUMNS.map((c) => (
        <input
          key={c.field}
          defaultValue={initial[c.field]}
          aria-label={`${c.label}: ${word.term}`}
          aria-invalid={state.field === c.field && state.status === 'error'}
          placeholder={c.required ? undefined : c.label}
          list={c.field === 'category' ? 'word-categories' : undefined}
          maxLength={{ term: 120, translation: 200, example: 300, category: 60 }[c.field]}
          autoComplete="off"
          onBlur={(e) => save(c.field, e.currentTarget)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') {
              e.currentTarget.value = saved.current[c.field];
              e.currentTarget.blur();
            }
          }}
          className={`${cell} ${c.className}`}
        />
      ))}
      <div className="flex items-center justify-end gap-2 lg:w-44">
        <span className="truncate text-xs text-foreground-muted" aria-live="polite">
          {state.status === 'saved' ? (
            <span className="inline-flex animate-fade items-center gap-1 text-accent">
              <CheckIcon size={12} /> Zapisano
            </span>
          ) : (
            meta
          )}
        </span>
        <button
          type="button"
          onClick={remove}
          aria-label={`Usuń „${word.term}”`}
          title="Usuń"
          className="grid size-8 shrink-0 place-items-center rounded-full text-foreground-muted transition-[background-color,color,scale] duration-150 hover:bg-surface-muted hover:text-foreground active:scale-97"
        >
          <CloseIcon size={14} />
        </button>
      </div>
      {state.status === 'error' && (
        <p role="alert" className="col-span-full px-2 text-xs text-danger">
          {state.message}
        </p>
      )}
    </li>
  );
}
