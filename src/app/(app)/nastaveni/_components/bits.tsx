"use client";

import type { ReactNode } from "react";

/** Settings card (design: 22 px padding desktop, 16 px mobile, radius 16). */
export function SCard({ id, title, children, danger = false, className = "" }: { id: string; title?: ReactNode; children: ReactNode; danger?: boolean; className?: string }) {
  return (
    <section
      aria-labelledby={title ? id : undefined}
      className={`flex flex-col rounded-2xl border bg-surface p-4 sm:p-[22px] ${danger ? "border-danger/40" : "border-border"} ${className}`}
    >
      {title ? (
        <h2 id={id} className={`m-0 mb-2 text-[17px] font-bold ${danger ? "text-danger" : ""}`}>
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

/** Row with label + hint on the left and a control on the right. */
export function SRow({ label, hint, children, last = false }: { label: ReactNode; hint?: ReactNode; children?: ReactNode; last?: boolean }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 py-3 ${last ? "" : "border-b border-border"}`}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-semibold">{label}</span>
        {hint ? <span className="text-[13px] text-muted">{hint}</span> : null}
      </span>
      {children}
    </div>
  );
}

/** Pill radio group (design: zkušenosti, velikost, čas souhrnu). */
export function PillGroup<T extends string>({
  label,
  value,
  options,
  onChange,
  square = false,
  disabled,
}: {
  label: string;
  value: T | null;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  square?: boolean;
  disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`min-h-11 cursor-pointer border px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${square ? "min-w-[72px] rounded-[10px] font-bold" : "rounded-full"}`}
            style={
              on
                ? { background: "var(--color-primary)", borderColor: "var(--color-primary)", color: "var(--color-on-primary)" }
                : { background: "var(--color-surface)", borderColor: "var(--color-border-strong)", color: "var(--color-ink-soft)" }
            }
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Segmented radio group (design: Vzhled a jednotky). */
export function SegRadio<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold">{label}</span>
      <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-0.5 self-start rounded-xl bg-segment p-1">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={disabled}
              onClick={() => onChange(o.value)}
              className="min-h-10 cursor-pointer rounded-[9px] border-0 px-3.5 text-sm font-bold text-ink disabled:cursor-wait"
              style={on ? { background: "var(--color-surface)", boxShadow: "0 1px 3px rgb(23 37 26 / 0.12)" } : { background: "transparent", color: "var(--color-muted)" }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Small status line under a control: success (green pill) or error (role=alert). */
export function Status({ state }: { state: { ok?: string; error?: string } | null }) {
  if (!state) return null;
  if (state.error)
    return (
      <p role="alert" className="field-error">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <span role="status" className="self-start rounded-full bg-primary-tint px-3.5 py-2 text-sm font-bold text-primary-dark">
        {state.ok}
      </span>
    );
  return null;
}

export const smallBtn =
  "inline-flex min-h-10 cursor-pointer items-center justify-center rounded-[10px] border border-border-strong bg-surface px-3.5 text-sm font-bold text-primary-dark no-underline hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-55";
