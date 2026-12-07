"use client";

import { ThemeToggle } from "@/components/ThemeToggle";
import { BrandName } from "@/components/BrandName";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, LogoMark } from "@/components/icons";
import { SIDE_NAV, isActive } from "./nav";

export function Sidebar({ name, initials, gardenName, avatarUrl }: { name: string; initials: string; gardenName: string | null; avatarUrl: string | null }) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[240px] shrink-0 flex-col gap-7 border-r border-border bg-surface px-5 py-7 lg:flex">
      <Link href="/prehled" className="flex items-center gap-2.5 no-underline">
        <LogoMark />
        <BrandName className="text-[21px]" />
      </Link>
      <nav aria-label="Hlavní menu" className="flex flex-col gap-1">
        {SIDE_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-[10px] px-3.5 text-[15px] no-underline ${
                active ? "bg-primary-tint font-bold text-primary-dark" : "font-medium text-ink-soft hover:bg-surface-alt hover:text-ink"
              }`}
            >
              <Icon name={item.icon} size={19} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <ThemeToggle className="mt-auto self-start" compact />
      <Link
        href="/nastaveni"
        aria-label={`Nastavení a profil – ${name}`}
        aria-current={isActive(pathname, "/nastaveni") ? "page" : undefined}
        className="flex items-center gap-3 rounded-xl border border-border p-3 text-ink no-underline hover:bg-surface-alt hover:text-ink"
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-on-primary">{initials}</span>
        )}
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold">{name}</span>
          <span className="truncate text-[13px] text-muted">{gardenName ?? "Bez zahrady"}</span>
        </span>
      </Link>
    </aside>
  );
}
