"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { BOTTOM_NAV, isActive } from "./nav";

/** Mobile bottom bar (< 600 px), respects the safe area (docs: Responzivita). */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Hlavní menu"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-surface px-2 pt-1.5 min-[600px]:hidden"
    >
      {BOTTOM_NAV.map((item) => {
        const active = item.match.some((m) => isActive(pathname, m));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-[52px] flex-col items-center justify-center gap-[3px] pb-2 text-[11px] no-underline ${
              active ? "font-bold text-primary" : "font-semibold text-muted"
            }`}
          >
            <Icon name={item.icon} size={22} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
