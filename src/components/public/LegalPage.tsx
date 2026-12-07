import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { PublicShell } from "./PublicShell";

/** Layout for legal texts (draft until reviewed by a lawyer). */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <PublicShell narrow>
      <article className="flex flex-col gap-6 text-[16px] leading-relaxed text-ink-soft [&_h2]:m-0 [&_h2]:mt-2 [&_h2]:text-[21px] [&_h2]:font-bold [&_h2]:text-ink [&_li]:mb-1.5 [&_p]:m-0 [&_ul]:m-0 [&_ul]:pl-5">
        <header className="flex flex-col gap-3">
          <h1 className="page-title text-ink">{title}</h1>
          <p className="caption">Poslední úprava: {updated}</p>
          <div role="note" className="flex items-start gap-3 rounded-[14px] border border-warning-border bg-warning-bg px-4 py-3 text-sm text-warning-text">
            <Icon name="info" size={20} className="mt-px shrink-0" />
            <span>
              <strong>Pracovní verze.</strong> Text je zatím návrh a před spuštěním aplikace ho ještě zkontroluje právník. Může se změnit.
            </span>
          </div>
        </header>
        {children}
      </article>
    </PublicShell>
  );
}
