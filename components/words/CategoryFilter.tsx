import type { CategoryOption } from '@/lib/word-categories';

const chip =
  'inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm transition-[background-color,border-color,color,scale] duration-200 ease-out active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent';
const idle = 'border-border text-foreground-muted hover:border-foreground/40 hover:text-foreground';
const current = 'border-foreground bg-foreground text-background';

/** Chip row for word categories (same look as the blog's CategoryChips). Single choice. */
export function CategoryFilter({
  options,
  value,
  onChange,
}: {
  options: CategoryOption[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <ul aria-label="Kategorie słówek" className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = option.key === value;
        return (
          <li key={option.key}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.key)}
              className={`${chip} ${active ? current : idle}`}
            >
              {option.label}
              <span className={`tabular-nums ${active ? 'opacity-70' : 'opacity-60'}`}>
                {option.count}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
