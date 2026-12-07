import type { NextRequest } from "next/server";
import { notificationsFor } from "@/lib/push/digest";
import { pushConfigured, sendPush } from "@/lib/push/send";
import { createAdminClient } from "@/lib/supabase/server";
import type { Garden } from "@/lib/types";
import { getForecastSafe, type Forecast } from "@/lib/weather";

/**
 * Hourly job (vercel.json: "0 * * * *"). For every user with the push
 * channel on and at least one subscription it computes the notifications due
 * this hour (digest at digest_time, frost/storm warning at 18:00, quiet
 * hours) and sends them. Expired subscriptions (404/410) are deleted.
 *
 * Auth: Authorization: Bearer ${CRON_SECRET} (Vercel Cron sends it).
 * ?dry=1 returns the computed notifications without sending.
 */
export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const dry = request.nextUrl.searchParams.get("dry") === "1";
  if (!dry && !pushConfigured()) {
    return Response.json({ error: "VAPID keys are not configured" }, { status: 500 });
  }

  const admin = createAdminClient();
  const { data: subs, error: subsError } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth");
  if (subsError) return Response.json({ error: subsError.message }, { status: 500 });
  const byUser = new Map<string, NonNullable<typeof subs>>();
  for (const s of subs ?? []) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);
  const userIds = [...byUser.keys()];
  if (!userIds.length) return Response.json({ users: 0, sent: 0 });

  const stats = { users: 0, notifications: 0, sent: 0, removed: 0, failed: 0 };
  const preview: { user: string; titles: string[] }[] = [];
  const forecasts = new Map<string, Promise<Forecast | null>>();
  const forecastFor = (g: Garden | null) => {
    if (g?.lat == null || g?.lon == null) return Promise.resolve(null);
    const key = `${g.lat.toFixed(2)},${g.lon.toFixed(2)}`;
    if (!forecasts.has(key)) forecasts.set(key, getForecastSafe(g.lat, g.lon));
    return forecasts.get(key)!;
  };

  // Process in chunks to keep the queries small.
  for (let i = 0; i < userIds.length; i += 200) {
    const chunk = userIds.slice(i, i + 200);
    const [{ data: prefs }, { data: gardens }] = await Promise.all([
      admin.from("preferences").select("*").in("user_id", chunk).eq("channel_push", true),
      admin.from("gardens").select("*").in("user_id", chunk).order("created_at"),
    ]);
    for (const p of prefs ?? []) {
      const own = (gardens ?? []).filter((g) => g.user_id === p.user_id);
      const garden = own.find((g) => g.id === p.selected_garden_id) ?? own[0] ?? null;
      const forecast = await forecastFor(garden);
      const payloads = await notificationsFor(admin, { userId: p.user_id, prefs: p, garden, forecast });
      stats.users++;
      if (!payloads.length) continue;
      stats.notifications += payloads.length;
      if (dry) {
        preview.push({ user: p.user_id.slice(0, 8), titles: payloads.map((x) => x.title) });
        continue;
      }
      for (const sub of byUser.get(p.user_id) ?? []) {
        for (const payload of payloads) {
          const r = await sendPush(sub, payload);
          if (r === "ok") stats.sent++;
          else if (r === "gone") {
            await admin.from("push_subscriptions").delete().eq("id", sub.id);
            stats.removed++;
            break;
          } else stats.failed++;
        }
      }
    }
  }

  return Response.json(dry ? { ...stats, preview } : stats);
}
