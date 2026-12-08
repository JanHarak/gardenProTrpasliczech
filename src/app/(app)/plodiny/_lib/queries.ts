import "server-only";

import { cache } from "react";
import type { AppContext } from "@/lib/app-context";
import { todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { AppCategory } from "@/lib/types";
import type { CatalogSort } from "./filters";

export type CatalogCrop = {
  crop_pk: number;
  slug: string;
  name: string;
  latin_name: string | null;
  category: AppCategory;
  difficulty: "easy" | "medium" | "hard" | null;
  icon: string;
  site: string | null;
  sow: number[];
  harvest: number[];
  is_common: boolean;
};

const COLUMNS = "crop_pk, slug, name, latin_name, category, difficulty, icon, site, sow_months, harvest_months, is_common";

/**
 * The whole catalog with light columns (a few hundred rows). Loaded once per
 * request and filtered in JS, so search can ignore diacritics ("cesnek" finds
 * "Česnek") and common crops can be sorted first.
 */
export const loadCatalog = cache(async (): Promise<CatalogCrop[]> => {
  const supabase = await createClient();
  const out: CatalogCrop[] = [];
  const CHUNK = 1000;
  for (let from = 0; from < 10_000; from += CHUNK) {
    const { data, error } = await supabase.from("crops").select(COLUMNS).order("crop_pk").range(from, from + CHUNK - 1);
    if (error) throw new Error(`Katalog plodin se nepodařilo načíst: ${error.message}`);
    for (const c of data ?? []) {
      if (c.crop_pk == null || !c.name) continue;
      out.push({
        crop_pk: c.crop_pk,
        slug: c.slug ?? `plodina-${c.crop_pk}`,
        name: c.name,
        latin_name: c.latin_name,
        category: c.category ?? "vegetable",
        difficulty: c.difficulty,
        icon: c.icon ?? "leaf",
        site: c.site,
        sow: c.sow_months ?? [],
        harvest: c.harvest_months ?? [],
        is_common: !!c.is_common,
      });
    }
    if (!data || data.length < CHUNK) break;
  }
  return out;
});

/** Lowercase, without diacritics, for search. */
export function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("cs-CZ");
}

const collator = new Intl.Collator("cs-CZ");

const DIFFICULTY_ORDER: Record<string, number> = { easy: 0, medium: 1, hard: 2 };
const difficultyRank = (d: CatalogCrop["difficulty"]) => (d ? DIFFICULTY_ORDER[d] ?? 3 : 3);

/**
 * Orders the catalog by the chosen mode. "doporucene" (default): common crops
 * first, then crops with known dates, then A–Z. "nazev": A–Z. "obtiznost":
 * easy → hard, then A–Z. Czech collation throughout.
 */
export function sortCatalog(list: CatalogCrop[], sort: CatalogSort = "doporucene"): CatalogCrop[] {
  const byName = (a: CatalogCrop, b: CatalogCrop) => collator.compare(a.name, b.name);
  if (sort === "nazev") return [...list].sort(byName);
  if (sort === "obtiznost") return [...list].sort((a, b) => difficultyRank(a.difficulty) - difficultyRank(b.difficulty) || byName(a, b));
  return [...list].sort(
    (a, b) =>
      Number(b.is_common) - Number(a.is_common) ||
      Number(b.sow.length + b.harvest.length > 0) - Number(a.sow.length + a.harvest.length > 0) ||
      byName(a, b),
  );
}

export type UserCropState = {
  favorites: Set<number>;
  growing: Set<number>;
  /** crop_pk → names of beds where it is planted this year in the selected garden */
  inGarden: Map<number, string[]>;
};

/** Favorites, "pěstuji" and this year's plantings in the selected garden. */
export const loadUserCropState = cache(async (ctx: AppContext): Promise<UserCropState> => {
  const supabase = await createClient();
  const year = Number(todayISO().slice(0, 4));
  const [{ data: uc }, { data: items }] = await Promise.all([
    supabase.from("user_crops").select("crop_pk, favorite, growing").eq("user_id", ctx.userId),
    ctx.garden ? supabase.from("garden_items").select("id, name").eq("garden_id", ctx.garden.id) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  const itemName = new Map((items ?? []).map((i) => [i.id, i.name]));
  const inGarden = new Map<number, string[]>();
  if (itemName.size) {
    const { data: plantings } = await supabase
      .from("plantings")
      .select("crop_pk, garden_item_id")
      .in("garden_item_id", [...itemName.keys()])
      .eq("year", year);
    for (const p of plantings ?? []) {
      const name = itemName.get(p.garden_item_id);
      if (!name) continue;
      const list = inGarden.get(p.crop_pk) ?? [];
      if (!list.includes(name)) list.push(name);
      inGarden.set(p.crop_pk, list);
    }
  }
  return {
    favorites: new Set((uc ?? []).filter((r) => r.favorite).map((r) => r.crop_pk)),
    growing: new Set((uc ?? []).filter((r) => r.growing).map((r) => r.crop_pk)),
    inGarden,
  };
});
