"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { startNav } from "@/components/shell/nav-progress";
import { CATEGORY_LABELS } from "@/lib/labels";
import type { AppCategory } from "@/lib/types";
import { filtersToHref, SORT_LABELS, SORTS, type CatalogFilters, type CatalogSort } from "../_lib/filters";

function useCatalogNav(filters: CatalogFilters) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = (patch: Partial<CatalogFilters>, replace = false) => {
    // any filter change resets "load more"
    const href = filtersToHref({ ...filters, limit: 0, ...patch });
    startNav(); // show the top progress bar while the next render streams in
    startTransition(() => {
      if (replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    });
  };
  return { go, pending };
}

/** Search field in the page header (Czech or Latin name), debounced. */
export function CatalogSearch({ filters }: { filters: CatalogFilters }) {
  const { go, pending } = useCatalogNav(filters);
  const [value, setValue] = useState(filters.q);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(filters.q);

  // keep in sync when the URL changes from elsewhere (back button, reset)
  useEffect(() => {
    if (filters.q !== last.current) {
      last.current = filters.q;
      setValue(filters.q);
    }
  }, [filters.q]);

  const onChange = (v: string) => {
    setValue(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      last.current = v;
      go({ q: v }, true);
    }, 300);
  };

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (timer.current) clearTimeout(timer.current);
        last.current = value;
        go({ q: value });
      }}
      className="flex min-w-[220px] flex-[0_1_340px]"
    >
      <label className="flex min-h-12 w-full items-center gap-2 rounded-xl border border-border-strong bg-surface px-3.5 focus-within:outline-3 focus-within:outline-primary">
        <Icon name="search" size={18} className={pending ? "animate-pulse text-primary" : "text-muted"} />
        <span className="sr-only">Hledat plodinu</span>
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Hledat, třeba česnek nebo Allium"
          autoComplete="off"
          className="w-full border-0 bg-transparent text-[15px] text-ink outline-none"
        />
      </label>
    </form>
  );
}

/** "Sázet teď" / "Sklízet teď" pills inside the green "Teď v …" banner. */
export function NowToggles({ filters }: { filters: CatalogFilters }) {
  const { go, pending } = useCatalogNav(filters);
  const pill = (on: boolean) =>
    `min-h-11 cursor-pointer rounded-full border border-white px-3.5 text-sm font-bold ${on ? "bg-white text-primary-dark" : "bg-transparent text-white"}`;
  return (
    <div className="flex flex-wrap gap-2" aria-busy={pending}>
      <button type="button" aria-pressed={filters.sowNow} onClick={() => go({ sowNow: !filters.sowNow })} className={pill(filters.sowNow)}>
        Sázet teď
      </button>
      <button type="button" aria-pressed={filters.harvestNow} onClick={() => go({ harvestNow: !filters.harvestNow })} className={pill(filters.harvestNow)}>
        Sklízet teď
      </button>
    </div>
  );
}

const CATS: (AppCategory | null)[] = [null, "vegetable", "fruit", "herb", "flower"];

/** Category pills + "Pro začátečníky", "Jen v mé zahradě", "Oblíbené". */
export function FilterBar({ filters }: { filters: CatalogFilters }) {
  const { go, pending } = useCatalogNav(filters);
  const toggle = (on: boolean) =>
    `min-h-11 cursor-pointer rounded-[10px] border px-3.5 text-sm font-semibold text-ink ${on ? "border-primary bg-primary-tint" : "border-border-strong bg-surface"}`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3" aria-busy={pending}>
      <div role="group" aria-label="Kategorie" className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 sm:flex-wrap">
        {CATS.map((c) => {
          const on = filters.cat === c;
          return (
            <button
              key={c ?? "all"}
              type="button"
              aria-pressed={on}
              onClick={() => go({ cat: c })}
              className={`min-h-11 shrink-0 cursor-pointer rounded-full border px-3.5 text-sm font-semibold ${on ? "border-ink bg-ink text-background" : "border-border-strong bg-surface text-ink-soft"}`}
            >
              {c ? CATEGORY_LABELS[c] : "Vše"}
            </button>
          );
        })}
      </div>
      <div role="group" aria-label="Další filtry" className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={filters.easy} onClick={() => go({ easy: !filters.easy })} className={toggle(filters.easy)}>
          Pro začátečníky
        </button>
        <button type="button" aria-pressed={filters.mine} onClick={() => go({ mine: !filters.mine })} className={toggle(filters.mine)}>
          Jen v mé zahradě
        </button>
        <button type="button" aria-pressed={filters.favorites} onClick={() => go({ favorites: !filters.favorites })} className={toggle(filters.favorites)}>
          <span className="inline-flex items-center gap-1.5">
            <Icon name="heart" size={16} className="text-primary" fill={filters.favorites ? "currentColor" : "none"} />
            Oblíbené
          </span>
        </button>
      </div>
    </div>
  );
}

/** Sort dropdown (Doporučené / Název / Obtížnost). */
export function SortControl({ filters }: { filters: CatalogFilters }) {
  const { go, pending } = useCatalogNav(filters);
  return (
    <label className="flex items-center gap-1.5 font-semibold text-ink-soft" aria-busy={pending}>
      Řadit:
      <select
        value={filters.sort}
        onChange={(e) => go({ sort: e.target.value as CatalogSort })}
        className="min-h-9 cursor-pointer rounded-lg border border-border-strong bg-surface px-2 py-1 text-[13px] font-semibold text-ink outline-none focus-visible:outline-2 focus-visible:outline-primary"
      >
        {SORTS.map((s) => (
          <option key={s} value={s}>
            {SORT_LABELS[s]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Reset link in the empty state. */
export function ResetFilters({ filters }: { filters: CatalogFilters }) {
  const { go } = useCatalogNav(filters);
  return (
    <button
      type="button"
      className="btn btn-secondary"
      onClick={() => go({ q: "", cat: null, sowNow: false, harvestNow: false, easy: false, mine: false, favorites: false })}
    >
      Zrušit všechny filtry
    </button>
  );
}
