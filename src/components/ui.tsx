import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";
import { TYPE_STYLES } from "@/lib/labels";
import type { JournalType, TaskType } from "@/lib/types";

/**
 * Shared presentational components (server-safe, no client state).
 * Interactive controls (Switch, Segmented, Sheet, TaskCheck) live in ui-client.tsx.
 */

/** Page wrapper: full width next to the side menu (no max width, no centring); `wide` kept for callers. */
export function Page({ children, className = "" }: { children: ReactNode; wide?: boolean; className?: string }) {
  return (
    <div className={`flex w-full flex-col gap-6 px-[clamp(16px,3vw,40px)] pt-5 pb-8 sm:pt-8 ${className}`}>
      {children}
    </div>
  );
}

/** Header: eyebrow (date · svátek), h1, optional actions on the right. */
export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="page-title">{title}</h1>
        {description ? <p className="m-0 max-w-[68ch] text-[15px] text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </header>
  );
}

export function Card({
  title,
  titleId,
  action,
  children,
  className = "",
  as: Tag = "section",
}: {
  title?: ReactNode;
  titleId?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return (
    <Tag aria-labelledby={title && titleId ? titleId : undefined} className={`card flex flex-col gap-3.5 ${className}`}>
      {title || action ? (
        <div className="flex items-center justify-between gap-3">
          {title ? (
            <h2 id={titleId} className="card-title">
              {title}
            </h2>
          ) : (
            <span />
          )}
          {action}
        </div>
      ) : null}
      {children}
    </Tag>
  );
}

/** Small text link used in card headers ("Celý kalendář", "Všechny") */
export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center text-sm font-semibold no-underline">
      {children}
    </Link>
  );
}

export function TypeBadge({ type, className = "" }: { type: TaskType | JournalType; className?: string }) {
  const s = TYPE_STYLES[type];
  return (
    <span className={`badge ${className}`} style={{ background: s.bg, color: s.fg }}>
      {s.label}
    </span>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "primary" | "warning" | "danger" | "frost" }) {
  const styles = {
    neutral: { background: "var(--color-segment)", color: "var(--color-ink-soft)" },
    primary: { background: "var(--color-primary-tint)", color: "var(--color-primary-dark)" },
    warning: { background: "var(--color-warning-bg)", color: "var(--color-warning-text)" },
    danger: { background: "var(--color-warning-bg)", color: "var(--color-danger)" },
    frost: { background: "var(--type-care-bg)", color: "var(--color-frost)" },
  }[tone];
  return (
    <span className="badge" style={styles}>
      {children}
    </span>
  );
}

/** Orange warning bar (mráz, sucho, bouřka) – role="alert" */
export function AlertBar({ title, children, compact = false }: { title: ReactNode; children?: ReactNode; compact?: boolean }) {
  return (
    <div role="alert" className={`flex items-start gap-3.5 rounded-[14px] border border-warning-border bg-warning-bg ${compact ? "px-3.5 py-3" : "px-[18px] py-4"}`}>
      <Icon name="warning" size={compact ? 20 : 22} className="mt-px shrink-0 text-warning-text" />
      <div className="flex flex-col gap-0.5 text-warning-text">
        <strong className="text-[15px]">{title}</strong>
        {children ? <span className="text-sm leading-snug">{children}</span> : null}
      </div>
    </div>
  );
}

export function EmptyState({ icon = "leaf", title, children, action }: { icon?: IconName; title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary">
        <Icon name={icon} size={24} />
      </span>
      <h2 className="m-0 text-[17px] font-bold">{title}</h2>
      {children ? <p className="m-0 max-w-[46ch] text-sm text-muted">{children}</p> : null}
      {action}
    </div>
  );
}

/** Progress bar (Doporučeno na dnes: "2 z 6 hotovo") */
export function Progress({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-[3px] bg-segment">
      <div className="h-full rounded-[3px] bg-primary transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  );
}

/**
 * 12-month mini calendar with two bars (výsev / sklizeň); current month outlined.
 */
export function MonthBars({ sow, harvest, current, compact = false }: { sow: number[]; harvest: number[]; current: number; compact?: boolean }) {
  const letters = ["L", "Ú", "B", "D", "K", "Č", "Č", "S", "Z", "Ř", "L", "P"];
  return (
    <div className="flex flex-col gap-1" aria-label={`Výsev: ${sow.join(", ") || "–"}. Sklizeň: ${harvest.join(", ") || "–"}.`} role="img">
      <div className="grid grid-cols-12 gap-[3px]">
        {letters.map((l, i) => (
          <span key={`s${i}`} className={`${compact ? "h-1.5" : "h-2"} rounded-sm ${current === i + 1 ? "outline-2 outline-offset-1 outline-ink" : ""}`} style={{ background: sow.includes(i + 1) ? "var(--type-sow-fg)" : "var(--color-segment)" }} />
        ))}
      </div>
      <div className="grid grid-cols-12 gap-[3px]">
        {letters.map((l, i) => (
          <span key={`h${i}`} className={`${compact ? "h-1.5" : "h-2"} rounded-sm ${current === i + 1 ? "outline-2 outline-offset-1 outline-ink" : ""}`} style={{ background: harvest.includes(i + 1) ? "var(--type-harvest-fg)" : "var(--color-segment)" }} />
        ))}
      </div>
      {!compact ? (
        <div className="grid grid-cols-12 gap-[3px] text-center text-[10px] font-semibold text-muted" aria-hidden="true">
          {letters.map((l, i) => (
            <span key={i} className={current === i + 1 ? "font-extrabold text-ink" : ""}>
              {l}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Legend dot + label */
export function LegendDot({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 text-[13px] text-muted">
      <span className="size-2 rounded-full" style={{ background: color }} />
      {children}
    </span>
  );
}

/** Crop icon tile (48 px rounded square) */
export function CropTile({ icon, size = 48 }: { icon: IconName; size?: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary-dark" style={{ width: size, height: size }}>
      <Icon name={icon} size={Math.round(size * 0.54)} strokeWidth={1.8} />
    </span>
  );
}

export function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="m-0 text-[19px] font-bold tracking-[-0.01em]">
      {children}
    </h2>
  );
}
