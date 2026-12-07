"use client";

import { useSyncExternalStore, useTransition } from "react";
import { setTheme, type ThemeChoice } from "@/app/actions/theme";

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Světlý" },
  { value: "dark", label: "Tmavý" },
  { value: "system", label: "Podle systému" },
];

function readChoice(): ThemeChoice {
  const t = document.documentElement.dataset.theme;
  return t === "light" || t === "dark" ? t : "system";
}

/** Instant switch before the server round trip (outside the component: touches a global). */
function applyTheme(value: ThemeChoice) {
  const root = document.documentElement;
  if (value === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", value);
  // Cookie right away, so a navigation that cancels the server action still keeps the choice
  document.cookie =
    value === "system" ? "zc-theme=; path=/; max-age=0; samesite=lax" : `zc-theme=${value}; path=/; max-age=31536000; samesite=lax`;
}

/** Re-render every toggle on the page when data-theme changes. */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function ThemeIcon({ value }: { value: ThemeChoice }) {
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (value === "light")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    );
  if (value === "dark")
    return (
      <svg {...common}>
        <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
      </svg>
    );
  return (
    <svg {...common}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}

/**
 * Světlý / Tmavý / Podle systému. Applies instantly on <html data-theme>,
 * then persists (cookie + preferences when signed in).
 * `compact` shows icons only (headers); otherwise icons with labels.
 */
export function ThemeToggle({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  // Source of truth is <html data-theme> (set by the root layout from the cookie)
  const choice = useSyncExternalStore(subscribe, readChoice, () => "system" as ThemeChoice);
  const [, startTransition] = useTransition();

  function pick(value: ThemeChoice) {
    applyTheme(value);
    startTransition(() => setTheme(value));
  }

  return (
    <div role="group" aria-label="Barevný motiv" className={`inline-flex rounded-[10px] border border-border bg-surface p-0.5 ${className}`}>
      {OPTIONS.map((o) => {
        const active = choice === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            aria-label={compact ? `Motiv: ${o.label}` : undefined}
            title={o.label}
            onClick={() => pick(o.value)}
            className={`inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-[8px] px-2 text-[13px] font-semibold ${
              active ? "bg-primary-tint text-primary-dark" : "text-muted hover:text-ink"
            }`}
          >
            <ThemeIcon value={o.value} />
            {compact ? null : <span>{o.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
