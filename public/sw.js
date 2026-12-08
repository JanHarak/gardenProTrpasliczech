/*
 * GardenPro Trpasliczech service worker
 * - app shell + static assets cache (cache-first for hashed /_next/static files)
 * - network-first for pages with a cached copy and /offline fallback
 * - Web Push: push -> showNotification, notificationclick -> focus/open url
 * - Background Sync "zc-journal-sync": asks open pages to flush the offline
 *   journal queue (IndexedDB "zc-offline", store "journal-queue")
 *
 * Bump VERSION when the shell or caching rules change.
 */
const VERSION = "v2";
const SHELL_CACHE = `zc-shell-${VERSION}`;
const STATIC_CACHE = `zc-static-${VERSION}`;
const PAGE_CACHE = `zc-pages-${VERSION}`;
const KNOWN = [SHELL_CACHE, STATIC_CACHE, PAGE_CACHE];

const SHELL = ["/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png"];

/** Pages kept for offline reading (docs: cache přehledu, kalendáře a katalogu plodin, deník). */
const CACHEABLE_PAGES = [/^\/prehled\/?$/, /^\/kalendar(\/|$)/, /^\/plodiny(\/|$)/, /^\/denik\/?$/, /^\/pocasi\/?$/, /^\/tipy(\/|$)/];
const MAX_PAGES = 60;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => Promise.all(SHELL.map((url) => cache.add(new Request(url, { cache: "reload" })).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("zc-") && !KNOWN.includes(k)).map((k) => caches.delete(k)));
      // Navigation preload vypnuto zamerne: u navigaci, ktere SW odmitne (napr. /auth/*),
      // preload vystreli druhy soubezny pozadavek na stejnou URL. U /auth/callback?code=...
      // to znamena dvoji smenu jednorazoveho OAuth kodu -> prvni projde a nastavi session,
      // druha selze a presmeruje na chybu (uzivatel po Google loginu videl chybu, az po refreshi prihlasen).
      if (self.registration.navigationPreload) await self.registration.navigationPreload.disable().catch(() => undefined);
      await self.clients.claim();
    })(),
  );
});

async function trimCache(name, max) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

async function networkFirstPage(event) {
  const { request } = event;
  const url = new URL(request.url);
  try {
    const preloaded = await event.preloadResponse;
    const response = preloaded || (await fetch(request));
    if (response.ok && !response.redirected && response.type === "basic" && CACHEABLE_PAGES.some((re) => re.test(url.pathname))) {
      const copy = response.clone();
      event.waitUntil(
        caches
          .open(PAGE_CACHE)
          .then((cache) => cache.put(url.pathname, copy))
          .then(() => trimCache(PAGE_CACHE, MAX_PAGES)),
      );
    }
    return response;
  } catch {
    const cached = (await caches.match(url.pathname, { cacheName: PAGE_CACHE })) || (await caches.match(request));
    if (cached) return cached;
    const offline = await caches.match("/offline", { cacheName: SHELL_CACHE });
    return offline || new Response("<h1>Jste offline</h1><p>Připojte se k internetu a zkuste to znovu.</p>", { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request, { cacheName });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const copy = response.clone();
    caches.open(cacheName).then((cache) => cache.put(request, copy));
  }
  return response;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || network;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Never touch auth, API, cron or React Server Component data requests.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/") || url.searchParams.has("_rsc") || request.headers.get("RSC") === "1") return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(event));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }
  if (url.pathname.startsWith("/icons/") || url.pathname === "/manifest.webmanifest" || /\.(?:png|jpg|jpeg|webp|svg|ico|woff2?)$/.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
  }
});

// ---------------------------------------------------------------------------
// Messages from pages
// ---------------------------------------------------------------------------
self.addEventListener("message", (event) => {
  const data = event.data || {};
  // Sent on sign-out / account deletion: drop cached personal pages.
  if (data.type === "zc-clear-pages") {
    event.waitUntil(caches.delete(PAGE_CACHE));
  }
  if (data.type === "zc-skip-waiting") self.skipWaiting();
});

// ---------------------------------------------------------------------------
// Background Sync: the page registers "zc-journal-sync" when it queues a
// journal entry offline; when connectivity returns we ask open pages to
// flush the IndexedDB queue (the page owns the upload logic).
// ---------------------------------------------------------------------------
self.addEventListener("sync", (event) => {
  if (event.tag !== "zc-journal-sync") return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) client.postMessage({ type: "zc-flush-journal" });
    }),
  );
});

// ---------------------------------------------------------------------------
// Web Push
// Payload: { title, body, url?, tag?, requireInteraction? }
// ---------------------------------------------------------------------------
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "GardenPro Trpasliczech";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      lang: "cs",
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      requireInteraction: Boolean(data.requireInteraction),
      data: { url: data.url || "/prehled" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || "/prehled", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of clients) {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          await client.focus();
          if ("navigate" in client && client.url !== target) await client.navigate(target).catch(() => undefined);
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});

// Re-subscribe when the browser rotates the push subscription.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const old = event.oldSubscription;
      const options = old && old.options ? old.options : null;
      if (!options) return;
      const sub = await self.registration.pushManager.subscribe(options);
      await fetch("/api/push/resubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ oldEndpoint: old.endpoint, subscription: sub.toJSON() }),
      }).catch(() => undefined);
    })(),
  );
});
