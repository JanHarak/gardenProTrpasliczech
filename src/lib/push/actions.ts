"use server";

import { headers } from "next/headers";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { sendPush } from "./send";

export type SubscriptionJSON = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

function valid(sub: SubscriptionJSON): sub is { endpoint: string; keys: { p256dh: string; auth: string } } {
  return Boolean(
    sub?.endpoint &&
      /^https:\/\//.test(sub.endpoint) &&
      sub.endpoint.length < 1000 &&
      typeof sub.keys?.p256dh === "string" &&
      typeof sub.keys?.auth === "string" &&
      sub.keys.p256dh.length < 200 &&
      sub.keys.auth.length < 100,
  );
}

async function currentUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims?.sub ?? null };
}

/**
 * Stores a browser push subscription for the signed-in user. The endpoint is
 * unique; a previous owner (same browser, other account) is replaced.
 */
export async function subscribePush(sub: SubscriptionJSON): Promise<{ ok: true } | { error: string }> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { error: "Nejste přihlášeni." };
  if (!valid(sub)) return { error: "Neplatné přihlášení k odběru oznámení." };
  const ua = (await headers()).get("user-agent")?.slice(0, 300) ?? null;

  // push_subscriptions has no UPDATE policy: remove any old row for this endpoint first.
  await createAdminClient().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    user_id: userId,
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
    user_agent: ua,
  });
  if (error) return { error: "Oznámení se nepodařilo zapnout." };
  // Make sure the push channel is on.
  await supabase.from("preferences").update({ channel_push: true }).eq("user_id", userId);
  return { ok: true };
}

export async function unsubscribePush(endpoint: string): Promise<{ ok: true } | { error: string }> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { error: "Nejste přihlášeni." };
  const { error } = await supabase.from("push_subscriptions").delete().eq("user_id", userId).eq("endpoint", endpoint);
  if (error) return { error: "Odběr se nepodařilo zrušit." };
  return { ok: true };
}

/** "Poslat zkušební oznámení" in Nastavení. */
export async function sendTestPush(): Promise<{ ok: true; sent: number } | { error: string }> {
  const { supabase, userId } = await currentUserId();
  if (!userId) return { error: "Nejste přihlášeni." };
  const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  if (!subs?.length) return { error: "Toto zařízení zatím nemá oznámení zapnutá." };
  let sent = 0;
  for (const s of subs) {
    const r = await sendPush(s, {
      title: "GardenPro Trpasliczech",
      body: "Oznámení fungují. Takhle vás upozorníme na mráz nebo denní úkoly.",
      url: "/nastaveni?sekce=oznameni",
      tag: "zc-test",
    });
    if (r === "ok") sent++;
    if (r === "gone") await supabase.from("push_subscriptions").delete().eq("id", s.id);
  }
  if (!sent) return { error: "Oznámení se nepodařilo odeslat. Zkontrolujte nastavení VAPID klíčů." };
  return { ok: true, sent };
}
