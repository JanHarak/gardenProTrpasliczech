import type { IconName } from "@/components/icons";
import { CROP_ICON_FALLBACK } from "@/lib/labels";
import type { Crop } from "@/lib/types";
import type { CropInfo, RotationGroup } from "./types";

/** Columns of the crops view the planner needs. */
export const CROP_COLS = "crop_pk, name, slug, icon, rotation_group, rotation_pause_years, spacing_cm, row_spacing_cm, sow_months, harvest_months";

type CropRow = Pick<Crop, "crop_pk" | "name" | "slug" | "icon" | "rotation_group" | "rotation_pause_years" | "spacing_cm" | "row_spacing_cm" | "sow_months" | "harvest_months">;

export function toCropInfo(r: CropRow): CropInfo | null {
  if (r.crop_pk == null || !r.name) return null;
  return {
    crop_pk: r.crop_pk,
    name: r.name,
    slug: r.slug,
    icon: r.icon ?? "leaf",
    rotation_group: r.rotation_group,
    rotation_pause_years: r.rotation_pause_years,
    spacing_cm: r.spacing_cm,
    row_spacing_cm: r.row_spacing_cm,
    sow_months: r.sow_months ?? [],
    harvest_months: r.harvest_months ?? [],
  };
}

export const ROTATION_GROUP_LABELS: Record<RotationGroup, string> = {
  brassica: "Košťáloviny",
  fruiting: "Plodová zelenina",
  root: "Kořenová zelenina",
  legume: "Luštěniny",
  allium: "Cibulová zelenina",
  leafy: "Listová zelenina",
  perennial: "Trvalky",
  other: "Ostatní",
};

/** Crop rotation sequence (košťáloviny → plodová → kořenová → luštěniny). */
export const NEXT_GROUP: Partial<Record<RotationGroup, RotationGroup>> = {
  brassica: "fruiting",
  fruiting: "root",
  root: "legume",
  legume: "brassica",
  allium: "legume",
  leafy: "root",
};

/** Default pause when the catalogue has none (garlic and onion 4 years). */
export const DEFAULT_PAUSE: Partial<Record<RotationGroup, number>> = {
  brassica: 3,
  fruiting: 3,
  root: 3,
  legume: 3,
  allium: 4,
  leafy: 2,
};

const CROP_ICONS = new Set<string>(["garlic", "carrot", "tomato", "apple", "flower", "herb", "bean", "onion", "cabbage", "leek", "potato", "pepper", "cucumber", "pumpkin", "strawberry", "leaf", "tree", "sprout"]);

export function cropIcon(icon: string | null | undefined): IconName {
  return icon && CROP_ICONS.has(icon) ? (icon as IconName) : CROP_ICON_FALLBACK;
}

const PALETTE = ["#C2410C", "#1F7A3A", "#B91C1C", "#A16207", "#6D28D9", "#0E7490", "#BE185D", "#4D7C0F", "#9A3412", "#1D4ED8", "#7C2D12", "#047857"];

/** Stable dot colour per crop. */
export function cropColor(cropPk: number) {
  return PALETTE[Math.abs(cropPk * 7919) % PALETTE.length];
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** [3,4,5] → "III–V"; [3,4,9] → "III–IV, IX" */
export function monthsText(months: number[]): string {
  if (!months.length) return "–";
  const m = [...new Set(months)].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = m[0];
  let prev = m[0];
  for (let i = 1; i <= m.length; i++) {
    const cur = m[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    parts.push(start === prev ? ROMAN[start - 1] : `${ROMAN[start - 1]}–${ROMAN[prev - 1]}`);
    start = cur;
    prev = cur;
  }
  return parts.join(", ");
}

/** Plant count estimate from spacing (spon × řádky) for an area in m². */
export function estimatePlants(crop: CropInfo | undefined, areaM2: number): number | null {
  if (!crop?.spacing_cm) return null;
  const s = crop.spacing_cm / 100;
  const r = (crop.row_spacing_cm ?? crop.spacing_cm) / 100;
  if (s <= 0 || r <= 0) return null;
  return Math.max(1, Math.floor(areaM2 / (s * r)));
}

export function spacingText(crop: CropInfo) {
  if (!crop.spacing_cm) return null;
  return crop.row_spacing_cm && crop.row_spacing_cm !== crop.spacing_cm ? `${crop.row_spacing_cm} × ${crop.spacing_cm} cm` : `${crop.spacing_cm} × ${crop.spacing_cm} cm`;
}
