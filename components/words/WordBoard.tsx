'use client';

import { useState } from 'react';
import { EyeIcon, EyeOffIcon, GridIcon, ListIcon } from '@/components/ui/Icon';
import type { Word } from '@/lib/auth';
import { ALL, categoryOptions, inCategory } from '@/lib/word-categories';
import { CategoryFilter } from './CategoryFilter';
import { WordCard } from './WordCard';
import { WordList } from './WordList';

// Literal class names so Tailwind generates them.
const STAGGER = [
  'rise-step-0',
  'rise-step-1',
  'rise-step-2',
  'rise-step-3',
  'rise-step-4',
  'rise-step-5',
  'rise-step-6',
  'rise-step-7',
];

type View = 'cards' | 'list';

const VIEWS: { id: View; label: string; Icon: typeof GridIcon }[] = [
  { id: 'list', label: 'Lista', Icon: ListIcon },
  { id: 'cards', label: 'Kafelki', Icon: GridIcon },
];

/**
 * "Moje słówka": tiles or a plain list, translations blurred until hover / tap, filtered by
 * the dropdown. "Pokaż wszystkie" unblurs every translation; a tap then hides just that one.
 */
export function WordBoard({ words }: { words: Word[] }) {
  const options = categoryOptions(words);
  const [category, setCategory] = useState(ALL);
  const [view, setView] = useState<View>('list');
  // Shown = revealAll, except the words tapped since (flipped).
  const [revealAll, setRevealAll] = useState(false);
  const [flipped, setFlipped] = useState<ReadonlySet<Word['id']>>(new Set());

  // A category can disappear (word deleted) while selected — fall back to all.
  const key = options.some((o) => o.key === category) ? category : ALL;
  const shown = inCategory(words, key);

  const isShown = (id: Word['id']) => revealAll !== flipped.has(id);
  const toggle = (id: Word['id']) =>
    setFlipped((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const toggleAll = () => {
    setRevealAll((v) => !v);
    setFlipped(new Set());
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {options.length > 0 && (
          <CategoryFilter options={options} value={key} onChange={setCategory} />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="radiogroup"
            aria-label="Widok"
            className="inline-flex rounded-full border border-border bg-background p-1"
          >
            {VIEWS.map(({ id, label, Icon }) => {
              const on = id === view;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setView(id)}
                  className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm transition-[background-color,color,scale] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-97 ${
                    on
                      ? 'bg-foreground text-background'
                      : 'text-foreground-muted hover:text-foreground'
                  }`}
                >
                  <Icon size={15} />
                  {label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex h-11.5 items-center gap-2 rounded-full border border-border bg-background px-4 text-sm text-foreground transition-[border-color,scale] duration-150 hover:border-foreground/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-97"
          >
            {revealAll ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
            {revealAll ? 'Ukryj tłumaczenia' : 'Pokaż tłumaczenia'}
          </button>
        </div>
      </div>

      {/* Re-keying replays the entrance when the filter or view changes. */}
      {view === 'list' ? (
        <WordList key={key} words={shown} isShown={isShown} onToggle={toggle} />
      ) : (
        <ul key={key} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((word, i) => (
            <li key={word.id} className={`animate-pop ${STAGGER[Math.min(i, STAGGER.length - 1)]}`}>
              <WordCard word={word} shown={isShown(word.id)} onToggle={() => toggle(word.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
