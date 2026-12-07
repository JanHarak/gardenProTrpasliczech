"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

/**
 * WAI-ARIA tabs (automatic activation): ←/→, Home, End move between tabs.
 * Panels are server-rendered and only hidden, so content is in the HTML.
 */
export function CropTabs({ tabs, label }: { tabs: { id: string; label: ReactNode; content: ReactNode }[]; label: string }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = tabs.length;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (active + 1) % n;
    else if (e.key === "ArrowLeft") next = (active - 1 + n) % n;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label={label} onKeyDown={onKey} className="-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1">
        {tabs.map((t, i) => {
          const on = i === active;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-controls={`${base}-panel-${t.id}`}
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(i)}
              className={`min-h-[46px] shrink-0 cursor-pointer border-0 bg-transparent px-4 text-[15px] whitespace-nowrap ${on ? "font-bold text-primary-dark shadow-[inset_0_-3px_0_var(--color-primary)]" : "font-medium text-ink-soft"}`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {tabs.map((t, i) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${base}-panel-${t.id}`}
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={i !== active}
          tabIndex={0}
          className="flex flex-col gap-4 rounded-[6px]"
        >
          {t.content}
        </div>
      ))}
    </div>
  );
}
