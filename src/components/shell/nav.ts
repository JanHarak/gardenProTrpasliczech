import type { IconName } from "@/components/icons";

/** Desktop side menu (docs: Informační architektura a navigace) */
export const SIDE_NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/prehled", label: "Přehled", icon: "home" },
  { href: "/denik", label: "Deník", icon: "journal" },
  { href: "/planovac", label: "Plánovač zahrady", icon: "map" },
  { href: "/plodiny", label: "Plodiny", icon: "sprout" },
  { href: "/kalendar", label: "Kalendář", icon: "calendar" },
  { href: "/pocasi", label: "Počasí", icon: "cloud" },
  { href: "/tipy", label: "Tipy a triky", icon: "bulb" },
];

/** Mobile bottom bar: Přehled · Deník · Zahrada · Plodiny · Více */
export const BOTTOM_NAV: { href: string; label: string; icon: IconName; match: string[] }[] = [
  { href: "/prehled", label: "Přehled", icon: "home", match: ["/prehled"] },
  { href: "/denik", label: "Deník", icon: "journal", match: ["/denik"] },
  { href: "/planovac", label: "Zahrada", icon: "map", match: ["/planovac", "/zahrada"] },
  { href: "/plodiny", label: "Plodiny", icon: "sprout", match: ["/plodiny"] },
  { href: "/vice", label: "Více", icon: "more", match: ["/vice", "/nastaveni", "/kalendar", "/pocasi", "/tipy"] },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}
