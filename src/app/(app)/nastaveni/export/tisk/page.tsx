import type { Metadata } from "next";
import Link from "next/link";
import { displayName, getAppContext } from "@/lib/app-context";
import { formatLong, formatWithWeekday, MONTHS } from "@/lib/dates";
import { loadJournal } from "@/lib/export/data";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "./PrintButton";

export const metadata: Metadata = { title: "Deník k tisku", robots: { index: false } };

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Printable journal (Nastavení > Data > Stáhnout deník (PDF)). The browser's
 * "Uložit jako PDF" produces the file. Filters: ?od=YYYY-MM-DD&do=YYYY-MM-DD&zahrada=<id>&fotky=0
 */
export default async function PrintJournalPage({ searchParams }: PageProps<"/nastaveni/export/tisk">) {
  const sp = await searchParams;
  const ctx = await getAppContext();
  const from = typeof sp.od === "string" && ISO.test(sp.od) ? sp.od : undefined;
  const to = typeof sp.do === "string" && ISO.test(sp.do) ? sp.do : undefined;
  const gardenId = typeof sp.zahrada === "string" && ctx.gardens.some((g) => g.id === sp.zahrada) ? sp.zahrada : undefined;
  const withPhotos = sp.fotky !== "0";

  const entries = await loadJournal(ctx.userId, { from, to, gardenId });

  // Private photos → short-lived signed URLs (only own folder).
  const photoUrls = new Map<string, string>();
  if (withPhotos) {
    const paths = [...new Set(entries.flatMap((e) => e.photos))].filter((p) => !/^https?:/.test(p) && p.startsWith(ctx.userId + "/"));
    if (paths.length) {
      const supabase = await createClient();
      for (let i = 0; i < paths.length; i += 100) {
        const { data } = await supabase.storage.from("journal-photos").createSignedUrls(paths.slice(i, i + 100), 60 * 60);
        for (const s of data ?? []) if (s.signedUrl && s.path) photoUrls.set(s.path, s.signedUrl);
      }
    }
  }

  // Group by month
  const groups = new Map<string, typeof entries>();
  for (const e of entries) {
    const key = e.date.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  const harvest = entries.reduce((s, e) => s + (e.harvestKg ?? 0), 0);
  const range = from || to ? `${from ? formatLong(from) : "začátku"} – ${to ? formatLong(to) : "dnes"}` : entries.length ? `${formatLong(entries[0].date)} – ${formatLong(entries[entries.length - 1].date)}` : "";

  return (
    <div id="tisk" className="mx-auto flex w-full max-w-[820px] flex-col gap-6 px-[clamp(16px,3vw,40px)] py-8 text-ink">
      <style>{`
        @page { size: A4; margin: 16mm 14mm; }
        @media print {
          html, body { background: #fff !important; }
          :root { color-scheme: light; }
          body * { visibility: hidden; }
          #tisk, #tisk * { visibility: visible; color: #17251a; }
          #tisk { position: absolute; inset: 0 auto auto 0; width: 100%; max-width: none; padding: 0; }
          .no-print { display: none !important; }
          .entry { break-inside: avoid; }
          .month h2 { break-after: avoid; }
          a { color: inherit; text-decoration: none; }
        }
      `}</style>

      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4">
        <p className="m-0 text-sm text-muted">V dialogu tisku zvolte „Uložit jako PDF“.</p>
        <div className="flex flex-wrap gap-2">
          <Link href="/nastaveni?sekce=data" className="btn btn-secondary">
            Zpět
          </Link>
          <Link href={withPhotos ? "?fotky=0" : "?"} className="btn btn-secondary">
            {withPhotos ? "Bez fotek" : "S fotkami"}
          </Link>
          <PrintButton />
        </div>
      </div>

      <header className="flex flex-col gap-1 border-b-2 border-primary pb-4">
        <p className="eyebrow">GardenPro Trpasliczech · zahrádkářský deník</p>
        <h1 className="page-title">{gardenId ? ctx.gardens.find((g) => g.id === gardenId)?.name : "Můj deník"}</h1>
        <p className="m-0 text-sm text-muted">
          {displayName(ctx.profile)}
          {range ? ` · ${range}` : ""} · {entries.length} {entries.length === 1 ? "zápis" : entries.length >= 2 && entries.length <= 4 ? "zápisy" : "zápisů"}
          {harvest > 0 ? ` · sklizeň ${harvest.toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} kg` : ""}
        </p>
      </header>

      {!entries.length ? <p className="text-muted">V deníku zatím nejsou žádné zápisy.</p> : null}

      {[...groups.entries()].map(([month, list]) => {
        const [y, m] = month.split("-").map(Number);
        return (
          <section key={month} className="month flex flex-col gap-3">
            <h2 className="m-0 text-lg font-bold capitalize text-primary-dark">
              {MONTHS[m - 1]} {y}
            </h2>
            {list.map((e) => (
              <article key={e.id} className="entry flex flex-col gap-1.5 border-b border-border pb-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px] text-muted">
                  <strong className="text-sm text-ink">{formatWithWeekday(e.date)}</strong>
                  <span>{e.time}</span>
                  <span className="font-bold text-primary-dark">{e.typeLabel}</span>
                  {[e.crop, e.item, e.weather].filter(Boolean).map((x) => (
                    <span key={x}>{x}</span>
                  ))}
                  {e.harvestKg ? <span>{e.harvestKg.toLocaleString("cs-CZ")} kg</span> : null}
                </div>
                <p className="m-0 whitespace-pre-line text-[15px] leading-relaxed">{e.text}</p>
                {withPhotos && e.photos.length ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {e.photos.map((p) => {
                      const src = /^https?:/.test(p) ? p : photoUrls.get(p);
                      return src ? (
                        // eslint-disable-next-line @next/next/no-img-element -- signed storage URL for printing
                        <img key={p} src={src} alt="" className="h-28 w-auto rounded-lg object-cover" loading="eager" />
                      ) : null;
                    })}
                  </div>
                ) : null}
              </article>
            ))}
          </section>
        );
      })}
    </div>
  );
}
