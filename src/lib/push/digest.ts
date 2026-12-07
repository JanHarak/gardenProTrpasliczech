import "server-only";

import { addDays, plural, pragueHour, todayISO } from "@/lib/dates";
import { nameDayLine } from "@/lib/namedays";
import type { createAdminClient } from "@/lib/supabase/server";
import { draftTasks } from "@/lib/tasks";
import type { Garden, Preferences } from "@/lib/types";
import { gardenAlerts, type Forecast } from "@/lib/weather";
import type { PushPayload } from "./send";

type Admin = ReturnType<typeof createAdminClient>;

/** Hour (Prague time) of the "večer předem" frost / storm warning. */
export const EVENING_HOUR = 18;

const FROST_SENSITIVE = /(jahod|rajč|papri|okurk|cuket|dýn|fazol|bazalk|kukuř|melou|lilek)/i;

export function hourOf(time: string): number {
  return Number(time.slice(0, 2)) || 0;
}

/** True when `hour` falls into the quiet window [from, to) (wraps over midnight). */
export function inQuietHours(prefs: Pick<Preferences, "quiet_hours_enabled" | "quiet_from" | "quiet_to">, hour: number): boolean {
  if (!prefs.quiet_hours_enabled) return false;
  const from = hourOf(prefs.quiet_from);
  const to = hourOf(prefs.quiet_to);
  if (from === to) return false;
  return from < to ? hour >= from && hour < to : hour >= from || hour < to;
}

/** Same data as lib/tasks gardenCrops, but through the admin client (no user session in cron). */
async function gardenCropsAdmin(admin: Admin, userId: string, gardenId: string, year: number) {
  const { data: items } = await admin.from("garden_items").select("id, name").eq("garden_id", gardenId);
  const itemIds = (items ?? []).map((i) => i.id);
  const [{ data: plantings }, { data: growing }] = await Promise.all([
    itemIds.length
      ? admin.from("plantings").select("crop_pk, garden_item_id").in("garden_item_id", itemIds).eq("year", year)
      : Promise.resolve({ data: [] as { crop_pk: number; garden_item_id: string }[] }),
    admin.from("user_crops").select("crop_pk").eq("user_id", userId).eq("growing", true),
  ]);
  const byCrop = new Map<number, string | null>();
  for (const p of plantings ?? []) if (!byCrop.has(p.crop_pk)) byCrop.set(p.crop_pk, p.garden_item_id);
  for (const g of growing ?? []) if (!byCrop.has(g.crop_pk)) byCrop.set(g.crop_pk, null);
  if (!byCrop.size) return [];
  const { data: crops } = await admin
    .from("crops")
    .select("crop_pk, name, sow_months, harvest_months, care_months")
    .in("crop_pk", [...byCrop.keys()]);
  const itemName = new Map((items ?? []).map((i) => [i.id, i.name]));
  return (crops ?? []).map((c) => {
    const item = byCrop.get(c.crop_pk!) ?? null;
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

/** Undone tasks for today: stored rows plus generated ones not yet materialised. */
async function todaysTaskTitles(admin: Admin, userId: string, garden: Garden | null, forecast: Forecast | null, today: string) {
  let q = admin.from("tasks").select("title, source_key, done").eq("user_id", userId).eq("date", today);
  q = garden ? q.or(`garden_id.eq.${garden.id},garden_id.is.null`) : q.is("garden_id", null);
  const { data: stored } = await q;
  const titles: string[] = [];
  const keys = new Set<string>();
  for (const t of stored ?? []) {
    if (t.source_key) keys.add(t.source_key);
    if (!t.done) titles.push(t.title);
  }
  if (garden) {
    const crops = await gardenCropsAdmin(admin, userId, garden.id, Number(today.slice(0, 4)));
    for (const d of draftTasks(today, today, crops, forecast)) {
      if (!keys.has(d.source_key)) titles.push(d.title);
    }
  }
  return titles;
}

export type UserContext = {
  userId: string;
  prefs: Preferences;
  garden: Garden | null;
  forecast: Forecast | null;
};

/**
 * Notifications due for one user at `hour` (Prague). Rules:
 * - frost warning "večer předem" at 18:00, ignores quiet hours
 * - storm warning for tomorrow at 18:00 (respects quiet hours)
 * - daily digest at digest_time (tasks, today's alerts, name day), skipped in quiet hours
 */
export async function notificationsFor(admin: Admin, u: UserContext, now: Date = new Date()): Promise<PushPayload[]> {
  const hour = pragueHour(now);
  const today = todayISO(now);
  const tomorrow = addDays(today, 1);
  const quiet = inQuietHours(u.prefs, hour);
  const out: PushPayload[] = [];
  const p = u.prefs;
  const alerts = u.forecast ? gardenAlerts(u.forecast) : [];

  if (hour === EVENING_HOUR && u.forecast) {
    const frostDay = u.forecast.upcoming.find((d) => d.date === tomorrow && d.min <= -1);
    if (p.notify_frost && frostDay) {
      const min = Math.round(frostDay.min);
      out.push({
        title: `Mráz v noci až ${min < 0 ? "−" + Math.abs(min) : min} °C`,
        body: "Zakryjte citlivé rostliny netkanou textilií a nádoby přeneste ke zdi domu.",
        url: "/pocasi",
        tag: `zc-frost-${tomorrow}`,
        requireInteraction: true,
      });
    }
    const storm = alerts.find((a) => a.kind === "storm" && a.date === tomorrow);
    if (p.notify_storm && storm && !quiet) {
      out.push({ title: `Zítra: ${storm.title}`, body: storm.advice, url: "/pocasi", tag: `zc-storm-${tomorrow}` });
    }
  }

  if (hour === hourOf(p.digest_time) && !quiet) {
    const lines: string[] = [];
    let title = "Dnes na zahradě";
    if (p.notify_tasks) {
      const titles = await todaysTaskTitles(admin, u.userId, u.garden, u.forecast, today);
      if (titles.length) {
        title = `Dnes na zahradě: ${titles.length} ${plural(titles.length, "úkol", "úkoly", "úkolů")}`;
        lines.push(titles.slice(0, 3).join(" · ") + (titles.length > 3 ? " …" : ""));
      }
    }
    for (const a of alerts) {
      if (a.date !== today) continue;
      if ((a.kind === "frost" && p.notify_frost) || (a.kind === "storm" && p.notify_storm) || ((a.kind === "drought" || a.kind === "heat") && p.notify_drought)) {
        lines.push(`${a.title}. ${a.advice}`);
      }
    }
    if (p.notify_nameday) {
      const nd = nameDayLine(today);
      if (nd) lines.push(nd);
    }
    if (lines.length) out.push({ title, body: lines.join("\n"), url: "/prehled", tag: `zc-digest-${today}` });
  }

  return out;
}
