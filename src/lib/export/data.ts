import "server-only";

import { isoOfTimestamp, SEASON_LABELS } from "@/lib/dates";
import { ITEM_KINDS, TYPE_STYLES } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { csvDate, toCsv } from "./csv";

/**
 * Data export for the signed-in user (RLS client: only own rows).
 * Used by /api/export/* and the printable journal.
 */
type Supabase = Awaited<ReturnType<typeof createClient>>;

async function cropNames(supabase: Supabase, pks: (number | null)[]) {
  const ids = [...new Set(pks.filter((x): x is number => x != null))];
  if (!ids.length) return new Map<number, string>();
  const { data } = await supabase.from("crops").select("crop_pk, name").in("crop_pk", ids);
  return new Map((data ?? []).map((c) => [c.crop_pk!, c.name ?? ""]));
}

async function gardenLookup(supabase: Supabase, userId: string) {
  const { data: gardens } = await supabase.from("gardens").select("id, name").eq("user_id", userId).order("created_at");
  const gardenIds = (gardens ?? []).map((g) => g.id);
  const { data: items } = gardenIds.length
    ? await supabase.from("garden_items").select("id, name, kind, garden_id").in("garden_id", gardenIds)
    : { data: [] as { id: string; name: string; kind: keyof typeof ITEM_KINDS; garden_id: string }[] };
  return {
    gardens: new Map((gardens ?? []).map((g) => [g.id, g.name])),
    items: new Map((items ?? []).map((i) => [i.id, i])),
  };
}

export type JournalExportRow = {
  id: string;
  date: string;
  time: string;
  type: string;
  typeLabel: string;
  text: string;
  garden: string;
  item: string;
  crop: string;
  harvestKg: number | null;
  weather: string;
  photos: string[];
};

export async function loadJournal(userId: string, opts: { from?: string; to?: string; gardenId?: string } = {}): Promise<JournalExportRow[]> {
  const supabase = await createClient();
  let q = supabase.from("journal_entries").select("*").eq("user_id", userId);
  if (opts.from) q = q.gte("occurred_at", opts.from);
  if (opts.to) q = q.lte("occurred_at", opts.to + "T23:59:59");
  if (opts.gardenId) q = q.eq("garden_id", opts.gardenId);
  const { data } = await q.order("occurred_at", { ascending: true });
  const rows = data ?? [];
  const [{ gardens, items }, crops] = await Promise.all([gardenLookup(supabase, userId), cropNames(supabase, rows.map((r) => r.crop_pk))]);
  return rows.map((r) => {
    const w = r.weather as { temp?: number; label?: string } | null;
    return {
      id: r.id,
      date: isoOfTimestamp(r.occurred_at),
      time: new Intl.DateTimeFormat("cs-CZ", { timeZone: "Europe/Prague", hour: "2-digit", minute: "2-digit" }).format(new Date(r.occurred_at)),
      type: r.type,
      typeLabel: TYPE_STYLES[r.type]?.label ?? r.type,
      text: r.text,
      garden: r.garden_id ? gardens.get(r.garden_id) ?? "" : "",
      item: r.garden_item_id ? items.get(r.garden_item_id)?.name ?? "" : "",
      crop: r.crop_pk != null ? crops.get(r.crop_pk) ?? "" : "",
      harvestKg: r.harvest_kg,
      weather: w && typeof w.temp === "number" ? `${w.label ?? ""} ${Math.round(w.temp)} °C`.trim() : "",
      photos: r.photos ?? [],
    };
  });
}

export async function journalCsv(userId: string) {
  const rows = await loadJournal(userId);
  return toCsv(
    ["Datum", "Čas", "Typ", "Zápis", "Zahrada", "Místo", "Plodina", "Sklizeň (kg)", "Počasí", "Počet fotek"],
    rows.map((r) => [csvDate(r.date), r.time, r.typeLabel, r.text, r.garden, r.item, r.crop, r.harvestKg, r.weather, r.photos.length]),
  );
}

const SOURCE_LABELS = { catalog: "Kalendář prací", crop: "Moje plodiny", weather: "Počasí", custom: "Vlastní" } as const;

export async function tasksCsv(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("tasks").select("*").eq("user_id", userId).order("date").order("created_at");
  const rows = data ?? [];
  const [{ gardens, items }, crops] = await Promise.all([gardenLookup(supabase, userId), cropNames(supabase, rows.map((r) => r.crop_pk))]);
  return toCsv(
    ["Datum", "Úkol", "Typ", "Poznámka", "Hotovo", "Dokončeno", "Zdroj", "Zahrada", "Místo", "Plodina"],
    rows.map((t) => [
      csvDate(t.date),
      t.title,
      TYPE_STYLES[t.type]?.label ?? t.type,
      t.meta,
      t.done,
      t.done_at ? csvDate(isoOfTimestamp(t.done_at)) : "",
      SOURCE_LABELS[t.source] ?? t.source,
      t.garden_id ? gardens.get(t.garden_id) ?? "" : "",
      t.garden_item_id ? items.get(t.garden_item_id)?.name ?? "" : "",
      t.crop_pk != null ? crops.get(t.crop_pk) ?? "" : "",
    ]),
  );
}

export async function plantingsCsv(userId: string) {
  const supabase = await createClient();
  const { gardens, items } = await gardenLookup(supabase, userId);
  const itemIds = [...items.keys()];
  const { data } = itemIds.length
    ? await supabase.from("plantings").select("*").in("garden_item_id", itemIds).order("year").order("created_at")
    : { data: [] };
  const rows = data ?? [];
  const crops = await cropNames(supabase, rows.map((r) => r.crop_pk));
  return toCsv(
    ["Rok", "Sezóna", "Zahrada", "Místo", "Druh místa", "Plodina", "Počet rostlin", "Vysazeno", "Fáze"],
    rows.map((p) => {
      const item = items.get(p.garden_item_id);
      return [
        p.year,
        SEASON_LABELS[p.season] ?? p.season,
        item ? gardens.get(item.garden_id) ?? "" : "",
        item?.name ?? "",
        item ? ITEM_KINDS[item.kind]?.label ?? item.kind : "",
        crops.get(p.crop_pk) ?? "",
        p.plant_count,
        csvDate(p.planted_on),
        p.stage,
      ];
    }),
  );
}
