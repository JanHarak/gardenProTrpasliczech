"use client";

import { ThemeToggle } from "@/components/ThemeToggle";
import { BrandName } from "@/components/BrandName";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, LogoMark } from "@/components/icons";
import { SIDE_NAV, isActive } from "./nav";

/** Tablet 600–1023 px: the side menu wraps above the content. */
export function TabletNav() {
  const pathname = usePathname();
  return (
    <header className="hidden border-b border-border bg-surface px-5 py-3 min-[600px]:block lg:hidden">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href="/prehled" className="mr-2 flex items-center gap-2 no-underline">
          <LogoMark size={28} />
          <BrandName className="text-lg" />
        </Link>
        <nav aria-label="Hlavní menu" className="flex flex-wrap gap-1">
          {[...SIDE_NAV, { href: "/nastaveni", label: "Nastavení", icon: "settings" as const }].map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-sm no-underline ${
                  active ? "bg-primary-tint font-bold text-primary-dark" : "font-medium text-ink-soft hover:bg-surface-alt"
                }`}
              >
                <Icon name={item.icon} size={17} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <ThemeToggle compact className="ml-auto" />
      </div>
    </header>
  );
}
