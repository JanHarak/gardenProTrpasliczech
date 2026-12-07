import "server-only";

import { createClient } from "@/lib/supabase/server";
import { CROP_COLS, toCropInfo } from "./crops";
import type { CropInfo, NeighborRel } from "./types";

/** Crop rows + all neighbour relations involving the given crops (and the related crops). */
export async function fetchCropContext(pks: number[]): Promise<{ crops: CropInfo[]; rels: NeighborRel[] }> {
  const ids = [...new Set(pks.map((p) => Math.trunc(Number(p))).filter((p) => Number.isFinite(p) && p > 0))].slice(0, 150);
  if (!ids.length) return { crops: [], rels: [] };
  const supabase = await createClient();
  const list = ids.join(",");
  const { data: relRows } = await supabase
    .from("crop_neighbors")
    .select("crop_pk, other_crop_pk, relation, note")
    .or(`crop_pk.in.(${list}),other_crop_pk.in.(${list})`)
    .limit(3000);
  const rels: NeighborRel[] = (relRows ?? []).map((r) => ({ a: r.crop_pk, b: r.other_crop_pk, relation: r.relation, note: r.note }));
  const all = new Set<number>(ids);
  for (const r of rels) {
    all.add(r.a);
    all.add(r.b);
  }
  const { data: cropRows } = await supabase.from("crops").select(CROP_COLS).in("crop_pk", [...all].slice(0, 400));
  return { crops: (cropRows ?? []).map(toCropInfo).filter((c) => c !== null), rels };
}
