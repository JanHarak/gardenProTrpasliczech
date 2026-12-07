import { capitalize, formatNumber, formatShort, MONTHS, monthGrid, plural } from "@/lib/dates";
import { PrintButton } from "./PrintButton";

export type PrevYear = { date: string; weather: string | null; text: string } | null;
export type HarvestRow = { name: string; kg: number };

/** "Před rokem" – green card (desktop aside, and on top of the timeline on mobile). */
export function PrevYearCard({ prev, compact = false, headingId }: { prev: PrevYear; compact?: boolean; headingId: string }) {
  if (!prev) return null;
  return (
    <section aria-labelledby={headingId} className={`flex flex-col gap-2 bg-[var(--color-tip-bg)] text-[var(--color-tip-text)] ${compact ? "rounded-[14px] p-3.5" : "rounded-2xl p-[18px]"}`}>
      <h2 id={headingId} className="m-0 text-[13px] font-bold tracking-[0.06em] text-[var(--color-tip-label)] uppercase">
        Před rokem{compact && prev.weather ? ` · ${prev.weather}` : ""}
      </h2>
      {!compact ? (
        <span className="text-sm font-semibold text-[var(--color-tip-label)]">
          {formatShort(prev.date)}
          {prev.weather ? ` · ${prev.weather}` : ""}
        </span>
      ) : null}
      <p className={`m-0 font-semibold leading-[1.45] text-white ${compact ? "text-[15px]" : "text-base"}`}>{prev.text.length > 220 ? `${prev.text.slice(0, 220)}…` : prev.text}</p>
    </section>
  );
}

export function ActivityCard({ today, activeDays }: { today: string; activeDays: Set<string> }) {
  const [y, m] = today.split("-").map(Number);
  const cells = monthGrid(y, m).flat();
  const n = [...activeDays].filter((d) => d.startsWith(today.slice(0, 7))).length;
  return (
    <section aria-labelledby="act-h" className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-[18px]">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="act-h" className="m-0 text-base font-bold">
          {capitalize(MONTHS[m - 1])}
        </h2>
        <span className="text-[13px] text-muted">
          {n} {plural(n, "den", "dny", "dní")} se zápisem
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1" role="list" aria-label={`Dny se zápisem v měsíci ${MONTHS[m - 1]}`}>
        {cells.map((iso, i) => {
          if (!iso) return <span key={i} aria-hidden="true" />;
          const active = activeDays.has(iso);
          const isToday = iso === today;
          const day = Number(iso.slice(8));
          return (
            <span
              key={iso}
              role="listitem"
              aria-label={`${day}.${active ? " – se zápisem" : ""}${isToday ? " (dnes)" : ""}`}
              className={`flex aspect-square items-center justify-center rounded-[7px] text-[11px] font-semibold ${active ? "bg-primary text-on-primary" : "bg-segment text-muted"} ${isToday ? "outline-2 outline-ink" : ""}`}
            >
              {day}
            </span>
          );
        })}
      </div>
    </section>
  );
}

export function HarvestCard({ year, rows }: { year: string; rows: HarvestRow[] }) {
  const total = rows.reduce((s, r) => s + r.kg, 0);
  const max = rows[0]?.kg ?? 1;
  return (
    <section aria-labelledby="harv-h" className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-[18px]">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="harv-h" className="m-0 text-base font-bold">
          Sklizeň {year}
        </h2>
        <span className="text-[13px] font-bold text-primary">{formatNumber(total, 1)} kg</span>
      </div>
      {rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">Zatím žádná zapsaná sklizeň. U zápisu typu Sklizeň vyplňte kilogramy.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {rows.slice(0, 10).map((r) => (
            <li key={r.name} className="grid grid-cols-[minmax(80px,auto)_minmax(0,1fr)_56px] items-center gap-2.5 text-sm">
              <span className="truncate font-semibold">{r.name}</span>
              <span className="h-2.5 overflow-hidden rounded-[5px] bg-segment" aria-hidden="true">
                <span className="block h-full rounded-[5px] bg-primary" style={{ width: `${Math.max(4, Math.round((r.kg / max) * 100))}%` }} />
              </span>
              <span className="text-right text-muted">{formatNumber(r.kg, 1)} kg</span>
            </li>
          ))}
        </ul>
      )}
      {rows.length > 10 ? <p className="m-0 text-[13px] text-muted">a {rows.length - 10} dalších plodin</p> : null}
    </section>
  );
}

export function JournalAside({ prev, today, activeDays, harvestYear, harvest }: { prev: PrevYear; today: string; activeDays: Set<string>; harvestYear: string; harvest: HarvestRow[] }) {
  return (
    <aside aria-label="Souhrn deníku" className="flex min-w-0 flex-[1_1_280px] flex-col gap-4 print:hidden">
      <div className="hidden min-[600px]:contents">
        <PrevYearCard prev={prev} headingId="ago-h" />
      </div>
      <ActivityCard today={today} activeDays={activeDays} />
      <HarvestCard year={harvestYear} rows={harvest} />
      <PrintButton />
    </aside>
  );
}
