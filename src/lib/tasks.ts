import "server-only";

import { WORK_CALENDAR } from "@/data/work-calendar";
import { addDays, parseISO, todayISO, toISO } from "./dates";
import { createClient } from "./supabase/server";
import type { AppContext } from "./app-context";
import type { Task, TaskType } from "./types";
import { gardenAlerts, type Forecast } from "./weather";

/**
 * Recommended tasks (docs: "Doporučené úkoly se generují z kalendáře prací,
 * plodin uživatele, sezóny a předpovědi"). Generated tasks are materialised
 * into public.tasks with a stable `source_key`, so ticking them off, the
 * calendar and the journal link all work on real rows. Re-running is
 * idempotent (unique index on user_id, garden_id, source_key).
 */

type GardenCrop = {
  crop_pk: number;
  name: string;
  sow_months: number[];
  harvest_months: number[];
  care_months: number[];
  frost_sensitive: boolean;
  item_id: string | null;
  item_name: string | null;
};

type Draft = {
  date: string;
  title: string;
  meta: string;
  type: TaskType;
  source: "catalog" | "crop" | "weather";
  source_key: string;
  crop_pk?: number | null;
  garden_item_id?: string | null;
};

const FROST_SENSITIVE = /(jahod|rajč|papri|okurk|cuket|dýn|fazol|bazalk|kukuř|melou|lilek)/i;

/** Crops in the selected garden: plantings of the current year + crops marked "pěstuji". */
export async function gardenCrops(ctx: AppContext): Promise<GardenCrop[]> {
  if (!ctx.garden) return [];
  const supabase = await createClient();
  const year = Number(todayISO().slice(0, 4));
  const { data: items } = await supabase.from("garden_items").select("id, name").eq("garden_id", ctx.garden.id);
  const itemIds = (items ?? []).map((i) => i.id);
  const [{ data: plantings }, { data: growing }] = await Promise.all([
    itemIds.length
      ? supabase.from("plantings").select("crop_pk, garden_item_id").in("garden_item_id", itemIds).eq("year", year)
      : Promise.resolve({ data: [] as { crop_pk: number; garden_item_id: string }[] }),
    supabase.from("user_crops").select("crop_pk").eq("user_id", ctx.userId).eq("growing", true),
  ]);
  const byCrop = new Map<number, { item_id: string | null }>();
  for (const p of plantings ?? []) if (!byCrop.has(p.crop_pk)) byCrop.set(p.crop_pk, { item_id: p.garden_item_id });
  for (const g of growing ?? []) if (!byCrop.has(g.crop_pk)) byCrop.set(g.crop_pk, { item_id: null });
  if (!byCrop.size) return [];
  const { data: crops } = await supabase
    .from("crops")
    .select("crop_pk, name, sow_months, harvest_months, care_months")
    .in("crop_pk", [...byCrop.keys()]);
  const itemName = new Map((items ?? []).map((i) => [i.id, i.name]));
  return (crops ?? []).map((c) => {
    const item = byCrop.get(c.crop_pk!)?.item_id ?? null;
    return {
      crop_pk: c.crop_pk!,
      name: c.name ?? "",
      sow_months: c.sow_months ?? [],
      harvest_months: c.harvest_months ?? [],
      care_months: c.care_months ?? [],
      frost_sensitive: FROST_SENSITIVE.test(c.name ?? ""),
      item_id: item,
      item_name: item ? itemName.get(item) ?? null : null,
    };
  });
}

function clampDay(year: number, month: number, day: number) {
  const last = new Date(year, month, 0).getDate();
  return toISO(new Date(year, month - 1, Math.min(day, last), 12));
}

/** Pure generator for a date range [from, to] (inclusive). */
export function draftTasks(from: string, to: string, crops: GardenCrop[], forecast: Forecast | null): Draft[] {
  const out: Draft[] = [];
  const start = parseISO(from);
  const end = parseISO(to);
  const months: { y: number; m: number }[] = [];
  for (let d = new Date(start.getFullYear(), start.getMonth(), 1, 12); d <= end; d.setMonth(d.getMonth() + 1)) {
    months.push({ y: d.getFullYear(), m: d.getMonth() + 1 });
  }

  for (const { y, m } of months) {
    // 1) general work calendar
    for (const w of WORK_CALENDAR[m] ?? []) {
      const date = clampDay(y, m, w.day);
      out.push({ date, title: w.title, meta: `${w.meta} · ${w.minutes} min`, type: w.type, source: "catalog", source_key: `catalog:${y}-${m}:${w.key}` });
    }
    // 2) crops in the garden: sow at the start of the window, harvest mid-month, care in week 3
    crops.forEach((c, idx) => {
      const where = c.item_name ? ` · ${c.item_name}` : "";
      if (c.sow_months.includes(m) && !c.sow_months.includes(m - 1 || 12)) {
        out.push({ date: clampDay(y, m, 3 + (idx % 6)), title: `Vysít nebo vysadit: ${c.name}`, meta: `Výsev${where}`, type: "sow", source: "crop", source_key: `crop:${c.crop_pk}:${y}-${m}:sow`, crop_pk: c.crop_pk, garden_item_id: c.item_id });
      }
      if (c.harvest_months.includes(m)) {
        out.push({ date: clampDay(y, m, 12 + (idx % 8)), title: `Sklízet: ${c.name}`, meta: `Sklizeň${where}`, type: "harvest", source: "crop", source_key: `crop:${c.crop_pk}:${y}-${m}:harvest`, crop_pk: c.crop_pk, garden_item_id: c.item_id });
      }
      if (c.care_months.includes(m) && !c.harvest_months.includes(m)) {
        out.push({ date: clampDay(y, m, 20 + (idx % 6)), title: `Péče: ${c.name} – plít, kypřit, zalévat`, meta: `Péče${where}`, type: "care", source: "crop", source_key: `crop:${c.crop_pk}:${y}-${m}:care`, crop_pk: c.crop_pk, garden_item_id: c.item_id });
      }
    });
  }

  // 3) weather: protective work the day before the event (or today)
  if (forecast) {
    const today = todayISO();
    const sensitive = crops.filter((c) => c.frost_sensitive).map((c) => c.name);
    for (const a of gardenAlerts(forecast, { protectedCrops: sensitive })) {
      const date = a.date > today ? addDays(a.date, -1) : today;
      const title =
        a.kind === "frost"
          ? sensitive.length
            ? `Zakrýt před mrazem: ${sensitive.slice(0, 2).join(", ")}`
            : "Zakrýt jahodník chvojím nebo textilií"
          : a.kind === "storm"
            ? "Přivázat rostliny a zajistit skleník před větrem"
            : a.kind === "heat"
              ? "Ráno vydatně zalít a přistínit"
              : "Vydatně zalít záhony";
      out.push({ date, title, meta: a.title, type: "care", source: "weather", source_key: `weather:${a.kind}:${a.date}` });
    }
  }

  return out.filter((t) => t.date >= from && t.date <= to);
}

/**
 * Materialise generated tasks for the selected garden and return all tasks
 * (generated + own) in [from, to], weather tasks first, then by date.
 */
export async function ensureTasks(ctx: AppContext, from: string, to: string, forecast: Forecast | null): Promise<Task[]> {
  const supabase = await createClient();
  if (ctx.garden) {
    const crops = await gardenCrops(ctx);
    const drafts = draftTasks(from, to, crops, forecast);
    if (drafts.length) {
      await supabase.from("tasks").upsert(
        drafts.map((d) => ({ ...d, user_id: ctx.userId, garden_id: ctx.garden!.id })),
        { onConflict: "user_id,garden_id,source_key", ignoreDuplicates: true },
      );
    }
  }
  let q = supabase.from("tasks").select("*").eq("user_id", ctx.userId).gte("date", from).lte("date", to);
  q = ctx.garden ? q.or(`garden_id.eq.${ctx.garden.id},garden_id.is.null`) : q.is("garden_id", null);
  const { data } = await q.order("date").order("created_at");
  return sortTasks(data ?? []);
}

export function sortTasks(tasks: Task[]): Task[] {
  const rank = (t: Task) => (t.source === "weather" ? 0 : t.source === "custom" ? 2 : 1);
  return [...tasks].sort((a, b) => a.date.localeCompare(b.date) || rank(a) - rank(b) || a.created_at.localeCompare(b.created_at));
}

/**
 * "Doporučeno na dnes": today's tasks plus up to a few overdue undone ones
 * from the past 7 days, max `limit` items.
 */
export async function todaysTasks(ctx: AppContext, forecast: Forecast | null, limit = 6): Promise<Task[]> {
  const today = todayISO();
  const all = await ensureTasks(ctx, addDays(today, -7), addDays(today, 1), forecast);
  const todayList = all.filter((t) => t.date === today || (t.source === "weather" && t.date <= addDays(today, 1)));
  const overdue = all.filter((t) => t.date < today && !t.done && t.source !== "weather").reverse();
  const merged = [...todayList, ...overdue.filter((t) => !todayList.includes(t))];
  return merged.slice(0, limit);
}
