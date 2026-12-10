import "server-only";

import type { createClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/lib/supabase/database.types";

type Db = Awaited<ReturnType<typeof createClient>>;

export type NewGardenInput = {
  name: string;
  width: number;
  length: number;
  lat?: number | null;
  lon?: number | null;
  municipality?: string | null;
  region?: string | null;
  postcode?: string | null;
  gardenType?: Database["public"]["Enums"]["garden_type"] | null;
  parcels?: { ku: string; kuCode: number; number: string; accuracy: string }[];
  outline?: { type: "MultiPolygon"; coordinates: number[][][][] } | null;
  origin?: { lat: number; lon: number } | null;
  northRotation?: number;
  boundaryApproximate?: boolean;
  buildings?: { x: number; y: number; width: number; length: number; needsCheck?: boolean }[];
};

const clamp = (v: unknown, min: number, max: number, dflt: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(Math.min(max, Math.max(min, n)) * 100) / 100 : dflt;
};

export function sizeCategory(m2: number) {
  if (m2 < 50) return "lt50" as const;
  if (m2 < 200) return "50_200" as const;
  if (m2 < 500) return "200_500" as const;
  return "gt500" as const;
}

/**
 * Inserts a garden row (from the cadastre or manual dimensions) plus its
 * detected buildings as garden_items. Shared by createGarden (/zahrada/nova)
 * and the onboarding wizard. Does NOT touch preferences / revalidate / redirect
 * — the caller owns those. size_category is derived from the real area.
 */
export async function insertGardenRow(supabase: Db, userId: string, input: NewGardenInput): Promise<{ id: string } | { error: string }> {
  const name = String(input.name ?? "").trim().slice(0, 80);
  if (!name) return { error: "Zadejte název zahrady." };
  const width = clamp(input.width, 1, 999, 0);
  const length = clamp(input.length, 1, 999, 0);
  if (!width || !length) return { error: "Zadejte šířku a délku pozemku (1–999 m)." };

  const lat = input.lat != null && Number.isFinite(Number(input.lat)) ? clamp(input.lat, 48, 51.2, 0) || null : null;
  const lon = input.lon != null && Number.isFinite(Number(input.lon)) ? clamp(input.lon, 12, 19, 0) || null : null;
  const parcels = (input.parcels ?? []).slice(0, 20).map((p) => ({
    ku: String(p.ku).slice(0, 80),
    kuCode: Math.trunc(Number(p.kuCode)) || null,
    number: String(p.number).slice(0, 20),
    accuracy: String(p.accuracy).slice(0, 20),
  }));
  const outline = input.outline && input.outline.type === "MultiPolygon" && Array.isArray(input.outline.coordinates) && JSON.stringify(input.outline).length < 200_000 ? input.outline : null;

  const { data: garden, error } = await supabase
    .from("gardens")
    .insert({
      user_id: userId,
      name,
      width_m: width,
      length_m: length,
      lat,
      lon,
      municipality: input.municipality ? String(input.municipality).slice(0, 80) : null,
      region: input.region ? String(input.region).slice(0, 120) : null,
      postcode: input.postcode ? String(input.postcode).replace(/\s/g, "").slice(0, 6) : null,
      garden_type: input.gardenType ?? null,
      parcels: parcels as unknown as NonNullable<Json>,
      outline: outline as unknown as Json,
      origin: input.origin ? ({ lat: Number(input.origin.lat), lon: Number(input.origin.lon) } as Json) : null,
      north_rotation: clamp(input.northRotation ?? 0, -180, 180, 0),
      boundary_approximate: Boolean(input.boundaryApproximate),
      size_category: sizeCategory(width * length),
    })
    .select("id")
    .single();
  if (error || !garden) return { error: "Zahradu se nepodařilo uložit. Zkuste to prosím znovu." };

  const buildings = (input.buildings ?? []).slice(0, 30);
  if (buildings.length) {
    const rows = buildings.map((b, i) => {
      const w = clamp(b.width, 0.5, 999, 1);
      const l = clamp(b.length, 0.5, 999, 1);
      const small = w * l < 25;
      return {
        garden_id: garden.id,
        kind: small ? ("shed" as const) : ("house" as const),
        name: small ? `Stavba ${i + 1}` : i === 0 ? "Dům" : `Dům ${i + 1}`,
        x: clamp(b.x, 0, 999, 0),
        y: clamp(b.y, 0, 999, 0),
        width: w,
        length: l,
        rotation: 0,
        plantable: false,
        source: "cadastre" as const,
        confirmed: true,
        needs_check: Boolean(b.needsCheck),
      };
    });
    await supabase.from("garden_items").insert(rows);
  }
  return { id: garden.id };
}
