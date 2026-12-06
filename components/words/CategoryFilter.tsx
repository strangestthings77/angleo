'use client';

import { useId } from 'react';
import { ChevronDownIcon } from '@/components/ui/Icon';
import { ALL, type CategoryOption } from '@/lib/word-categories';

const GROUPS = [
  { kind: 'status', label: 'Postęp' },
  { kind: 'topic', label: 'Tematy' },
] as const;

/**
 * Which words to practise or list — one dropdown ("Które słówka? Wszystkie słówka (502)"),
 * options grouped into Postęp (Nowe, Do powtórki, Umiem, Za łatwe) and Tematy (Nicole's
 * categories). A dropdown, not chips: chips with category names read like words.
 */
export function CategoryFilter({
  options,
  value,
  onChange,
}: {
  options: CategoryOption[];
  value: string;
  onChange: (key: string) => void;
}) {
  const id = useId();
  const label = (option: CategoryOption) =>
    `${option.key === ALL ? 'Wszystkie słówka' : option.label} (${option.count})`;

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        Które słówka?
      </label>
      <span className="relative w-full sm:w-auto sm:min-w-80">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-12 w-full cursor-pointer appearance-none rounded-xl border border-border bg-background pr-11 pl-4 text-base text-foreground transition-colors duration-200 hover:border-foreground/40 focus:border-foreground focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {GROUPS.map((group) => {
            const items = options.filter((o) => o.kind === group.kind);
            if (items.length === 0) return null;
            return (
              <optgroup key={group.kind} label={group.label}>
                {items.map((option) => (
                  <option key={option.key} value={option.key}>
                    {label(option)}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
        <ChevronDownIcon
          size={18}
          className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-foreground-muted"
        />
      </span>
    </div>
  );
}
