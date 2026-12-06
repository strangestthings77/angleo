'use client';

import { useId } from 'react';
import type { WordLanguage } from '@/lib/admin-actions';

const OPTIONS: { id: WordLanguage; label: string }[] = [
  { id: 'en', label: 'po angielsku' },
  { id: 'pl', label: 'po polsku' },
];

/**
 * Adding words: which language Nicole types in. English → the dictionary suggests Polish;
 * Polish → it suggests English. Words are saved the same way either way (English + Polish).
 */
export function LanguagePicker({
  value,
  onChange,
}: {
  value: WordLanguage;
  onChange: (value: WordLanguage) => void;
}) {
  const labelId = useId();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span id={labelId} className="text-sm font-medium text-foreground">
        Wpisuję
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="inline-flex rounded-full border border-border bg-background p-1"
      >
        {OPTIONS.map((option) => {
          const on = option.id === value;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(option.id)}
              className={`h-9 rounded-full px-4 text-sm transition-[background-color,color,scale] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent active:scale-97 ${
                on ? 'bg-foreground text-background' : 'text-foreground-muted hover:text-foreground'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
