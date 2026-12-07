import type { AppCategory } from "@/lib/types";

/** Catalog filter state, mirrored in the URL (shareable, back button works). */
export type CatalogFilters = {
  q: string;
  cat: AppCategory | null;
  sowNow: boolean;
  harvestNow: boolean;
  easy: boolean;
  mine: boolean;
  favorites: boolean;
  limit: number;
};

export const PAGE_SIZE = 24;
export const MAX_LIMIT = 480;

export const CATEGORY_SLUGS: Record<AppCategory, string> = { vegetable: "zelenina", fruit: "ovoce", herb: "bylinky", flower: "kvetiny" };
const SLUG_TO_CAT = Object.fromEntries(Object.entries(CATEGORY_SLUGS).map(([k, v]) => [v, k])) as Record<string, AppCategory>;

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseFilters(sp: SP): CatalogFilters {
  const limit = Number.parseInt(one(sp.pocet), 10);
  return {
    q: one(sp.q).slice(0, 60),
    cat: SLUG_TO_CAT[one(sp.kategorie)] ?? null,
    sowNow: one(sp.sazet) === "1",
    harvestNow: one(sp.sklizet) === "1",
    easy: one(sp.zacatecnik) === "1",
    mine: one(sp.moje) === "1",
    favorites: one(sp.oblibene) === "1",
    limit: Number.isFinite(limit) && limit > PAGE_SIZE ? Math.min(limit, MAX_LIMIT) : PAGE_SIZE,
  };
}

export function filtersToHref(f: CatalogFilters): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.cat) p.set("kategorie", CATEGORY_SLUGS[f.cat]);
  if (f.sowNow) p.set("sazet", "1");
  if (f.harvestNow) p.set("sklizet", "1");
  if (f.easy) p.set("zacatecnik", "1");
  if (f.mine) p.set("moje", "1");
  if (f.favorites) p.set("oblibene", "1");
  if (f.limit > PAGE_SIZE) p.set("pocet", String(f.limit));
  const s = p.toString();
  return s ? `/plodiny?${s}` : "/plodiny";
}

export function hasActiveFilters(f: CatalogFilters) {
  return !!(f.q.trim() || f.cat || f.sowNow || f.harvestNow || f.easy || f.mine || f.favorites);
}
