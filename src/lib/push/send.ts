import "server-only";

import { sendNotification, setVapidDetails, WebPushError } from "web-push";

/** Payload understood by public/sw.js ("push" event). */
export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  requireInteraction?: boolean;
};

export type StoredSubscription = { endpoint: string; p256dh: string; auth: string };

let configured: boolean | null = null;

/** Configures VAPID once. Returns false when the env variables are missing. */
export function pushConfigured(): boolean {
  if (configured !== null) return configured;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    configured = false;
    return false;
  }
  setVapidDetails(subject, publicKey, privateKey);
  configured = true;
  return true;
}

/**
 * Sends one notification. "gone" means the subscription expired
 * (HTTP 404/410) and should be deleted.
 */
export async function sendPush(sub: StoredSubscription, payload: PushPayload): Promise<"ok" | "gone" | "error"> {
  if (!pushConfigured()) return "error";
  try {
    await sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 12, urgency: payload.requireInteraction ? "high" : "normal", topic: payload.tag?.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined },
    );
    return "ok";
  } catch (err) {
    if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) return "gone";
    console.error("push", err instanceof WebPushError ? `${err.statusCode} ${err.body}` : err);
    return "error";
  }
}
