"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Icon, type IconName } from "@/components/icons";

export type DayCard = {
  date: string;
  name: string; // "Po 30."
  title: string; // "Pondělí 30. listopadu"
  icon: IconName;
  label: string;
  hi: string;
  lo: string;
  loBelowZero: boolean;
  rain: string;
  frost: boolean;
  wind: boolean;
  text: string;
};

/** 7-day forecast as a radio group; the selected day's garden advice is announced (aria-live). */
export function DayPicker({ days, compact = false }: { days: DayCard[]; compact?: boolean }) {
  const [sel, setSel] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const d = days[sel];

  function onKey(e: KeyboardEvent, i: number) {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (i + dir + days.length) % days.length;
    setSel(next);
    refs.current[next]?.focus();
  }

  return (
    <div className="flex flex-col gap-3.5">
      {compact ? (
        <div role="radiogroup" aria-label="Den" className="flex flex-col">
          {days.map((x, i) => (
            <button
              key={x.date}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={sel === i}
              tabIndex={sel === i ? 0 : -1}
              onClick={() => setSel(i)}
              onKeyDown={(e) => onKey(e, i)}
              className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-[10px] border-0 px-2 text-left text-ink"
              style={{ background: sel === i ? "var(--color-primary-tint)" : "transparent" }}
            >
              <span className="w-14 text-sm font-bold">{x.name}</span>
              <Icon name={x.icon} size={24} className="text-primary" label={x.label} />
              <span className="flex flex-1 gap-1">
                {x.frost ? <Pill tone="frost">mráz</Pill> : null}
                {x.wind ? <Pill tone="wind">vítr</Pill> : null}
              </span>
              <span className="w-9 text-right text-sm font-bold" style={{ color: x.loBelowZero ? "var(--color-frost)" : "var(--color-muted)" }}>
                {x.lo}°
              </span>
              <span className="w-9 text-right text-[15px] font-extrabold">{x.hi}°</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div role="radiogroup" aria-label="Den" className="grid min-w-[640px] grid-cols-7 gap-2">
            {days.map((x, i) => (
              <button
                key={x.date}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={sel === i}
                tabIndex={sel === i ? 0 : -1}
                onClick={() => setSel(i)}
                onKeyDown={(e) => onKey(e, i)}
                className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[14px] border-2 px-1.5 py-3 text-ink"
                style={{
                  borderColor: sel === i ? "var(--color-primary)" : "var(--color-border)",
                  background: sel === i ? "var(--color-primary-tint)" : "var(--color-surface)",
                }}
              >
                <span className="text-[13px] font-bold text-ink-soft">{x.name}</span>
                <Icon name={x.icon} size={30} strokeWidth={1.8} className="text-primary" label={x.label} />
                <span className="text-[17px] font-extrabold">{x.hi}°</span>
                <span className="text-[13px] font-bold" style={{ color: x.loBelowZero ? "var(--color-frost)" : "var(--color-muted)" }}>
                  {x.lo}°
                </span>
                <span className="text-xs text-muted">{x.rain} mm</span>
                {x.frost ? <Pill tone="frost">mráz</Pill> : null}
                {x.wind ? <Pill tone="wind">vítr</Pill> : null}
              </button>
            ))}
          </div>
        </div>
      )}
      <p aria-live="polite" className="m-0 rounded-xl bg-surface-alt px-3.5 py-3 text-sm leading-normal">
        <strong>{d.title}:</strong> {d.text}
      </p>
    </div>
  );
}

function Pill({ tone, children }: { tone: "frost" | "wind"; children: string }) {
  return (
    <span
      className="rounded-full px-2 py-0.5 text-[11px] font-bold"
      style={tone === "frost" ? { background: "var(--type-care-bg)", color: "var(--color-frost)" } : { background: "var(--color-warning-bg)", color: "var(--color-warning-text)" }}
    >
      {children}
    </span>
  );
}
