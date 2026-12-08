"use client";

import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import type { Enums, Preferences } from "@/lib/types";
import { signOutHere } from "../actions";
import { AccountSection } from "./AccountSection";
import { AppearanceSection } from "./AppearanceSection";
import { DataSection } from "./DataSection";
import { GardensSection } from "./GardensSection";
import { NotificationsSection } from "./NotificationsSection";
import { ProfileSection } from "./ProfileSection";
import { clearPageCache } from "./sw-client";

export type SectionKey = "profil" | "zahrady" | "oznameni" | "vzhled" | "ucet" | "data";

export type SessionInfo = { id: string; name: string; meta: string; current: boolean };

export type GardenInfo = {
  id: string;
  name: string;
  municipality: string | null;
  region: string | null;
  garden_type: Enums["garden_type"] | null;
  size_category: Enums["garden_size"] | null;
  share_token: string | null;
  /** The current user's role in this garden. */
  role: "owner" | Enums["garden_role"];
  /** True when the garden belongs to someone else and is shared with the user. */
  shared: boolean;
};

/** A person the selected (owned) garden is shared with. */
export type GardenMemberInfo = { userId: string; name: string; role: Enums["garden_role"]; createdAt: string };
/** A pending invite link for the selected (owned) garden. */
export type GardenInviteInfo = { id: string; role: Enums["garden_role"]; url: string; expiresAt: string };

export type ProfileInfo = {
  first_name: string;
  last_name: string;
  nickname: string;
  experience: Enums["experience_level"] | null;
  avatar_url: string | null;
};

export type SettingsProps = {
  section: SectionKey | null;
  name: string;
  initials: string;
  email: string;
  newEmail: string | null;
  since: string;
  profile: ProfileInfo;
  userId: string;
  prefs: Preferences;
  gardens: GardenInfo[];
  selectedGardenId: string | null;
  /** Members of the selected garden (only when the user owns it). */
  members: GardenMemberInfo[];
  /** Pending invites for the selected garden (only when the user owns it). */
  invites: GardenInviteInfo[];
  crops: string[];
  googleEmail: string | null;
  hasPassword: boolean;
  sessions: SessionInfo[];
  pushEndpoints: string[];
  vapidKey: string | null;
};

const SECTIONS: { key: SectionKey; label: string; icon: IconName }[] = [
  { key: "profil", label: "Profil", icon: "user" },
  { key: "zahrady", label: "Moje zahrady", icon: "map" },
  { key: "oznameni", label: "Upozornění", icon: "bell" },
  { key: "vzhled", label: "Vzhled a jednotky", icon: "palette" },
  { key: "ucet", label: "Účet a zabezpečení", icon: "lock" },
  { key: "data", label: "Data a soukromí", icon: "database" },
];

export function Avatar({ url, initials, size }: { url: string | null; initials: string; size: number }) {
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- public storage URL, small avatar
    <img src={url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-primary font-extrabold text-on-primary"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.35) }}
    >
      {initials}
    </span>
  );
}

function SignOutButton({ className }: { className: string }) {
  return (
    <form action={signOutHere} onSubmit={() => clearPageCache()}>
      <button type="submit" className={className}>
        Odhlásit se
      </button>
    </form>
  );
}

export function SettingsView(props: SettingsProps) {
  const { section } = props;
  const active: SectionKey = section ?? "profil";
  const current = SECTIONS.find((s) => s.key === active)!;

  return (
    <div className="flex w-full flex-col gap-5 px-[clamp(16px,3vw,36px)] pt-5 pb-10 sm:pt-7">
      {/* Mobile header: list title or back + section title */}
      <header className="flex min-h-11 items-center gap-1 min-[600px]:hidden">
        {section ? (
          <Link href="/nastaveni" aria-label="Zpět na nastavení" className="flex size-11 items-center justify-center rounded-xl text-ink">
            <Icon name="chevronLeft" size={24} />
          </Link>
        ) : null}
        <h1 className="m-0 ml-1 text-xl font-extrabold tracking-[-0.02em]">{section ? current.label : "Nastavení"}</h1>
      </header>

      {/* Desktop / tablet header */}
      <header className="hidden flex-col gap-1 min-[600px]:flex">
        <p className="eyebrow">Účet {props.name}</p>
        <h1 className="page-title">Nastavení a profil</h1>
      </header>

      {/* Mobile list (no section chosen) */}
      {!section ? (
        <div className="flex flex-col gap-3.5 min-[600px]:hidden">
          <Link href="/nastaveni?sekce=profil" className="flex items-center gap-3.5 rounded-2xl border border-border bg-surface p-4 text-ink no-underline">
            <Avatar url={props.profile.avatar_url} initials={props.initials} size={56} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <strong className="text-[17px]">{props.name}</strong>
              <span className="truncate text-[13px] text-muted">{props.email}</span>
              <span className="text-[13px] font-semibold text-primary-dark">Upravit profil</span>
            </span>
            <Icon name="chevronRight" className="text-muted" />
          </Link>
          <nav aria-label="Sekce nastavení" className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
            {SECTIONS.filter((s) => s.key !== "profil").map((s) => (
              <Link key={s.key} href={`/nastaveni?sekce=${s.key}`} className="flex min-h-[54px] items-center gap-3 border-b border-border px-3.5 text-[15px] font-semibold text-ink no-underline last:border-b-0">
                <span className="flex size-[34px] shrink-0 items-center justify-center rounded-[10px] bg-primary-tint text-primary-dark">
                  <Icon name={s.icon} size={18} />
                </span>
                <span className="flex-1">{s.label}</span>
                <Icon name="chevronRight" className="text-muted" />
              </Link>
            ))}
          </nav>
          <nav aria-label="Další" className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
            {[
              { href: "/kalendar", label: "Kalendář" },
              { href: "/pocasi", label: "Počasí" },
              { href: "/tipy", label: "Tipy a triky" },
            ].map((l) => (
              <Link key={l.href} href={l.href} className="flex min-h-[52px] items-center border-b border-border px-4 text-[15px] font-semibold text-ink no-underline last:border-b-0">
                {l.label}
              </Link>
            ))}
          </nav>
          <SignOutButton className="flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl border border-border-strong bg-surface text-[15px] font-bold text-danger" />
        </div>
      ) : null}

      <div className={`flex-wrap items-start gap-5 ${section ? "flex" : "hidden min-[600px]:flex"}`}>
        <nav aria-label="Sekce nastavení" className="hidden flex-[1_1_200px] flex-col gap-0.5 rounded-2xl border border-border bg-surface p-2 min-[600px]:flex">
          {SECTIONS.map((s) => {
            const on = s.key === active;
            return (
              <Link
                key={s.key}
                href={`/nastaveni?sekce=${s.key}`}
                aria-current={on ? "page" : undefined}
                scroll={false}
                className="flex min-h-[46px] items-center gap-2.5 rounded-[10px] px-3 text-[15px] no-underline"
                style={on ? { background: "var(--color-primary-tint)", color: "var(--color-primary-dark)", fontWeight: 700 } : { color: "var(--color-ink-soft)", fontWeight: 500 }}
              >
                <Icon name={s.icon} size={20} />
                {s.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex min-w-0 flex-[999_1_460px] flex-col gap-4">
          {active === "profil" ? <ProfileSection {...props} /> : null}
          {active === "zahrady" ? <GardensSection {...props} /> : null}
          {active === "oznameni" ? <NotificationsSection {...props} /> : null}
          {active === "vzhled" ? <AppearanceSection {...props} /> : null}
          {active === "ucet" ? <AccountSection {...props} /> : null}
          {active === "data" ? <DataSection {...props} /> : null}
        </div>
      </div>
    </div>
  );
}

export { SignOutButton };
