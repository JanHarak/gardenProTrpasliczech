import { ThemeToggle } from "@/components/ThemeToggle";
import { BrandName } from "@/components/BrandName";
import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/icons";

/** Logo + wordmark linking to the landing page. */
export function Brand({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <Link href="/" className={`flex min-h-11 items-center gap-2.5 no-underline ${className}`}>
      <LogoMark size={size} />
      <BrandName className="text-[clamp(19px,2.4vw,22px)]" />
    </Link>
  );
}

/** Header of public pages (landing, legal texts, offline). */
export function PublicHeader({ nav = false, auth = true }: { nav?: boolean; auth?: boolean }) {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-[clamp(16px,3vw,32px)] py-3.5">
        <Brand />
        {nav ? (
          <nav aria-label="Hlavní menu" className="hidden flex-wrap gap-1 lg:flex">
            {[
              ["#funkce", "Funkce"],
              ["#jak", "Jak to funguje"],
              ["#planovac", "Plánovač"],
              ["#plodiny", "Plodiny"],
            ].map(([href, label]) => (
              <a key={href} href={href} className="inline-flex min-h-11 items-center px-3 text-[15px] font-medium text-ink-soft no-underline hover:text-primary">
                {label}
              </a>
            ))}
          </nav>
        ) : null}
        <div className="flex items-center gap-2">
        <ThemeToggle compact />
        {auth ? (
          <div className="flex gap-2">
            <Link href="/prihlaseni" className="btn btn-ghost px-4 text-primary-dark">
              Přihlásit se
            </Link>
            <Link href="/prihlaseni?rezim=registrace" className="btn btn-primary hidden min-[600px]:inline-flex">
              Vytvořit účet
            </Link>
          </div>
        ) : null}
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-4 px-[clamp(16px,3vw,32px)] py-7 text-sm text-muted">
        <span className="font-extrabold text-primary">GardenPro Trpasliczech</span>
        <nav aria-label="Patička" className="flex flex-wrap gap-x-[18px] gap-y-1">
          <Link href="/#funkce" className="inline-flex min-h-11 items-center text-ink-soft no-underline hover:text-primary">
            O aplikaci
          </Link>
          <Link href="/ochrana-udaju" className="inline-flex min-h-11 items-center text-ink-soft no-underline hover:text-primary">
            Ochrana osobních údajů
          </Link>
          <Link href="/podminky" className="inline-flex min-h-11 items-center text-ink-soft no-underline hover:text-primary">
            Podmínky užívání
          </Link>
        </nav>
        <span className="inline-flex min-h-11 items-center">© {new Date().getFullYear()} GardenPro Trpasliczech</span>
      </div>
    </footer>
  );
}

/** Header + content + footer for simple public pages. */
export function PublicShell({ children, narrow = false, auth = true }: { children: ReactNode; narrow?: boolean; auth?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-ink">
      <PublicHeader auth={auth} />
      <main id="obsah" className={`mx-auto w-full flex-1 px-[clamp(16px,3vw,32px)] py-[clamp(28px,5vw,56px)] ${narrow ? "max-w-[760px]" : "max-w-[1200px]"}`}>
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}
