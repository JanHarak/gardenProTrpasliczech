import type { NextRequest } from "next/server";
import { GEOCODER, UNAUTHORIZED, UPSTREAM, cuzkJson, requireUser } from "../_lib/cuzk";

/** Address / place autocomplete (RÚIAN). GET /api/katastr/hledat?q=Kolejní 2 Brno */
export async function GET(request: NextRequest) {
  if (!(await requireUser())) return UNAUTHORIZED();
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 3) return Response.json({ suggestions: [] });
  try {
    const r = await cuzkJson<{ suggestions?: { text: string; magicKey: string; type?: string }[] }>(`${GEOCODER}/suggest`, { text: q, maxSuggestions: "8", f: "json" });
    const allowed = new Set(["AdresniMisto", "Obec", "CastObce", "Ulice", "KatastralniUzemi", "ParcelaDefinicniBod"]);
    const suggestions = (r.suggestions ?? []).filter((s) => !s.type || allowed.has(s.type)).map((s) => ({ text: s.text, magicKey: s.magicKey, type: s.type ?? null }));
    return Response.json({ suggestions });
  } catch {
    return UPSTREAM();
  }
}
