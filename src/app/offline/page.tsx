import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Brand } from "@/components/public/PublicShell";
import { RetryButton } from "./RetryButton";

export const metadata: Metadata = { title: "Jste offline", robots: { index: false } };

/**
 * Fallback served by the service worker when a page is not cached and the
 * network is down. Kept static: no data, no auth.
 */
export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-ink">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1200px] items-center px-[clamp(16px,3vw,32px)] py-3">
          <Brand size={30} />
        </div>
      </header>
      <main id="obsah" className="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center gap-5 px-5 py-12 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary-tint text-primary">
          <Icon name="cloud" size={32} />
        </span>
        <h1 className="page-title">Jste offline</h1>
        <p className="m-0 text-base leading-relaxed text-ink-soft">
          Na zahradě bývá slabý signál. Stránky, které jste nedávno otevřeli (přehled, kalendář, plodiny), fungují i bez připojení. Nové zápisy do deníku se uloží a
          odešlou, jakmile budete znovu online.
        </p>
        <RetryButton />
        <nav aria-label="Dostupné offline" className="flex flex-wrap justify-center gap-2">
          <Link href="/prehled" className="chip min-h-11">
            Přehled
          </Link>
          <Link href="/denik" className="chip min-h-11">
            Deník
          </Link>
          <Link href="/kalendar" className="chip min-h-11">
            Kalendář
          </Link>
          <Link href="/plodiny" className="chip min-h-11">
            Plodiny
          </Link>
        </nav>
      </main>
    </div>
  );
}
