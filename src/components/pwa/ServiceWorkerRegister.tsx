"use client";

import { useEffect } from "react";

/** Registers /sw.js (offline cache + journal queue + Web Push). Disabled in development. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((err) => console.error("SW", err));
  }, []);
  return null;
}
