import type { NextRequest } from "next/server";
import { UNAUTHORIZED, UPSTREAM, UpstreamError, jsonError, num, queryParcels, requireUser } from "../_lib/cuzk";

/**
 * Parcel geometry from RÚIAN.
 * GET /api/katastr/parcela?lat=49.23&lon=16.57            → parcel at a point (map click, neighbours)
 * GET /api/katastr/parcela?ku=611484&cislo=5609/1&druh=p  → parcel by cadastral area + number (druh p = pozemková, st = stavební)
 */
export async function GET(request: NextRequest) {
  if (!(await requireUser())) return UNAUTHORIZED();
  const sp = request.nextUrl.searchParams;
  const lat = num(sp.get("lat"), 48, 51.2);
  const lon = num(sp.get("lon"), 12, 19);
  try {
    if (lat != null && lon != null) {
      const parcels = await queryParcels({
        geometry: `${lon},${lat}`,
        geometryType: "esriGeometryPoint",
        inSR: "4326",
        spatialRel: "esriSpatialRelIntersects",
      });
      if (!parcels.length) return jsonError("V tomto místě katastr žádnou parcelu nevrátil.", 404);
      return Response.json({ parcel: parcels[0] });
    }
    const ku = num(sp.get("ku"), 1, 999999);
    const raw = (sp.get("cislo") ?? "").replace(/\s/g, "").replace(/^st\.?/i, "");
    const m = raw.match(/^(\d{1,6})(?:\/(\d{1,4}))?$/);
    if (!ku || !m) return jsonError("Zadejte katastrální území a číslo parcely ve tvaru 1234 nebo 1234/5.", 400);
    const druh = sp.get("druh") === "st" || /^st/i.test(sp.get("cislo") ?? "") ? 1 : 2;
    const where = `katastralniuzemi=${Math.trunc(ku)} AND kmenovecislo=${Number(m[1])} AND druhcislovanikod=${druh} AND ${m[2] ? `poddelenicisla=${Number(m[2])}` : "poddelenicisla IS NULL"}`;
    const parcels = await queryParcels({ where });
    if (!parcels.length) return jsonError("Parcelu se nepodařilo najít. Zkontrolujte číslo a druh parcely.", 404);
    return Response.json({ parcel: parcels[0] });
  } catch (e) {
    return e instanceof UpstreamError ? UPSTREAM() : jsonError("Chyba při načítání parcely.", 500);
  }
}
