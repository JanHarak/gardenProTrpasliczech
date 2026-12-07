import { createClient } from "@/lib/supabase/server";

/**
 * Called by public/sw.js on "pushsubscriptionchange": swaps the stored
 * endpoint for the new one (session cookie identifies the user).
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return new Response(null, { status: 401 });

  let body: { oldEndpoint?: string; subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } };
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const sub = body.subscription;
  if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) {
    return new Response(null, { status: 400 });
  }
  if (body.oldEndpoint) {
    await supabase.from("push_subscriptions").delete().eq("user_id", userId).eq("endpoint", body.oldEndpoint);
  }
  await supabase.from("push_subscriptions").delete().eq("user_id", userId).eq("endpoint", sub.endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    user_id: userId,
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth,
    user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
  return new Response(null, { status: error ? 500 : 204 });
}
