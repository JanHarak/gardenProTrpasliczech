import { headers } from "next/headers";
import { SITE_URL } from "@/lib/supabase/env";

/**
 * Only allow same-site relative paths as a post-login target ("/prehled",
 * "/plodiny/rajce?x=1"). Anything else (absolute URLs, "//evil.com",
 * "/\evil.com") falls back to the default.
 */
export function safeNext(next: string | null | undefined, fallback = "/prehled"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (next.startsWith("/prihlaseni") || next.startsWith("/auth/callback") || next.startsWith("/auth/confirm")) return fallback;
  return next;
}

/** Origin of the current request (for e-mail and OAuth redirect URLs). */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const origin = h.get("origin");
  if (origin && /^https?:\/\//.test(origin)) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) {
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
    return `${proto}://${host}`;
  }
  return SITE_URL;
}

/** Origin for redirects from a Route Handler (respects a proxy in front of the app). */
export function handlerOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost && process.env.NODE_ENV !== "development") {
    const proto = request.headers.get("x-forwarded-proto") ?? "https";
    return `${proto}://${forwardedHost}`;
  }
  return url.origin;
}
