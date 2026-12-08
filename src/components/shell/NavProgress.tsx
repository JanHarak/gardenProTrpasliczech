"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { doneNav, isNavActive, startNav, subscribeNav } from "./nav-progress";

/**
 * Thin top progress bar shown during in-app navigation, so clicking a menu
 * item, a card or a catalog filter visibly "does something" while the next
 * server render streams in. It auto-starts on any internal link click and is
 * also started by router-based navigations (catalog filters). It finishes when
 * the pathname or query string changes, or after a safety timeout.
 */
export function NavProgress() {
  const active = useSyncExternalStore(subscribeNav, isNavActive, () => false);
  const pathname = usePathname();
  // Depend on stable strings so this fires only on a real URL change, not on the
  // re-render that startNav() triggers (which would hide the bar instantly).
  const search = useSearchParams().toString();

  // The URL changed => the navigation we were showing has landed.
  useEffect(() => {
    doneNav();
  }, [pathname, search]);

  // Start the bar on any left-click of an internal, same-document link.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const a = target?.closest?.("a");
      if (!a) return;
      const href = a.getAttribute("href");
      const anchorTarget = a.getAttribute("target");
      if (!href || href.startsWith("#") || a.hasAttribute("download") || (anchorTarget && anchorTarget !== "_self")) return;
      try {
        const url = new URL(href, location.href);
        if (url.origin !== location.origin) return;
        if (url.pathname === location.pathname && url.search === location.search) return;
      } catch {
        return;
      }
      startNav();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Safety net: never leave the bar hanging if a URL-change notice is missed.
  useEffect(() => {
    if (!active) return;
    const safety = setTimeout(() => doneNav(), 10000);
    return () => clearTimeout(safety);
  }, [active]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[200] h-0.5 overflow-hidden" style={{ opacity: active ? 1 : 0, transition: "opacity 0.25s ease 0.1s" }}>
      <div
        className="h-full w-[30%] bg-primary"
        style={{ boxShadow: "0 0 8px var(--color-primary)", animation: active ? "zc-nav-slide 1.1s ease-in-out infinite" : "none" }}
      />
    </div>
  );
}
