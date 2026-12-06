'use client';

import { useId, useRef, useState, useSyncExternalStore } from 'react';

export type Tab = {
  id: string;
  label: string;
  badge?: number;
  /** One short line under the label saying what the tab is for ("fiszki: polski → angielski"). */
  hint?: string;
  content: React.ReactNode;
};

const subscribeHash = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

/**
 * Accessible tabs (WAI-ARIA): ←/→/Home/End move between tabs, the active one is kept in the
 * URL hash (#slowka) so a refresh or shared link opens the same tab.
 */
export function Tabs({
  tabs,
  label,
  aside,
}: {
  tabs: Tab[];
  label: string;
  /** Shown beside the tab row (wraps under it on narrow screens). */
  aside?: React.ReactNode;
}) {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash.slice(1),
    () => '',
  );
  const [picked, setPicked] = useState<string | null>(null);
  const active = picked ?? (tabs.some((t) => t.id === hash) ? hash : tabs[0]?.id);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const base = useId();
  const hinted = tabs.some((tab) => tab.hint);

  function select(id: string, focus = false) {
    setPicked(id);
    window.history.replaceState(null, '', `#${id}`);
    if (focus) refs.current[id]?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    const last = tabs.length - 1;
    const next =
      e.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : e.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    select(tabs[next].id, true);
  }

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5">
        <div
          role="tablist"
          aria-label={label}
          className={`flex max-w-full gap-1 overflow-x-auto border border-border bg-surface p-1 ${
            hinted ? 'w-full rounded-3xl sm:w-auto' : 'rounded-full'
          }`}
        >
          {tabs.map((tab, i) => {
            const selected = tab.id === active;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  refs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`${base}-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => select(tab.id)}
                onKeyDown={(e) => onKeyDown(e, i)}
                className={`inline-flex text-sm font-medium transition-[background-color,color] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  hinted
                    ? 'min-w-0 flex-1 flex-col items-start justify-center gap-0.5 rounded-2xl px-3 py-2.5 text-left sm:flex-none sm:px-5'
                    : 'h-10 shrink-0 items-center gap-2 rounded-full px-5 whitespace-nowrap'
                } ${
                  selected
                    ? 'bg-foreground text-background'
                    : 'text-foreground-muted hover:text-foreground'
                }`}
              >
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  {tab.label}
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-full px-1.5 text-xs tabular-nums ${selected ? 'bg-background/15' : 'bg-surface-muted'}`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </span>
                {tab.hint && (
                  <span
                    className={`text-xs font-normal ${selected ? 'text-background/70' : 'text-foreground-muted'}`}
                  >
                    {tab.hint}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {aside}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${base}-panel-${tab.id}`}
          aria-labelledby={`${base}-tab-${tab.id}`}
          hidden={tab.id !== active}
          tabIndex={0}
          className="animate-fade focus-visible:outline-none"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
