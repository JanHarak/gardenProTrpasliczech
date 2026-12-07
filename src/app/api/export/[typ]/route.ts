import type { NextRequest } from "next/server";
import { todayISO } from "@/lib/dates";
import { zip } from "@/lib/export/csv";
import { journalCsv, plantingsCsv, tasksCsv } from "@/lib/export/data";
import { createClient } from "@/lib/supabase/server";

/**
 * Data export (Nastavení > Data a soukromí):
 *   /api/export/denik   – journal CSV
 *   /api/export/ukoly   – tasks CSV
 *   /api/export/vysadby – plantings CSV
 *   /api/export/vse     – ZIP with all three
 */
const KINDS = {
  denik: { file: "denik", load: journalCsv },
  ukoly: { file: "ukoly", load: tasksCsv },
  vysadby: { file: "vysadby", load: plantingsCsv },
} as const;

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/export/[typ]">) {
  const { typ } = await ctx.params;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return new Response("Nejste přihlášeni.", { status: 401 });

  const stamp = todayISO();
  const headers = (type: string, name: string) => ({
    "Content-Type": type,
    "Content-Disposition": `attachment; filename="${name}"`,
    "Cache-Control": "private, no-store",
  });

  if (typ === "vse") {
    const [denik, ukoly, vysadby] = await Promise.all([journalCsv(userId), tasksCsv(userId), plantingsCsv(userId)]);
    const body = zip([
      { name: "denik.csv", content: denik },
      { name: "ukoly.csv", content: ukoly },
      { name: "vysadby.csv", content: vysadby },
    ]);
    return new Response(body as BodyInit, { headers: headers("application/zip", `gardenpro-trpasliczech-${stamp}.zip`) });
  }

  const kind = KINDS[typ as keyof typeof KINDS];
  if (!kind) return new Response("Neznámý export.", { status: 404 });
  const csv = await kind.load(userId);
  return new Response(csv, { headers: headers("text/csv; charset=utf-8", `gardenpro-trpasliczech-${kind.file}-${stamp}.csv`) });
}
