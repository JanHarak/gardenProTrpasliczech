import type { IconName } from "@/components/icons";
import { CATEGORY_LABELS, CROP_ICON_FALLBACK, DIFFICULTY_LABELS } from "@/lib/labels";
import { MONTHS } from "@/lib/dates";
import type { AppCategory, CropStep, GrowthStage } from "@/lib/types";
import type { Json } from "@/lib/supabase/database.types";

/** Crop icons available in src/components/icons.tsx (crop_profiles.icon is free text). */
const CROP_ICONS = new Set<IconName>([
  "leaf", "sprout", "garlic", "carrot", "tomato", "apple", "flower", "herb", "bean", "onion", "cabbage",
  "leek", "potato", "pepper", "cucumber", "pumpkin", "strawberry", "tree",
]);

const CATEGORY_ICON: Record<AppCategory, IconName> = { vegetable: "leaf", fruit: "apple", herb: "herb", flower: "flower" };

export function cropIcon(icon: string | null | undefined, category?: AppCategory | null): IconName {
  if (icon && CROP_ICONS.has(icon as IconName) && icon !== "leaf") return icon as IconName;
  if (category) return CATEGORY_ICON[category];
  return CROP_ICON_FALLBACK;
}

/** Tile tint + ink per category (design: pastel tile behind the icon). */
export const CATEGORY_TINT: Record<AppCategory, { bg: string; fg: string }> = {
  vegetable: { bg: "var(--type-work-bg)", fg: "var(--type-work-fg)" },
  fruit: { bg: "var(--type-harvest-bg)", fg: "var(--type-harvest-fg)" },
  herb: { bg: "var(--type-sow-bg)", fg: "var(--type-sow-fg)" },
  flower: { bg: "var(--type-observe-bg)", fg: "var(--type-observe-fg)" },
};

export function categoryLabel(c: AppCategory | null | undefined) {
  return c ? CATEGORY_LABELS[c] : CATEGORY_LABELS.vegetable;
}

/** "Snadné" / "Střední" / "Náročné" (design uses neuter, matches "pěstování") */
export function difficultyLabel(d: "easy" | "medium" | "hard" | null | undefined): string | null {
  if (!d) return null;
  return { easy: "Snadné", medium: "Střední", hard: "Náročné" }[d] ?? DIFFICULTY_LABELS[d];
}

/** Contiguous runs of months (with Dec→Jan wrap): [10,11] → [[10,11]] ; [11,12,1,2] → [[11,2]] */
export function monthRuns(months: number[] | null | undefined): [number, number][] {
  const set = new Set((months ?? []).filter((m) => m >= 1 && m <= 12));
  if (!set.size) return [];
  if (set.size === 12) return [[1, 12]];
  // start a run at a month whose predecessor is not in the set
  const runs: [number, number][] = [];
  for (let m = 1; m <= 12; m++) {
    const prev = m === 1 ? 12 : m - 1;
    if (!set.has(m) || set.has(prev)) continue;
    let end = m;
    while (set.has(end === 12 ? 1 : end + 1)) end = end === 12 ? 1 : end + 1;
    runs.push([m, end]);
  }
  return runs;
}

/** "říjen – listopad", "březen, květen" or null */
export function monthRangeText(months: number[] | null | undefined): string | null {
  const runs = monthRuns(months);
  if (!runs.length) return null;
  if (runs.length === 1 && runs[0][0] === 1 && runs[0][1] === 12) return "celý rok";
  return runs.map(([a, b]) => (a === b ? MONTHS[a - 1] : `${MONTHS[a - 1]} – ${MONTHS[b - 1]}`)).join(", ");
}

export function parseSteps(v: Json | null | undefined): CropStep[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((s) => {
    if (typeof s === "string") return [{ title: s, text: "" }];
    if (s && typeof s === "object" && !Array.isArray(s)) {
      const o = s as Record<string, Json | undefined>;
      const title = typeof o.title === "string" ? o.title : "";
      const text = typeof o.text === "string" ? o.text : "";
      if (!title && !text) return [];
      return [{ title, when: typeof o.when === "string" ? o.when : undefined, text }];
    }
    return [];
  });
}

export type CropTip = { title: string | null; text: string };

export function parseTips(v: Json | null | undefined): CropTip[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((t) => {
    if (typeof t === "string") return t.trim() ? [{ title: null, text: t }] : [];
    if (t && typeof t === "object" && !Array.isArray(t)) {
      const o = t as Record<string, Json | undefined>;
      const text = typeof o.text === "string" ? o.text : "";
      const title = typeof o.title === "string" ? o.title : null;
      return text || title ? [{ title, text }] : [];
    }
    return [];
  });
}

export function parseStages(v: Json | null | undefined): GrowthStage[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((s) => {
    if (s && typeof s === "object" && !Array.isArray(s)) {
      const o = s as Record<string, Json | undefined>;
      if (typeof o.name === "string") return [{ name: o.name, days: typeof o.days === "number" ? o.days : 0 }];
    }
    return [];
  });
}

/** Short value for the "Stanoviště" chip on a card (encyclopedia text can be long). */
export function shortText(s: string | null | undefined, max = 28): string | null {
  if (!s) return null;
  const first = s.split(/[;.(]/)[0].trim();
  if (!first) return null;
  return first.length > max ? first.slice(0, max - 1).trimEnd() + "…" : first;
}

/** Strip characters with meaning in PostgREST filter syntax from a search query. */
export function sanitizeQuery(q: string): string {
  return q.replace(/[,()%*\\:"'.]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}
