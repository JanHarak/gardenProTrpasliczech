import "server-only";

import { createClient } from "@/lib/supabase/server";

/**
 * ČÚZK open services (CC BY 4.0), no key needed:
 * - RÚIAN search (geocoder): .../RUIAN/Vyhledavaci_sluzba_nad_daty_RUIAN/MapServer/exts/GeocodeSOE
 *   (suggest + findAddressCandidates, ArcGIS REST)
 * - RÚIAN view service: .../RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer
 *   layer 5 Parcela (geometry, cisloparcely, zdroj DKM/UKM), layer 7 KatastralniUzemi, layer 3 StavebniObjekt
 *   queried as GeoJSON in WGS 84. Same parcel data as the INSPIRE CP WFS, but JSON instead of GML.
 * Only parcel geometry and numbers are read; owner data is never requested.
 */
export const GEOCODER = "https://ags.cuzk.cz/arcgis/rest/services/RUIAN/Vyhledavaci_sluzba_nad_daty_RUIAN/MapServer/exts/GeocodeSOE";
export const RUIAN = "https://ags.cuzk.cz/arcgis/rest/services/RUIAN/Prohlizeci_sluzba_nad_daty_RUIAN/MapServer";

export const LAYER_BUILDING = 3;
export const LAYER_PARCEL = 5;
export const LAYER_KU = 7;

/** Signed-in users only, so the handlers are not an open proxy. */
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return Boolean(data?.claims?.sub);
}

export class UpstreamError extends Error {}

export async function cuzkJson<T>(url: string, params: Record<string, string>, timeoutMs = 9000): Promise<T> {
  const u = new URL(url);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  let res: Response;
  try {
    res = await fetch(u, { signal: AbortSignal.timeout(timeoutMs), headers: { Accept: "application/json" }, cache: "no-store" });
  } catch {
    throw new UpstreamError("timeout");
  }
  if (!res.ok) throw new UpstreamError(`HTTP ${res.status}`);
  const json = (await res.json()) as T & { error?: unknown };
  if (json && typeof json === "object" && "error" in json && json.error) throw new UpstreamError("service error");
  return json;
}

export function jsonError(message: string, status = 502) {
  return Response.json({ error: message }, { status });
}

export const UNAUTHORIZED = () => jsonError("Přihlaste se.", 401);
export const UPSTREAM = () => jsonError("Služba ČÚZK teď neodpovídá. Zkuste to za chvíli, nebo zadejte rozměry ručně.", 502);

type GeoJsonPolygon = { type: "Polygon"; coordinates: number[][][] } | { type: "MultiPolygon"; coordinates: number[][][][] };

export type ParcelFeature = {
  type: "Feature";
  id: number;
  geometry: GeoJsonPolygon | null;
  properties: {
    id: number;
    cisloparcely: string | null;
    kmenovecislo: number | null;
    poddelenicisla: number | null;
    druhcislovanikod: number | null;
    katastralniuzemi: number | null;
    vymeraparcely: number | null;
    zdroj: number | null;
  };
};

export type ParcelDTO = {
  id: string;
  number: string;
  kuCode: number;
  kuName: string;
  areaM2: number | null;
  /** DKM = digitální katastrální mapa (přesná), UKM = účelová / méně přesná */
  accuracy: "DKM" | "UKM" | "neznámá";
  /** Outer rings in WGS 84 [lon, lat] */
  rings: [number, number][][];
};

const PARCEL_FIELDS = "id,cisloparcely,kmenovecislo,poddelenicisla,druhcislovanikod,katastralniuzemi,vymeraparcely,zdroj";

export async function kuName(code: number): Promise<string> {
  const r = await cuzkJson<{ features?: { attributes: { nazev: string } }[] }>(`${RUIAN}/${LAYER_KU}/query`, {
    where: `kod=${Math.trunc(code)}`,
    outFields: "nazev",
    returnGeometry: "false",
    f: "json",
  });
  return r.features?.[0]?.attributes.nazev ?? String(code);
}

export async function queryParcels(params: Record<string, string>): Promise<ParcelDTO[]> {
  const r = await cuzkJson<{ features?: ParcelFeature[] }>(`${RUIAN}/${LAYER_PARCEL}/query`, {
    outFields: PARCEL_FIELDS,
    returnGeometry: "true",
    outSR: "4326",
    f: "geojson",
    ...params,
  });
  const feats = (r.features ?? []).filter((f) => f.geometry);
  const names = new Map<number, string>();
  for (const code of new Set(feats.map((f) => f.properties.katastralniuzemi ?? 0))) {
    if (code) names.set(code, await kuName(code).catch(() => String(code)));
  }
  return feats.map((f) => {
    const g = f.geometry!;
    const rings = (g.type === "Polygon" ? [g.coordinates[0]] : g.coordinates.map((poly) => poly[0])).map((ring) => ring.map((c) => [c[0], c[1]] as [number, number]));
    const pr = f.properties;
    const ku = pr.katastralniuzemi ?? 0;
    const prefix = pr.druhcislovanikod === 1 ? "st. " : "";
    return {
      id: String(pr.id ?? f.id),
      number: prefix + (pr.cisloparcely ?? "?"),
      kuCode: ku,
      kuName: names.get(ku) ?? String(ku),
      areaM2: pr.vymeraparcely,
      accuracy: pr.zdroj === 1 ? "DKM" : pr.zdroj === 2 ? "UKM" : "neznámá",
      rings,
    };
  });
}

export function num(v: string | null, min: number, max: number): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}
