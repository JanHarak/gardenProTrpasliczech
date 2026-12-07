import type { NextRequest } from "next/server";
import { LAYER_BUILDING, RUIAN, UNAUTHORIZED, UPSTREAM, cuzkJson, jsonError, requireUser } from "../_lib/cuzk";

type Feat = { id: number; geometry: { type: string; coordinates: number[][][] } | null; properties: { kod: number | null } };

/** RÚIAN buildings in a WGS 84 bbox. GET /api/katastr/budovy?bbox=minLon,minLat,maxLon,maxLat */
export async function GET(request: NextRequest) {
  if (!(await requireUser())) return UNAUTHORIZED();
  const b = (request.nextUrl.searchParams.get("bbox") ?? "").split(",").map(Number);
  if (b.length !== 4 || b.some((n) => !Number.isFinite(n)) || b[2] - b[0] > 0.02 || b[3] - b[1] > 0.02 || b[2] <= b[0] || b[3] <= b[1]) {
    return jsonError("Neplatná oblast.", 400);
  }
  try {
    const r = await cuzkJson<{ features?: Feat[] }>(`${RUIAN}/${LAYER_BUILDING}/query`, {
      geometry: b.join(","),
      geometryType: "esriGeometryEnvelope",
      inSR: "4326",
      spatialRel: "esriSpatialRelIntersects",
      outFields: "kod",
      returnGeometry: "true",
      outSR: "4326",
      resultRecordCount: "60",
      f: "geojson",
    });
    const buildings = (r.features ?? [])
      .filter((f) => f.geometry?.type === "Polygon")
      .map((f) => ({ id: String(f.properties.kod ?? f.id), ring: f.geometry!.coordinates[0].map((c) => [c[0], c[1]] as [number, number]) }));
    return Response.json({ buildings });
  } catch {
    return UPSTREAM();
  }
}
