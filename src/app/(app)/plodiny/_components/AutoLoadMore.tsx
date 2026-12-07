"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/**
 * Infinite scroll for the crop catalog. The page keeps its URL-driven
 * pagination (?pocet=N, computed on the server); this watches a sentinel near
 * the end of the list and, when it scrolls into view, soft-navigates to the
 * next page (a higher limit) so the extra cards stream in. The sentinel uses a
 * generous rootMargin so loading starts before the user hits the very bottom.
 *
 * The <Link> stays as a manual / no-JS fallback. A ref guards each href so it
 * auto-loads at most once, even while the transition is pending.
 */
export function AutoLoadMore({ nextHref, remaining }: { nextHref: string; remaining: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadedRef = useRef<string | null>(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && loadedRef.current !== nextHref) {
          loadedRef.current = nextHref;
          startTransition(() => router.replace(nextHref, { scroll: false }));
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [nextHref, router]);

  return (
    <div className="flex flex-col items-center gap-2">
      <div ref={sentinelRef} aria-hidden="true" className="h-px w-full" />
      <Link
        href={nextHref}
        replace
        scroll={false}
        className="btn btn-secondary"
        onClick={() => {
          loadedRef.current = nextHref;
        }}
      >
        Načíst další plodiny
      </Link>
      <span className="text-[13px] text-muted" aria-live="polite">
        {isPending ? "Načítám…" : `Zbývá ${remaining}`}
      </span>
    </div>
  );
}
