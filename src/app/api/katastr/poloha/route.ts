import type { NextRequest } from "next/server";
import { GEOCODER, UNAUTHORIZED, UPSTREAM, cuzkJson, jsonError, requireUser } from "../_lib/cuzk";

type Candidate = { address: string; location: { x: number; y: number }; score: number; attributes?: { Type?: string } };

/** Geocode a suggestion (or free text) to WGS 84. GET /api/katastr/poloha?text=…&magicKey=… */
export async function GET(request: NextRequest) {
  if (!(await requireUser())) return UNAUTHORIZED();
  const sp = request.nextUrl.searchParams;
  const text = (sp.get("text") ?? "").trim().slice(0, 200);
  const magicKey = (sp.get("magicKey") ?? "").trim().slice(0, 40);
  if (!text) return jsonError("Zadejte adresu.", 400);
  try {
    const params: Record<string, string> = { SingleLine: text, outSR: "4326", maxLocations: "1", f: "json" };
    if (/^\d+_\d+$/.test(magicKey)) params.magicKey = magicKey;
    const r = await cuzkJson<{ candidates?: Candidate[] }>(`${GEOCODER}/findAddressCandidates`, params);
    const c = r.candidates?.[0];
    if (!c) return jsonError("Adresu se nepodařilo najít.", 404);
    // "Kolejní 2905/2, Královo Pole, 61200 Brno" → PSČ + obec
    const m = c.address.match(/(\d{3}\s?\d{2})\s+(.+)$/);
    return Response.json({
      lat: c.location.y,
      lon: c.location.x,
      address: c.address,
      type: c.attributes?.Type ?? null,
      postcode: m ? m[1].replace(/\s/g, "") : null,
      municipality: m ? m[2].trim() : null,
    });
  } catch {
    return UPSTREAM();
  }
}
