"use server";

import { getAppContext } from "@/lib/app-context";
import { Constants } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { CROP_COLS, toCropInfo } from "./_lib/crops";
import { fetchCropContext } from "./_lib/crop-context";
import { normRotation } from "./_lib/geometry";
import type { CropInfo, NeighborRel, PlanItem, PlanPlanting, SyncInput } from "./_lib/types";

const KINDS = new Set<string>(Constants.public.Enums.item_kind);
const SEASONS = new Set<string>(Constants.public.Enums.season);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const num = (v: unknown, min: number, max: number) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.round(Math.min(max, Math.max(min, n)) * 100) / 100;
};

function cleanItem(it: PlanItem, gardenId: string) {
  if (!UUID.test(it.id) || !KINDS.has(it.kind)) return null;
  const rotation = normRotation(Number(it.rotation));
  return {
    id: it.id,
    garden_id: gardenId,
    kind: it.kind,
    name: String(it.name ?? "").trim().slice(0, 80) || "Objekt",
    x: num(it.x, -999, 9999),
    y: num(it.y, -999, 9999),
    width: num(it.width, 0.1, 9999),
    length: num(it.length, 0.1, 9999),
    rotation,
    plantable: Boolean(it.plantable),
    source: it.source === "cadastre" || it.source === "detected" ? it.source : ("manual" as const),
    confirmed: Boolean(it.confirmed),
    needs_check: Boolean(it.needs_check),
  };
}

function cleanPlanting(p: PlanPlanting) {
  if (!UUID.test(p.id) || !UUID.test(p.garden_item_id) || !SEASONS.has(p.season)) return null;
  const year = Math.trunc(Number(p.year));
  const crop = Math.trunc(Number(p.crop_pk));
  if (!Number.isFinite(year) || year < 1990 || year > 2200 || !Number.isFinite(crop)) return null;
  const count = p.plant_count == null ? null : Math.trunc(Number(p.plant_count));
  return {
    id: p.id,
    garden_item_id: p.garden_item_id,
    crop_pk: crop,
    year,
    season: p.season,
    plant_count: count != null && Number.isFinite(count) && count >= 0 ? Math.min(count, 100000) : null,
  };
}

/** Autosave: applies the diff computed by the planner. */
export async function syncPlan(input: SyncInput): Promise<{ ok: true } | { error: string }> {
  const ctx = await getAppContext();
  const gardenId = input.gardenId;
  const garden = ctx.gardens.find((g) => g.id === gardenId);
  if (!garden) return { error: "Zahrada nenalezena." };
  if (garden.role === "viewer") return { error: "Tuto zahradu máte sdílenou jen pro čtení." };
  const supabase = await createClient();

  if (input.garden) {
    const { error } = await supabase
      .from("gardens")
      .update({ width_m: num(input.garden.width_m, 1, 9999), length_m: num(input.garden.length_m, 1, 9999) })
      .eq("id", gardenId);
    if (error) return { error: "Rozměr zahrady se nepodařilo uložit." };
  }

  const items = input.upsertItems.map((i) => cleanItem(i, gardenId)).filter((i) => i !== null);
  if (items.length) {
    const { error } = await supabase.from("garden_items").upsert(items);
    if (error) return { error: "Objekty se nepodařilo uložit." };
  }

  const delPlantings = input.deletePlantingIds.filter((id) => UUID.test(id));
  if (delPlantings.length) {
    const { error } = await supabase.from("plantings").delete().in("id", delPlantings);
    if (error) return { error: "Výsadby se nepodařilo smazat." };
  }

  const delItems = input.deleteItemIds.filter((id) => UUID.test(id));
  if (delItems.length) {
    const { error } = await supabase.from("garden_items").delete().eq("garden_id", gardenId).in("id", delItems);
    if (error) return { error: "Objekty se nepodařilo smazat." };
  }

  const plantings = input.upsertPlantings.map(cleanPlanting).filter((p) => p !== null);
  if (plantings.length) {
    // Only plantings on items of this garden.
    const ids = [...new Set(plantings.map((p) => p.garden_item_id))];
    const { data: own } = await supabase.from("garden_items").select("id").eq("garden_id", gardenId).in("id", ids);
    const ok = new Set((own ?? []).map((r) => r.id));
    const rows = plantings.filter((p) => ok.has(p.garden_item_id));
    if (rows.length) {
      const { error } = await supabase.from("plantings").upsert(rows);
      if (error) return { error: "Výsadby se nepodařilo uložit." };
    }
  }
  return { ok: true };
}

/** Hide the 3-step setup guide. */
export async function dismissSetup(gardenId: string) {
  const ctx = await getAppContext();
  const garden = ctx.gardens.find((g) => g.id === gardenId);
  if (!garden) return { error: "Zahrada nenalezena." };
  if (garden.role === "viewer") return { error: "Tuto zahradu máte sdílenou jen pro čtení." };
  const supabase = await createClient();
  await supabase.from("gardens").update({ setup_dismissed: true }).eq("id", gardenId);
  return { ok: true };
}

function cleanQuery(q: string) {
  return q.replace(/[%,()*\\'"]/g, " ").trim().slice(0, 60);
}

/** Crop search by Czech or Latin name. */
export async function searchCrops(q: string): Promise<CropInfo[]> {
  await getAppContext();
  const supabase = await createClient();
  const s = cleanQuery(q);
  let query = supabase.from("crops").select(CROP_COLS);
  if (s) query = query.or(`name.ilike.%${s}%,latin_name.ilike.%${s}%`);
  else query = query.eq("is_common", true);
  const { data } = await query.order("name").limit(s ? 24 : 40);
  return (data ?? []).map(toCropInfo).filter((c) => c !== null);
}

/** Crop rows + all neighbour relations involving the given crops (and names of the other crops). */
export async function loadCropContext(pks: number[]): Promise<{ crops: CropInfo[]; rels: NeighborRel[] }> {
  await getAppContext();
  return fetchCropContext(pks);
}
