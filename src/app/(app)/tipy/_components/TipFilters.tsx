"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { MONTHS } from "@/lib/dates";

export type TipFilterState = { tema: string; mesic: string; moje: boolean; ulozene: boolean; q: string };

function toHref(path: string, f: TipFilterState) {
  const p = new URLSearchParams();
  if (f.tema) p.set("tema", f.tema);
  if (f.mesic) p.set("mesic", f.mesic);
  if (f.moje) p.set("moje", "1");
  if (f.ulozene) p.set("ulozene", "1");
  if (f.q.trim()) p.set("q", f.q.trim());
  const s = p.toString();
  return s ? `${path}?${s}` : path;
}

/** Search box (debounced) for the page header. */
export function TipSearch({ filters }: { filters: TipFilterState }) {
  const router = useRouter();
  const path = usePathname();
  const [q, setQ] = useState(filters.q);
  const [, start] = useTransition();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => start(() => router.replace(toHref(path, { ...filters, q }), { scroll: false })), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  return (
    <form
      role="search"
      action={path}
      method="get"
      onSubmit={(e) => {
        e.preventDefault();
        start(() => router.replace(toHref(path, { ...filters, q }), { scroll: false }));
      }}
      className="min-w-[220px] flex-[0_1_340px]"
    >
      <label className="flex min-h-12 items-center gap-2 rounded-xl border border-border-strong bg-surface px-3.5">
        <Icon name="search" size={18} className="text-muted" />
        <span className="sr-only">Hledat tip</span>
        <input
          type="search"
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Hledat, třeba mšice nebo česnek"
          className="w-full border-0 bg-transparent text-[15px] text-ink outline-none"
        />
      </label>
    </form>
  );
}

/** Topic chips + month select + "Moje plodiny" / "Uložené" toggles. */
export function TipFilters({ filters, topics, hasCrops }: { filters: TipFilterState; topics: { slug: string; label: string }[]; hasCrops: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const [pending, start] = useTransition();
  const go = (patch: Partial<TipFilterState>) => start(() => router.replace(toHref(path, { ...filters, ...patch }), { scroll: false }));

  return (
    <div className="flex flex-col gap-3" aria-busy={pending}>
      <div role="group" aria-label="Témata" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 min-[600px]:flex-wrap">
        <button type="button" className="chip min-h-10 shrink-0" aria-pressed={!filters.tema} onClick={() => go({ tema: "" })}>
          Vše
        </button>
        {topics.map((t) => (
          <button key={t.slug} type="button" className="chip min-h-10 shrink-0" aria-pressed={filters.tema === t.slug} onClick={() => go({ tema: filters.tema === t.slug ? "" : t.slug })}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-border-strong bg-surface px-3 text-sm font-semibold">
          <span>Měsíc</span>
          <select value={filters.mesic} onChange={(e) => go({ mesic: e.target.value })} className="min-h-10 cursor-pointer bg-transparent font-semibold text-ink outline-none">
            <option value="">Všechny</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={String(i + 1)}>
                {m}
              </option>
            ))}
          </select>
        </label>
        {hasCrops ? (
          <button type="button" className="chip min-h-11" aria-pressed={filters.moje} onClick={() => go({ moje: !filters.moje })}>
            <Icon name="sprout" size={16} />
            Moje plodiny
          </button>
        ) : null}
        <button type="button" className="chip min-h-11" aria-pressed={filters.ulozene} onClick={() => go({ ulozene: !filters.ulozene })}>
          <Icon name="bookmark" size={16} />
          Uložené
        </button>
      </div>
    </div>
  );
}
