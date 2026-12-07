"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "@/components/icons";

/** Switch 52 × 32 px, role="switch" + aria-checked (design system) */
export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <span className="flex flex-col">
        <span id={`${id}-l`} className="text-[15px] font-semibold">
          {label}
        </span>
        {description ? <span className="text-[13px] text-muted">{description}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-l`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="relative h-8 w-[52px] shrink-0 cursor-pointer rounded-full border-0 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        style={{ background: checked ? "var(--color-primary)" : "var(--color-switch-off)" }}
      >
        <span
          className="absolute top-1 size-6 rounded-full bg-white shadow transition-[left]"
          style={{ left: checked ? 24 : 4 }}
        />
      </button>
    </div>
  );
}

/**
 * Segmented control. variant "soft": grey track, selected white with shadow.
 * variant "solid": green fill for main toggles (2D/3D, Měsíc/Rok).
 */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  variant = "soft",
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; badge?: ReactNode }[];
  label: string;
  variant?: "soft" | "solid";
  size?: "sm" | "md";
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-[12px] bg-segment p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={`flex ${size === "sm" ? "min-h-9 px-3 text-[13px]" : "min-h-10 px-4 text-sm"} cursor-pointer items-center gap-1.5 rounded-[9px] border-0 font-bold transition-colors`}
            style={
              active
                ? variant === "solid"
                  ? { background: "var(--color-primary)", color: "var(--color-on-primary)" }
                  : { background: "var(--color-surface)", color: "var(--color-ink)", boxShadow: "0 1px 3px rgb(0 0 0 / 0.12)" }
                : { background: "transparent", color: "var(--color-muted)" }
            }
          >
            {o.label}
            {o.badge}
          </button>
        );
      })}
    </div>
  );
}

/** Task checkbox square 22 px, radius 7 px; done = green fill + tick */
export function CheckSquare({ done, size = 22 }: { done: boolean; size?: number }) {
  return (
    <span
      className="mt-px flex shrink-0 items-center justify-center border-2"
      style={{
        width: size,
        height: size,
        borderRadius: size >= 24 ? 8 : 7,
        borderColor: done ? "var(--color-primary)" : "var(--color-checkbox)",
        background: done ? "var(--color-primary)" : "var(--color-surface)",
      }}
    >
      {done ? <Icon name="check" size={14} strokeWidth={3.5} className="text-on-primary" /> : null}
    </span>
  );
}

/**
 * Bottom sheet on mobile / centred dialog on desktop, using <dialog>
 * (focus trap, Esc to close, inert background for free).
 */
export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none rounded-t-[20px] border-0 bg-surface p-0 text-ink backdrop:bg-black/40 sm:m-auto sm:max-w-[560px] sm:rounded-[20px]"
    >
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
          <h2 id={id} className="m-0 text-lg font-bold">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Zavřít" className="flex size-11 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-transparent text-ink hover:bg-surface-alt">
            <Icon name="x" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="border-t border-border px-5 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))]">{footer}</div> : null}
      </div>
    </dialog>
  );
}
