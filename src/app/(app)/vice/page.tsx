import { ThemeToggle } from "@/components/ThemeToggle";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { Page, PageHeader } from "@/components/ui";
import { displayName, initials, requireOnboarded } from "@/lib/app-context";
import { signOut } from "@/app/prihlaseni/actions";

export const metadata: Metadata = { title: "Více" };

const LINKS: { href: string; label: string; hint: string; icon: IconName }[] = [
  { href: "/kalendar", label: "Kalendář", hint: "Úkoly, svátky, jmeniny a fáze Měsíce", icon: "calendar" },
  { href: "/pocasi", label: "Počasí", hint: "Předpověď, výstrahy ČHMÚ a rady pro zahradu", icon: "cloud" },
  { href: "/tipy", label: "Tipy a triky", hint: "Rady podle sezóny a vašich plodin", icon: "bulb" },
  { href: "/nastaveni", label: "Nastavení", hint: "Profil, zahrady, upozornění a vzhled", icon: "settings" },
];

/** Mobile "Více" menu (docs: Více obsahuje profil, nastavení, kalendář, počasí a tipy). */
export default async function VicePage() {
  const ctx = await requireOnboarded();
  return (
    <Page>
      <div className="mx-auto flex w-full max-w-[640px] flex-col gap-6">
      <PageHeader title="Více" />

      <Link href="/nastaveni" aria-label={`Profil a nastavení: ${displayName(ctx.profile)}`} className="card flex items-center gap-3.5 text-ink no-underline hover:text-ink">
        {ctx.profile.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ctx.profile.avatar_url} alt="" width={48} height={48} className="size-12 shrink-0 rounded-full object-cover" />
        ) : (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-base font-bold text-on-primary" aria-hidden="true">
            {initials(ctx.profile)}
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col">
          <strong className="truncate text-base">{displayName(ctx.profile)}</strong>
          <span className="truncate text-[13px] text-muted">{ctx.email ?? ctx.garden.name}</span>
        </span>
        <Icon name="chevronRight" size={20} className="text-muted" />
      </Link>

      <nav aria-label="Další sekce">
        <ul className="card m-0 flex list-none flex-col p-1.5">
          {LINKS.map((l) => (
            <li key={l.href} className="border-b border-border last:border-0">
              <Link href={l.href} className="flex min-h-[60px] items-center gap-3.5 rounded-[12px] px-3 py-2 text-ink no-underline hover:bg-surface-alt hover:text-ink">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-primary-dark">
                  <Icon name={l.icon} size={22} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[15px] font-semibold">{l.label}</span>
                  <span className="text-[13px] text-muted">{l.hint}</span>
                </span>
                <Icon name="chevronRight" size={20} className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="vice-motiv" className="card flex flex-col gap-3">
        <h2 id="vice-motiv" className="card-title">Vzhled</h2>
        <ThemeToggle className="w-full justify-between [&>button]:flex-1" />
      </section>

      <form action={signOut}>
        <button type="submit" className="btn btn-danger w-full">
          <Icon name="logout" size={18} />
          Odhlásit
        </button>
      </form>
      </div>
    </Page>
  );
}
