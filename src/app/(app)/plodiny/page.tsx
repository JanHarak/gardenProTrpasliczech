import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, Page } from "@/components/ui";
import { getAppContext } from "@/lib/app-context";
import { MONTHS_LOC, plural, todayISO } from "@/lib/dates";
import { AutoLoadMore } from "./_components/AutoLoadMore";
import { CatalogSearch, FilterBar, NowToggles, ResetFilters, SortControl } from "./_components/CatalogControls";
import { CropCard } from "./_components/CropCard";
import { filtersToHref, hasActiveFilters, PAGE_SIZE, parseFilters } from "./_lib/filters";
import { fold, loadCatalog, loadUserCropState, sortCatalog, type CatalogCrop } from "./_lib/queries";

export const metadata: Metadata = { title: "Plodiny" };

export default async function PlodinyPage(props: PageProps<"/plodiny">) {
  const filters = parseFilters(await props.searchParams);
  const ctx = await getAppContext();
  const month = Number(todayISO().slice(5, 7));

  let catalog: CatalogCrop[] = [];
  let loadError = false;
  try {
    catalog = await loadCatalog();
  } catch (err) {
    console.error(err);
    loadError = true;
  }
  const user = await loadUserCropState(ctx);
  const sorted = sortCatalog(catalog, filters.sort);

  const q = fold(filters.q.trim());
  const list = sorted.filter((c) => {
    if (q && !fold(`${c.name} ${c.latin_name ?? ""}`).includes(q)) return false;
    if (filters.cat && c.category !== filters.cat) return false;
    if (filters.sowNow && !c.sow.includes(month)) return false;
    if (filters.harvestNow && !c.harvest.includes(month)) return false;
    if (filters.easy && c.difficulty !== "easy") return false;
    if (filters.mine && !user.inGarden.has(c.crop_pk) && !user.growing.has(c.crop_pk)) return false;
    if (filters.favorites && !user.favorites.has(c.crop_pk)) return false;
    return true;
  });
  const shown = list.slice(0, filters.limit);

  // "Teď v listopadu": a few common crops to sow / harvest this month
  const sowNow = sorted.filter((c) => c.sow.includes(month)).slice(0, 3);
  const harvestNow = sorted.filter((c) => c.harvest.includes(month)).slice(0, 3);
  const monthLoc = MONTHS_LOC[month - 1];

  return (
    <Page>
      <header className="flex flex-wrap items-end justify-between gap-3.5">
        <div className="flex flex-col gap-1">
          <p className="eyebrow">
            Katalog · {catalog.length} {plural(catalog.length, "plodina", "plodiny", "plodin")}
          </p>
          <h1 className="page-title">Plodiny</h1>
        </div>
        <CatalogSearch filters={filters} />
      </header>

      <section aria-labelledby="now-h" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary px-[18px] py-4 text-on-primary">
        <div className="flex flex-col gap-0.5">
          <h2 id="now-h" className="m-0 text-base font-bold">
            Teď v {monthLoc}
          </h2>
          <p className="m-0 text-sm text-[var(--color-tip-text)]">
            {sowNow.length || harvestNow.length ? (
              <>
                {sowNow.length ? (
                  <>
                    Sázet můžete <NameLinks crops={sowNow} />.{" "}
                  </>
                ) : null}
                {harvestNow.length ? (
                  <>
                    Sklízet <NameLinks crops={harvestNow} />.
                  </>
                ) : null}
              </>
            ) : (
              "Termíny výsevu a sklizně u plodin doplníme."
            )}
          </p>
        </div>
        <NowToggles filters={filters} />
      </section>

      <FilterBar filters={filters} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
        <div className="flex flex-wrap items-center gap-3">
          <span aria-live="polite">
            Zobrazeno {shown.length} z {list.length}
          </span>
          <SortControl filters={filters} />
        </div>
        <span className="flex gap-3.5" aria-hidden="true">
          <span className="flex items-center gap-1.5">
            <span className="h-[5px] w-3.5 rounded-[3px]" style={{ background: "var(--type-sow-fg)" }} />
            Výsev, výsadba
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-[5px] w-3.5 rounded-[3px]" style={{ background: "var(--type-harvest-fg)" }} />
            Sklizeň
          </span>
        </span>
      </div>

      {loadError ? (
        <EmptyState icon="warning" title="Katalog se nepodařilo načíst">
          Zkuste stránku obnovit za chvíli.
        </EmptyState>
      ) : shown.length ? (
        <>
          <ul className="m-0 grid list-none grid-cols-1 gap-2.5 p-0 min-[600px]:grid-cols-[repeat(auto-fill,minmax(280px,1fr))] min-[600px]:gap-4">
            {shown.map((c) => (
              <li key={c.crop_pk} className="flex">
                <div className="w-full">
                  <CropCard crop={c} month={month} favorite={user.favorites.has(c.crop_pk)} where={user.inGarden.get(c.crop_pk)} />
                </div>
              </li>
            ))}
          </ul>
          {list.length > shown.length ? (
            <AutoLoadMore
              nextHref={filtersToHref({ ...filters, limit: filters.limit + PAGE_SIZE })}
              remaining={list.length - shown.length}
            />
          ) : null}
        </>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-strong p-7 text-center text-muted">
          <p className="m-0">
            {hasActiveFilters(filters) ? "Žádná plodina neodpovídá filtrům. Zkuste některý vypnout." : "Katalog je zatím prázdný."}
          </p>
          {hasActiveFilters(filters) ? <ResetFilters filters={filters} /> : null}
        </div>
      )}
    </Page>
  );
}

function NameLinks({ crops }: { crops: CatalogCrop[] }) {
  return (
    <>
      {crops.map((c, i) => (
        <span key={c.crop_pk}>
          {i > 0 ? (i === crops.length - 1 ? " a " : ", ") : null}
          <Link href={`/plodiny/${c.slug}`} className="font-semibold text-on-primary underline underline-offset-2 hover:text-on-primary">
            {c.name.toLocaleLowerCase("cs-CZ")}
          </Link>
        </span>
      ))}
    </>
  );
}
