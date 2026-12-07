import type { NextRequest } from "next/server";
import { LAYER_KU, RUIAN, UNAUTHORIZED, UPSTREAM, cuzkJson, requireUser } from "../_lib/cuzk";

/** Cadastral area (katastrální území) lookup by name. GET /api/katastr/ku?q=Chotěboř */
export async function GET(request: NextRequest) {
  if (!(await requireUser())) return UNAUTHORIZED();
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().replace(/['%_]/g, "").slice(0, 60);
  if (q.length < 2) return Response.json({ items: [] });
  try {
    const r = await cuzkJson<{ features?: { attributes: { kod: number; nazev: string } }[] }>(`${RUIAN}/${LAYER_KU}/query`, {
      where: `nazev LIKE '${q}%'`,
      outFields: "kod,nazev",
      returnGeometry: "false",
      orderByFields: "nazev",
      resultRecordCount: "12",
      f: "json",
    });
    return Response.json({ items: (r.features ?? []).map((f) => ({ code: f.attributes.kod, name: f.attributes.nazev })) });
  } catch {
    return UPSTREAM();
  }
}
