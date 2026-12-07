import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Icon } from "@/components/icons";
import { EmptyState, Page, TypeBadge } from "@/components/ui";
import { getAppContext } from "@/lib/app-context";
import { addDays, formatNumber, formatShort, MONTHS, parseISO, todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { Crop } from "@/lib/types";
import { CropFlagButton } from "../_components/CropFlagButton";
import { CropTabs } from "../_components/CropTabs";
import { CATEGORY_TINT, categoryLabel, cropIcon, difficultyLabel, monthRangeText, parseStages, parseSteps, parseTips } from "../_lib/crop-format";

const ROTATION_LABELS: Record<string, string> = {
  brassica: "košťálová",
  fruiting: "plodová",
  root: "kořenová",
  legume: "luštěnina",
  allium: "cibulová",
  leafy: "listová",
  perennial: "vytrvalá",
};

const getCrop = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data } = await supabase.from("crops").select("*").eq("slug", slug).maybeSingle();
  return data;
});

export async function generateMetadata(props: PageProps<"/plodiny/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const crop = await getCrop(decodeURIComponent(slug));
  return { title: crop?.name ?? "Plodina" };
}

export default async function PlodinaPage(props: PageProps<"/plodiny/[slug]">) {
  const { slug } = await props.params;
  const crop = await getCrop(decodeURIComponent(slug));
  if (!crop || crop.crop_pk == null) notFound();
  const pk = crop.crop_pk;
  const ctx = await getAppContext();
  const supabase = await createClient();
  const today = todayISO();
  const month = Number(today.slice(5, 7));

  const { data: items } = ctx.garden
    ? await supabase.from("garden_items").select("id, name").eq("garden_id", ctx.garden.id)
    : { data: [] as { id: string; name: string }[] };
  const itemIds = (items ?? []).map((i) => i.id);
  const itemName = new Map((items ?? []).map((i) => [i.id, i.name]));

  const [protection, storage, sources, neighbors, userCrop, plantings, journal, similar] = await Promise.all([
    supabase.from("crop_protection").select("*").eq("crop_pk", pk).order("id"),
    supabase.from("crop_storage").select("*").eq("crop_pk", pk).order("id"),
    supabase.from("crop_sources").select("*").eq("crop_pk", pk).order("id"),
    supabase.from("crop_neighbors").select("*").or(`crop_pk.eq.${pk},other_crop_pk.eq.${pk}`),
    supabase.from("user_crops").select("favorite, growing").eq("user_id", ctx.userId).eq("crop_pk", pk).maybeSingle(),
    itemIds.length
      ? supabase.from("plantings").select("*").eq("crop_pk", pk).in("garden_item_id", itemIds).order("year", { ascending: false }).order("planted_on", { ascending: false, nullsFirst: false })
      : Promise.resolve({ data: [] as never[] }),
    supabase.from("journal_entries").select("id, occurred_at, type, text, garden_item_id, weather, harvest_kg").eq("user_id", ctx.userId).eq("crop_pk", pk).order("occurred_at", { ascending: false }).limit(10),
    similarCrops(crop),
  ]);

  // neighbours: relation stored in either direction
  const nbRows = neighbors.data ?? [];
  const nbIds = [...new Set(nbRows.map((n) => (n.crop_pk === pk ? n.other_crop_pk : n.crop_pk)))];
  const { data: nbCrops } = nbIds.length ? await supabase.from("crops").select("crop_pk, name, slug").in("crop_pk", nbIds) : { data: [] };
  const nbById = new Map((nbCrops ?? []).map((c) => [c.crop_pk!, c]));
  const nb = (rel: "good" | "bad") =>
    [...new Map(nbRows.filter((n) => n.relation === rel).map((n) => {
      const other = n.crop_pk === pk ? n.other_crop_pk : n.crop_pk;
      return [other, { id: other, note: n.note, crop: nbById.get(other) }] as const;
    })).values()].filter((x) => x.crop?.name);
  const good = nb("good");
  const bad = nb("bad");

  const category = crop.category ?? "vegetable";
  const tint = CATEGORY_TINT[category];
  const sow = crop.sow_months ?? [];
  const harvest = crop.harvest_months ?? [];
  const care = crop.care_months ?? [];
  const drying = crop.drying_months ?? [];
  const sowNow = sow.includes(month);
  const harvestNow = harvest.includes(month);
  const lastChance = sowNow && !sow.includes(month === 12 ? 1 : month + 1);
  const diff = difficultyLabel(crop.difficulty);
  const rot = crop.rotation_group ? ROTATION_LABELS[crop.rotation_group] : null;
  const steps = parseSteps(crop.steps);
  const tips = parseTips(crop.tips);
  const stages = parseStages(crop.growth_stages);
  const favorite = userCrop.data?.favorite ?? false;
  const growing = userCrop.data?.growing ?? false;
  const planting = (plantings.data ?? [])[0] ?? null;

  const spacing =
    crop.row_spacing_cm && crop.spacing_cm
      ? `${crop.row_spacing_cm} × ${crop.spacing_cm} cm`
      : crop.spacing_cm
        ? `${crop.spacing_cm} cm`
        : crop.row_spacing_cm
          ? `řádky ${crop.row_spacing_cm} cm`
          : null;
  const ph = crop.ph_min && crop.ph_max ? (crop.ph_min === crop.ph_max ? crop.ph_min : `${crop.ph_min}–${crop.ph_max}`) : crop.ph_min ?? crop.ph_max;
  const facts: [string, string | null][] = [
    ["Sázení", monthRangeText(sow)],
    ["Sklizeň", monthRangeText(harvest)],
    ["Spon", spacing],
    ["Hloubka", crop.depth_cm != null ? `${formatNumber(crop.depth_cm)} cm` : null],
    ["Stanoviště", crop.site],
    ["Půda", crop.soil],
    ["Zálivka", crop.watering],
    ["Mrazuvzdornost", crop.frost_hardiness],
    ["pH půdy", ph],
    ["Klíčení", crop.germination_days ? `${crop.germination_days} dní` : null],
    ["Do sklizně", crop.harvest_days ? `${crop.harvest_days} dní` : null],
    ["Výnos", crop.yield_kg_per_m2 != null ? `${formatNumber(crop.yield_kg_per_m2)} kg/m²` : null],
  ];
  const shownFacts = facts.filter(([, v]) => v);

  const calRows = [
    { label: "Sázení", months: sow, color: "var(--type-sow-fg)" },
    { label: "Péče", months: care, color: "var(--color-frost)" },
    { label: "Sklizeň", months: harvest, color: "var(--type-harvest-fg)" },
    { label: "Sušení", months: drying, color: "#C9A66B" },
  ].filter((r, i) => r.months.length || i < 3);
  const hasCalendar = sow.length + harvest.length + care.length + drying.length > 0;

  const overview = (
    <>
      {shownFacts.length ? (
        <dl className="m-0 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5">
          {shownFacts.map(([k, v]) => (
            <div key={k} className="flex flex-col gap-1 rounded-[14px] border border-border bg-surface p-3.5">
              <dt className="text-[13px] text-muted">{k}</dt>
              <dd className="m-0 text-[15px] leading-snug font-bold">{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <section aria-labelledby="cal-h" className="card flex flex-col gap-3 !p-[18px]">
        <h2 id="cal-h" className="card-title">
          Kalendář pěstování
        </h2>
        {hasCalendar ? (
          <>
            <ul className="sr-only">
              {calRows.map((r) => (
                <li key={r.label}>
                  {r.label}: {monthRangeText(r.months) ?? "není"}
                </li>
              ))}
            </ul>
            <div className="overflow-x-auto" aria-hidden="true">
              <div className="flex min-w-[560px] flex-col gap-2">
                <div className="grid grid-cols-[110px_repeat(12,minmax(0,1fr))] gap-[3px] text-center text-xs font-bold text-muted">
                  <span />
                  {["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"].map((n, i) => (
                    <span key={n} className={i + 1 === month ? "text-primary-dark" : ""}>
                      {n}
                    </span>
                  ))}
                </div>
                {calRows.map((r) => (
                  <div key={r.label} className="grid grid-cols-[110px_repeat(12,minmax(0,1fr))] items-center gap-[3px]">
                    <span className="text-sm font-semibold">{r.label}</span>
                    {Array.from({ length: 12 }, (_, i) => (
                      <span
                        key={i}
                        className="h-[18px] rounded-[5px]"
                        style={{ background: r.months.includes(i + 1) ? r.color : i + 1 === month ? "var(--color-primary-tint)" : "var(--color-segment)" }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <p className="m-0 text-sm text-muted">Termíny doplníme. Plodinu teprve zpracováváme do kalendáře.</p>
        )}
        {crop.sowing_text ? <p className="m-0 text-sm leading-relaxed text-ink-soft">{crop.sowing_text}</p> : null}
      </section>

      {good.length || bad.length ? (
        <section aria-label="Sousedé v záhonu" className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
          <NeighborBox title="Dobří sousedé" tone="good" list={good} />
          <NeighborBox title="Nesázet vedle" tone="bad" list={bad} />
        </section>
      ) : null}

      {tips.length ? (
        <section aria-labelledby="tips-h" className="flex flex-col gap-2.5">
          <h2 id="tips-h" className="card-title">
            Tipy a triky
          </h2>
          <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 p-0">
            {tips.map((t, i) => (
              <li key={i} className="flex flex-col gap-1.5 rounded-2xl border border-border bg-surface p-4">
                {t.title ? <strong className="text-[15px]">{t.title}</strong> : null}
                <span className="text-sm leading-normal text-ink-soft">{t.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {storage.data?.length ? (
        <section aria-labelledby="store-h" className="card flex flex-col gap-3 !p-[18px]">
          <h2 id="store-h" className="card-title">
            Uskladnění
          </h2>
          {storage.data.map((s) => (
            <dl key={s.id} className="m-0 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-x-4 gap-y-2 text-sm">
              {s.temperature_c ? <Fact k="Teplota" v={`${s.temperature_c} °C`} /> : null}
              {s.relative_humidity_pct ? <Fact k="Vlhkost" v={`${s.relative_humidity_pct} %`} /> : null}
              {s.shelf_life ? <Fact k="Vydrží" v={s.shelf_life} /> : null}
              {s.usage ? <Fact k="Využití" v={s.usage} wide /> : null}
            </dl>
          ))}
        </section>
      ) : null}

      {sources.data?.length ? (
        <section aria-labelledby="src-h" className="flex flex-col gap-1.5">
          <h2 id="src-h" className="m-0 text-[15px] font-bold">
            Zdroje
          </h2>
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] text-muted">
            {sources.data.map((s) => (
              <li key={s.id}>
                {[s.topic, s.organization].filter(Boolean).join(" · ")}
                {s.url && /^https?:\/\//.test(s.url) ? (
                  <>
                    {" – "}
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all">
                      {hostOf(s.url)}
                    </a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );

  const growTab = steps.length ? (
    <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3.5 rounded-2xl border border-border bg-surface p-4">
          <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-primary-tint font-extrabold text-primary-dark">{i + 1}</span>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <strong className="text-base">{s.title}</strong>
              {s.when ? <span className="text-[13px] font-semibold text-primary">{s.when}</span> : null}
            </div>
            {s.text ? <p className="m-0 text-[15px] leading-relaxed text-ink-soft">{s.text}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  ) : crop.sowing_text ? (
    <div className="card">
      <p className="m-0 text-[15px] leading-relaxed text-ink-soft">{crop.sowing_text}</p>
    </div>
  ) : (
    <EmptyState icon="sprout" title="Postup doplníme">
      Návod krok za krokem pro tuto plodinu zatím připravujeme.
    </EmptyState>
  );

  const pestsTab = protection.data?.length ? (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {protection.data.map((p) => (
        <li key={p.id} className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 rounded-2xl border border-border bg-surface p-4">
          <div className="flex flex-col gap-1">
            <strong className="text-base">{p.problem ?? "Problém"}</strong>
            {p.symptoms ? (
              <p className="m-0 text-sm leading-normal text-ink-soft">
                <span className="font-bold">Jak poznat: </span>
                {p.symptoms}
              </p>
            ) : null}
            {p.source_url && /^https?:\/\//.test(p.source_url) ? (
              <a href={p.source_url} target="_blank" rel="noopener noreferrer" className="text-[13px]">
                Zdroj: {hostOf(p.source_url)}
              </a>
            ) : null}
          </div>
          {p.prevention ? (
            <p className="m-0 rounded-xl bg-primary-tint p-3 text-sm leading-normal text-ink">
              <span className="font-bold">Prevence: </span>
              {p.prevention}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  ) : (
    <EmptyState icon="shield" title="Bez záznamů">
      K této plodině zatím nemáme popsané choroby ani škůdce.
    </EmptyState>
  );

  const diaryTab = (
    <div className="flex flex-col gap-2.5">
      {journal.data?.length ? (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {journal.data.map((j) => {
            const temp = j.weather && typeof j.weather === "object" && !Array.isArray(j.weather) && typeof j.weather.temp === "number" ? j.weather.temp : null;
            const meta = [
              formatShort(j.occurred_at.slice(0, 10)),
              j.garden_item_id ? itemName.get(j.garden_item_id) : null,
              temp != null ? `${Math.round(temp)} °C` : null,
            ].filter(Boolean);
            return (
              <li key={j.id} className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4">
                <span className="flex flex-wrap items-center gap-2 text-[13px] font-bold text-primary">
                  {meta.join(" · ")}
                  <TypeBadge type={j.type} />
                </span>
                <p className="m-0 text-[15px] text-ink">{j.text}</p>
                {j.harvest_kg ? <span className="text-sm text-ink-soft">Sklizeno {formatNumber(j.harvest_kg)} kg</span> : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="m-0 rounded-xl border border-dashed border-border-strong p-4 text-sm text-muted">K této plodině zatím nemáte žádný zápis.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Link href={`/denik?plodina=${pk}`} className="btn btn-primary">
          <Icon name="plus" size={18} />
          Zapsat do deníku
        </Link>
        <Link href={`/denik?plodina=${pk}`} className="btn btn-secondary">
          Otevřít deník
        </Link>
      </div>
    </div>
  );

  // "Ve vaší zahradě": growth timeline from the planting date
  const plantedOn = planting?.planted_on ?? null;
  let timeline: { name: string; when: string; state: "done" | "now" | "todo" }[] = [];
  let expected: string | null = null;
  if (stages.length && plantedOn) {
    const bounds = [plantedOn];
    for (const s of stages) bounds.push(addDays(bounds[bounds.length - 1], Math.max(1, s.days)));
    timeline = stages.map((s, i) => {
      const start = bounds[i];
      const stop = bounds[i + 1];
      const state = today >= stop ? "done" : today >= start ? "now" : "todo";
      return { name: s.name, when: `${formatShort(start)} – ${formatShort(stop)}`, state };
    });
    const end = parseISO(bounds[bounds.length - 1]);
    expected = `${MONTHS[end.getMonth()]} ${end.getFullYear()}`;
  } else if (harvest.length) {
    const next = [...harvest].sort((a, b) => ((a - month + 12) % 12) - ((b - month + 12) % 12))[0];
    expected = `${MONTHS[next - 1]}${next < month ? ` ${Number(today.slice(0, 4)) + 1}` : ""}`;
  }

  return (
    <Page>
      <nav aria-label="Drobečková navigace" className="flex flex-wrap items-center gap-2 text-sm">
        <Link href="/plodiny" className="inline-flex min-h-11 items-center font-semibold no-underline">
          Plodiny
        </Link>
        <span className="text-muted" aria-hidden="true">
          /
        </span>
        <Link href={`/plodiny?kategorie=${{ vegetable: "zelenina", fruit: "ovoce", herb: "bylinky", flower: "kvetiny" }[category]}`} className="inline-flex min-h-11 items-center text-muted no-underline">
          {categoryLabel(category)}
        </Link>
        <span className="text-muted" aria-hidden="true">
          /
        </span>
        <span className="font-semibold" aria-current="page">
          {crop.name}
        </span>
      </nav>

      <section aria-labelledby="crop-h" className="flex flex-wrap gap-6 rounded-[20px] border border-border bg-surface p-5 sm:p-6">
        <span className="flex size-28 shrink-0 items-center justify-center rounded-[20px] sm:size-40" style={{ background: tint.bg, color: tint.fg }}>
          <Icon name={cropIcon(crop.icon, category)} size={72} strokeWidth={1.3} />
        </span>
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {sowNow ? (
              <span className="badge" style={{ background: "var(--type-sow-bg)", color: "var(--type-sow-fg)" }}>
                Sázet teď{lastChance ? " · poslední šance" : ""}
              </span>
            ) : null}
            {harvestNow ? (
              <span className="badge" style={{ background: "var(--type-harvest-bg)", color: "var(--type-harvest-fg)" }}>
                Sklízet teď
              </span>
            ) : null}
            <span className="badge bg-segment font-semibold text-ink-soft">
              {categoryLabel(category)}
              {rot ? ` · ${rot}` : ""}
            </span>
            {diff ? <span className="badge bg-segment font-semibold text-ink-soft">{diff}</span> : null}
            {growing ? <span className="badge bg-primary-tint text-primary-dark">Pěstujete</span> : null}
          </div>
          <div>
            <h1 id="crop-h" className="m-0 text-[clamp(28px,3.4vw,38px)] leading-tight font-extrabold tracking-[-0.02em]">
              {crop.name}
            </h1>
            {crop.latin_name ? <p className="mt-1 mb-0 text-[15px] text-muted italic">{crop.latin_name}</p> : null}
          </div>
          {crop.short_description ? <p className="m-0 max-w-[60ch] text-base leading-relaxed text-ink-soft">{crop.short_description}</p> : null}
          <div className="flex flex-wrap items-start gap-2.5">
            <Link href={`/planovac?plodina=${pk}`} className="btn btn-primary">
              <Icon name="map" size={18} />
              Přidat do záhonu
            </Link>
            <CropFlagButton cropPk={pk} cropName={crop.name ?? ""} field="growing" initial={growing} />
            <CropFlagButton cropPk={pk} cropName={crop.name ?? ""} field="favorite" initial={favorite} />
            <Link href={`/denik?plodina=${pk}`} className="btn btn-secondary">
              <Icon name="journal" size={18} className="text-primary" />
              Zapsat do deníku
            </Link>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_440px] flex-col gap-4">
          <CropTabs
            label="Sekce plodiny"
            tabs={[
              { id: "prehled", label: "Přehled", content: overview },
              { id: "pestovani", label: "Pěstování krok za krokem", content: growTab },
              { id: "ochrana", label: `Choroby a škůdci${protection.data?.length ? ` (${protection.data.length})` : ""}`, content: pestsTab },
              { id: "denik", label: "Můj deník", content: diaryTab },
            ]}
          />
        </div>

        <aside aria-label="Ve vaší zahradě a podobné plodiny" className="flex min-w-0 flex-[1_1_280px] flex-col gap-3.5">
          <section aria-labelledby="mine-h" className="card flex flex-col gap-3.5 !p-[18px]">
            <div className="flex flex-col gap-0.5">
              <h2 id="mine-h" className="card-title">
                Ve vaší zahradě
              </h2>
              <span className="text-sm text-muted">
                {planting
                  ? [
                      itemName.get(planting.garden_item_id),
                      planting.plant_count ? `${planting.plant_count} ks` : null,
                      plantedOn ? `zasazeno ${formatShort(plantedOn)}` : `sezóna ${planting.year}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : growing
                    ? "Plodinu pěstujete, zatím ale není v žádném záhonu."
                    : "Plodinu zatím nepěstujete."}
              </span>
            </div>

            {timeline.length ? (
              <ol className="m-0 flex list-none flex-col p-0" aria-label="Fáze růstu">
                {timeline.map((g, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="flex w-5 shrink-0 flex-col items-center" aria-hidden="true">
                      <span
                        className="mt-0.5 size-4 rounded-full border-[3px]"
                        style={{
                          borderColor: g.state === "todo" ? "var(--color-switch-off)" : "var(--color-primary)",
                          background: g.state === "done" ? "var(--color-primary)" : "var(--color-surface)",
                        }}
                      />
                      <span
                        className="min-h-[18px] w-0.5 flex-1"
                        style={{ background: i === timeline.length - 1 ? "transparent" : g.state === "done" ? "var(--color-primary)" : "var(--color-border)" }}
                      />
                    </span>
                    <span className="flex flex-col pb-3">
                      <span className={`text-sm ${g.state === "now" ? "font-bold text-ink" : g.state === "todo" ? "font-medium text-muted" : "font-medium text-ink"}`}>
                        {g.name}
                        {g.state === "now" ? " · teď" : ""}
                        <span className="sr-only">{g.state === "done" ? " (hotovo)" : g.state === "todo" ? " (čeká)" : ""}</span>
                      </span>
                      <span className="text-xs text-muted">{g.when}</span>
                    </span>
                  </li>
                ))}
              </ol>
            ) : stages.length ? (
              <div className="flex flex-col gap-1.5">
                <h3 className="m-0 text-sm font-bold">Fáze růstu</h3>
                <ol className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
                  {stages.map((s, i) => (
                    <li key={i} className="flex justify-between gap-2">
                      <span>{s.name}</span>
                      {s.days ? <span className="text-muted">{s.days} dní</span> : null}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {expected && (planting || growing) ? (
              <p className="m-0 rounded-xl bg-primary-tint p-3 text-sm text-ink">
                <strong>Očekávaná sklizeň:</strong> {expected}
              </p>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <Link href={`/planovac?plodina=${pk}`} className="btn btn-secondary !px-2 text-[13px]">
                V plánovači
              </Link>
              <Link href={`/denik?plodina=${pk}`} className="btn btn-primary !px-2 text-[13px]">
                + Zápis
              </Link>
            </div>
          </section>

          {similar.length ? (
            <section aria-labelledby="sim-h" className="card flex flex-col gap-2 !p-[18px]">
              <h2 id="sim-h" className="m-0 text-[15px] font-bold">
                Podobné plodiny
              </h2>
              {similar.map((s) => (
                <Link
                  key={s.crop_pk}
                  href={`/plodiny/${s.slug}`}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-[10px] bg-surface-alt px-3 text-sm font-semibold text-ink no-underline hover:text-ink"
                >
                  {s.name}
                  {difficultyLabel(s.difficulty) ? <span className="font-medium text-muted">{difficultyLabel(s.difficulty)}</span> : null}
                </Link>
              ))}
            </section>
          ) : null}
        </aside>
      </div>
    </Page>
  );
}

function NeighborBox({ title, tone, list }: { title: string; tone: "good" | "bad"; list: { id: number; note: string | null; crop: { name: string | null; slug: string | null } | undefined }[] }) {
  const s =
    tone === "good"
      ? { bg: "var(--color-primary-tint)", bd: "var(--color-border)", fg: "var(--color-primary-dark)" }
      : { bg: "var(--color-warning-bg)", bd: "var(--color-warning-border)", fg: "var(--color-warning-text)" };
  return (
    <div className="flex flex-col gap-2 rounded-2xl border p-4" style={{ background: s.bg, borderColor: s.bd }}>
      <h2 className="m-0 text-[15px] font-bold" style={{ color: s.fg }}>
        {title}
      </h2>
      {list.length ? (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
          {list.map((n) => (
            <li key={n.id}>
              <Link
                href={`/plodiny/${n.crop!.slug}`}
                title={n.note ?? undefined}
                className="inline-flex min-h-9 items-center rounded-full bg-surface px-3 text-sm font-semibold text-ink no-underline hover:text-primary-dark"
              >
                {n.crop!.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-muted">Žádné známé.</p>
      )}
    </div>
  );
}

function Fact({ k, v, wide = false }: { k: string; v: string; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-full" : ""}>
      <dt className="text-[13px] text-muted">{k}</dt>
      <dd className="m-0 font-semibold">{v}</dd>
    </div>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

async function similarCrops(crop: Crop) {
  const supabase = await createClient();
  let q = supabase.from("crops").select("crop_pk, name, slug, difficulty, is_common").neq("crop_pk", crop.crop_pk!);
  if (crop.rotation_group && crop.rotation_group !== "other") q = q.eq("rotation_group", crop.rotation_group);
  else if (crop.family) q = q.eq("family", crop.family);
  else q = q.eq("category", crop.category ?? "vegetable");
  const { data } = await q.order("is_common", { ascending: false }).order("name").limit(3);
  return (data ?? []).filter((c) => c.name && c.slug);
}
