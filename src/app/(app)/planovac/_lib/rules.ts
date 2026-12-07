import type { Season } from "@/lib/types";
import { DEFAULT_PAUSE, NEXT_GROUP, ROTATION_GROUP_LABELS } from "./crops";
import { isOutOfBounds, overlapsWith, rectGap, rectOf } from "./geometry";
import type { CropInfo, NeighborRel, PlanItem, PlanPlanting, RotationGroup } from "./types";

export type RelMap = Map<string, { relation: "good" | "bad"; note: string | null }>;

export function relKey(a: number, b: number) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

/** Symmetric relation map; "bad" wins over "good". */
export function buildRelMap(rels: NeighborRel[]): RelMap {
  const m: RelMap = new Map();
  for (const r of rels) {
    const k = relKey(r.a, r.b);
    const cur = m.get(k);
    if (!cur || (cur.relation === "good" && r.relation === "bad")) m.set(k, { relation: r.relation, note: r.note });
  }
  return m;
}

export function plantingsFor(itemId: string, year: number, season: Season, plantings: PlanPlanting[]) {
  return plantings.filter((p) => p.garden_item_id === itemId && p.year === year && p.season === season);
}

/** Two plantable objects closer than this count as neighbours. */
export const NEIGHBOR_DISTANCE_M = 1;

export type NeighborNote = { kind: "good" | "bad"; a: string; b: string; where: string; note: string | null; otherItemId: string | null };

export function neighborNotes(item: PlanItem, items: PlanItem[], plantings: PlanPlanting[], year: number, season: Season, crops: Map<number, CropInfo>, rels: RelMap): NeighborNote[] {
  if (!item.plantable) return [];
  const mine = plantingsFor(item.id, year, season, plantings);
  if (!mine.length) return [];
  const notes: NeighborNote[] = [];
  const name = (pk: number) => crops.get(pk)?.name ?? "Plodina";
  const seen = new Set<string>();
  const check = (others: PlanPlanting[], where: string, otherItemId: string | null) => {
    for (const p of mine) {
      for (const q of others) {
        if (p.id === q.id || p.crop_pk === q.crop_pk) continue;
        const r = rels.get(relKey(p.crop_pk, q.crop_pk));
        if (!r) continue;
        const key = `${relKey(p.crop_pk, q.crop_pk)}|${where}`;
        if (seen.has(key)) continue;
        seen.add(key);
        notes.push({ kind: r.relation, a: name(p.crop_pk), b: name(q.crop_pk), where, note: r.note, otherItemId });
      }
    }
  };
  check(mine, "ve stejném záhonu", null);
  const r0 = rectOf(item);
  for (const o of items) {
    if (o.id === item.id || !o.plantable) continue;
    if (rectGap(r0, rectOf(o)) > NEIGHBOR_DISTANCE_M) continue;
    check(plantingsFor(o.id, year, season, plantings), `sousední ${o.name}`, o.id);
  }
  return notes;
}

export function neighborText(n: NeighborNote) {
  const where = n.where.startsWith("sousední") ? ` (${n.where})` : ` ${n.where}`;
  const base = n.kind === "bad" ? `${n.a} a ${n.b.toLocaleLowerCase("cs-CZ")} si nesedí${where}.` : `${n.a} a ${n.b.toLocaleLowerCase("cs-CZ")} si pomáhají${where}.`;
  return n.note ? `${base} ${n.note}` : base;
}

export type RotationIssue = { crop: string; prevCrop: string; prevYear: number; group: RotationGroup; pause: number };

export function rotationIssues(item: PlanItem, plantings: PlanPlanting[], year: number, season: Season, crops: Map<number, CropInfo>): RotationIssue[] {
  if (!item.plantable) return [];
  const issues: RotationIssue[] = [];
  const mine = plantingsFor(item.id, year, season, plantings);
  const history = plantings.filter((p) => p.garden_item_id === item.id && p.year < year);
  for (const p of mine) {
    const c = crops.get(p.crop_pk);
    const g = c?.rotation_group;
    if (!c || !g || g === "other" || g === "perennial") continue;
    const pause = c.rotation_pause_years ?? DEFAULT_PAUSE[g] ?? 0;
    if (pause <= 0) continue;
    const prev = history
      .filter((h) => h.year >= year - pause && crops.get(h.crop_pk)?.rotation_group === g)
      .sort((a, b) => b.year - a.year)[0];
    if (prev && !issues.some((i) => i.group === g && i.crop === c.name)) {
      issues.push({ crop: c.name, prevCrop: crops.get(prev.crop_pk)?.name ?? "plodina", prevYear: prev.year, group: g, pause });
    }
  }
  return issues;
}

export function rotationText(r: RotationIssue) {
  const yrs = r.pause === 1 ? "rok" : r.pause <= 4 ? "roky" : "let";
  return `${r.crop}: v roce ${r.prevYear} tu rostla ${r.prevCrop.toLocaleLowerCase("cs-CZ")} (${ROTATION_GROUP_LABELS[r.group].toLocaleLowerCase("cs-CZ")}). Stejnou skupinu sem vraťte až po ${r.pause} ${yrs}.`;
}

/** Groups grown on the item per year (all seasons). */
export function groupsByYear(itemId: string, plantings: PlanPlanting[], crops: Map<number, CropInfo>, year: number) {
  const groups = new Set<RotationGroup>();
  const names = new Set<string>();
  for (const p of plantings) {
    if (p.garden_item_id !== itemId || p.year !== year) continue;
    const c = crops.get(p.crop_pk);
    if (c?.rotation_group) groups.add(c.rotation_group);
    if (c) names.add(c.name);
  }
  return { groups: [...groups], names: [...names] };
}

/** Recommendation for next year from this year's main group. */
export function recommendNext(itemId: string, plantings: PlanPlanting[], crops: Map<number, CropInfo>, year: number): string {
  const { groups } = groupsByYear(itemId, plantings, crops, year);
  const main = groups.find((g) => NEXT_GROUP[g]);
  if (!main) return groups.includes("perennial") ? "Trvalky ponechat" : "Libovolná skupina";
  return ROTATION_GROUP_LABELS[NEXT_GROUP[main]!];
}

export type ItemWarnings = { overlap: PlanItem[]; outside: boolean; bad: NeighborNote[]; good: NeighborNote[]; rotation: RotationIssue[] };

export function computeWarnings(items: PlanItem[], plantings: PlanPlanting[], W: number, L: number, year: number, season: Season, crops: Map<number, CropInfo>, rels: RelMap) {
  const map = new Map<string, ItemWarnings>();
  for (const it of items) {
    const notes = neighborNotes(it, items, plantings, year, season, crops, rels);
    map.set(it.id, {
      overlap: overlapsWith(it, items),
      outside: isOutOfBounds(rectOf(it), W, L),
      bad: notes.filter((n) => n.kind === "bad"),
      good: notes.filter((n) => n.kind === "good"),
      rotation: rotationIssues(it, plantings, year, season, crops),
    });
  }
  return map;
}

export function hasWarning(w: ItemWarnings | undefined) {
  return !!w && (w.overlap.length > 0 || w.outside || w.bad.length > 0 || w.rotation.length > 0);
}
