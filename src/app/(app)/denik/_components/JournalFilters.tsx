"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Icon } from "@/components/icons";
import { JOURNAL_TYPES, TYPE_STYLES } from "@/lib/labels";
import type { JournalType } from "@/lib/types";
import type { ItemOption } from "./model";

export type FilterState = { typ: JournalType | null; zahon: string | null; plodina: string | null; fotky: boolean; rok: string | null };

export function filterHref(f: FilterState, patch: Partial<FilterState> = {}) {
  const v = { ...f, ...patch };
  const sp = new URLSearchParams();
  if (v.typ) sp.set("typ", v.typ);
  if (v.zahon) sp.set("zahon", v.zahon);
  if (v.plodina) sp.set("plodina", v.plodina);
  if (v.fotky) sp.set("fotky", "1");
  if (v.rok) sp.set("rok", v.rok);
  const s = sp.toString();
  return s ? `/denik?${s}` : "/denik";
}

/** Type chips with counts + "Další filtry" (záhon, plodina, rok, jen s fotkou). Filters live in the URL. */
export function JournalFilters({
  state,
  counts,
  items,
  crops,
  years,
}: {
  state: FilterState;
  counts: Record<JournalType | "all", number>;
  items: ItemOption[];
  crops: { cropPk: number; name: string }[];
  years: string[];
}) {
  const router = useRouter();
  const id = useId();
  const extraActive = [state.zahon, state.plodina, state.rok, state.fotky ? "1" : null].filter(Boolean).length;
  const [open, setOpen] = useState(extraActive > 0);
  const go = (patch: Partial<FilterState>) => router.push(filterHref(state, patch), { scroll: false });

  const chip = (key: JournalType | null, label: string, count: number) => {
    const on = state.typ === key;
    return (
      <Link
        key={key ?? "all"}
        href={filterHref(state, { typ: key })}
        scroll={false}
        aria-current={on ? "page" : undefined}
        className="chip min-h-11 flex-none max-[599px]:min-h-10 max-[599px]:px-3 max-[599px]:text-[13px]"
      >
        {label} <span className="opacity-80">{count}</span>
      </Link>
    );
  };

  return (
    <div className="flex flex-col gap-2.5">
      <nav aria-label="Filtr zápisů podle typu" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 min-[600px]:flex-wrap">
        {chip(null, "Vše", counts.all)}
        {JOURNAL_TYPES.map((t) => chip(t, TYPE_STYLES[t].label, counts[t]))}
        <button
          type="button"
          className="chip min-h-11 flex-none max-[599px]:min-h-10 max-[599px]:px-3 max-[599px]:text-[13px]"
          aria-expanded={open}
          aria-controls={`${id}-more`}
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name="filter" size={16} />
          Další filtry{extraActive ? ` (${extraActive})` : ""}
        </button>
      </nav>
      {open ? (
        <div id={`${id}-more`} className="flex flex-wrap items-end gap-2.5 rounded-2xl border border-border bg-surface p-3.5">
          <label className="flex min-w-[150px] flex-1 flex-col gap-1.5 text-[13px] font-semibold text-ink-soft">
            Záhon
            <select className="input min-h-11" value={state.zahon ?? ""} onChange={(e) => go({ zahon: e.target.value || null })}>
              <option value="">Všechny</option>
              {items.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-[150px] flex-1 flex-col gap-1.5 text-[13px] font-semibold text-ink-soft">
            Plodina
            <select className="input min-h-11" value={state.plodina ?? ""} onChange={(e) => go({ plodina: e.target.value || null })}>
              <option value="">Všechny</option>
              {crops.map((c) => (
                <option key={c.cropPk} value={String(c.cropPk)}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-[110px] flex-col gap-1.5 text-[13px] font-semibold text-ink-soft">
            Rok
            <select className="input min-h-11" value={state.rok ?? ""} onChange={(e) => go({ rok: e.target.value || null })}>
              <option value="">Všechny</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="size-5 accent-[var(--color-primary)]" checked={state.fotky} onChange={(e) => go({ fotky: e.target.checked })} />
            Jen s fotkou
          </label>
          {extraActive ? (
            <Link href={filterHref({ typ: state.typ, zahon: null, plodina: null, fotky: false, rok: null })} scroll={false} className="inline-flex min-h-11 items-center text-sm font-semibold">
              Zrušit filtry
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
