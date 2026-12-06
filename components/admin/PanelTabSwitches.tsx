'use client';

import { useOptimistic, useTransition } from 'react';
import { setPanelTab } from '@/lib/admin-actions';
import { PANEL_TABS, type PanelTab, type PanelTabs } from '@/lib/student-area';

/** On the admin student page: which /panel tabs this student sees. Flips instantly, saves behind. */
export function PanelTabSwitches({ studentId, panel }: { studentId: string; panel: PanelTabs }) {
  const [shown, setShown] = useOptimistic(panel, (current, [tab, on]: [PanelTab, boolean]) => ({
    ...current,
    [tab]: on,
  }));
  const [, startTransition] = useTransition();

  function flip(tab: PanelTab) {
    const on = !shown[tab];
    startTransition(async () => {
      setShown([tab, on]);
      await setPanelTab(studentId, tab, on);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="text-xs tracking-eyebrow text-foreground-muted uppercase">Uczeń widzi</span>
      <div className="flex flex-wrap gap-2">
        {PANEL_TABS.map((tab) => {
          const on = shown[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              role="switch"
              aria-checked={on}
              onClick={() => flip(tab.id)}
              className={`inline-flex h-9 items-center gap-2 rounded-full border pr-3 pl-1.5 text-sm transition-[background-color,border-color,color,scale] duration-150 active:scale-97 ${
                on
                  ? 'border-accent/40 bg-accent/10 text-foreground'
                  : 'border-border bg-surface text-foreground-muted hover:border-foreground/40'
              }`}
            >
              <span
                aria-hidden
                className={`relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 ${
                  on ? 'bg-accent' : 'bg-border'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-surface shadow-card transition-transform duration-200 ease-out-soft ${
                    on ? 'translate-x-4' : ''
                  }`}
                />
              </span>
              {tab.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
