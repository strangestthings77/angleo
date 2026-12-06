'use client';

import { useState } from 'react';
import type { Word } from '@/lib/auth';
import { ALL, categoryOptions, inCategory } from '@/lib/word-categories';
import { CategoryFilter } from './CategoryFilter';
import { WordCard } from './WordCard';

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

/** "Moje słówka": tiles with the translation blurred until hover / tap, filtered by chips. */
export function WordBoard({ words }: { words: Word[] }) {
  const options = categoryOptions(words);
  const [category, setCategory] = useState(ALL);
  // A category can disappear (word deleted) while selected — fall back to all.
  const key = options.some((o) => o.key === category) ? category : ALL;
  const shown = inCategory(words, key);

  return (
    <div className="flex flex-col gap-6">
      {options.length > 0 && (
        <CategoryFilter options={options} value={key} onChange={setCategory} />
      )}
      {/* Re-keying replays the entrance when the filter changes. */}
      <ul key={key} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((word, i) => (
          <li key={word.id} className={`animate-pop ${STAGGER[Math.min(i, STAGGER.length - 1)]}`}>
            <WordCard word={word} />
          </li>
        ))}
      </ul>
    </div>
  );
}
