import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, Page, PageHeader } from "@/components/ui";
import { requireOnboarded } from "@/lib/app-context";
import { MONTHS, MONTHS_LOC, capitalize, todayISO } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { gardenCrops } from "@/lib/tasks";
import { getForecastSafe } from "@/lib/weather";
import { TipFilters, TipSearch, type TipFilterState } from "./_components/TipFilters";
import { SaveTipButton, TipActions } from "./_components/TipButtons";
import { loadTipContext } from "./_lib/tip-context";
import { TOPIC_KEYS, TOPIC_SLUGS, TOPICS, monthsLabel, readLabel, tipReason, tipScore, tipSteps, topicFromSlug, topicInfo, type WeatherTrigger } from "./_lib/tips";

export const metadata: Metadata = { title: "Tipy a triky" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function TipyPage(props: PageProps<"/tipy">) {
  const ctx = await requireOnboarded();
  const sp = await props.searchParams;
  const topic = topicFromSlug(one(sp.tema));
  const monthNum = Number(one(sp.mesic));
  const filters: TipFilterState = {
    tema: topic ? TOPIC_SLUGS[topic] : "",
    mesic: monthNum >= 1 && monthNum <= 12 ? String(monthNum) : "",
    moje: one(sp.moje) === "1",
    ulozene: one(sp.ulozene) === "1",
    q: one(sp.q).slice(0, 60),
  };

  const supabase = await createClient();
  const [forecast, crops] = await Promise.all([getForecastSafe(ctx.garden.lat, ctx.garden.lon), gardenCrops(ctx)]);
  const [tipCtx, tipsRes, userTipsRes] = await Promise.all([
    loadTipContext(ctx, forecast, crops),
    supabase.from("tips").select("id, slug, title, perex, body, steps, topic, crop_pks, months, weather_trigger, read_minutes"),
    supabase.from("user_tips").select("tip_id, saved, tried").eq("user_id", ctx.userId),
  ]);
  const tips = tipsRes.data ?? [];
  const userTips = new Map((userTipsRes.data ?? []).map((u) => [u.tip_id, u]));

  const allPks = [...new Set(tips.flatMap((t) => t.crop_pks))];
  const { data: cropRows } = allPks.length ? await supabase.from("crops").select("crop_pk, name, slug").in("crop_pk", allPks) : { data: [] };
  const cropName = new Map((cropRows ?? []).map((c) => [c.crop_pk!, { name: c.name ?? "", slug: c.slug }]));

  const today = todayISO();
  const month = Number(today.slice(5, 7));
  const monthLoc = MONTHS_LOC[month - 1];
  const isTriggered = (t: { weather_trigger: string | null }) => !!t.weather_trigger && tipCtx.triggers.has(t.weather_trigger as WeatherTrigger);

  const ranked = [...tips].sort((a, b) => Number(isTriggered(b)) - Number(isTriggered(a)) || tipScore(b, tipCtx) - tipScore(a, tipCtx) || a.title.localeCompare(b.title, "cs"));
  const forYou = ranked.filter((t) => tipScore(t, tipCtx) >= 10).slice(0, 3);

  const q = filters.q.trim().toLocaleLowerCase("cs-CZ");
  const list = ranked.filter((t) => {
    if (topic && t.topic !== topic) return false;
    if (filters.mesic && t.months.length && !t.months.includes(Number(filters.mesic))) return false;
    if (filters.moje && !t.crop_pks.some((pk) => tipCtx.cropNames.has(pk))) return false;
    if (filters.ulozene && !userTips.get(t.id)?.saved) return false;
    if (q) {
      const hay = [t.title, t.perex, t.body, ...t.crop_pks.map((pk) => cropName.get(pk)?.name ?? "")].join(" ").toLocaleLowerCase("cs-CZ");
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const featured = forYou[0] ?? ranked[0] ?? null;

  return (
    <Page>
      <PageHeader eyebrow={`${capitalize(MONTHS[month - 1])} · podle vaší zahrady a počasí`} title="Tipy a triky" actions={<TipSearch filters={filters} />} />

      {tips.length === 0 ? (
        <EmptyState icon="bulb" title="Tipy právě připravujeme">
          Brzy tu najdete praktické rady podle sezóny, počasí a plodin, které pěstujete.
        </EmptyState>
      ) : (
        <>
          {forYou.length ? (
            <section aria-labelledby="fy-h" className="flex flex-col gap-2.5">
              <h2 id="fy-h" className="card-title">
                Pro vás teď
              </h2>
              <ul className="m-0 grid list-none gap-3.5 p-0 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
                {forYou.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={`/tipy/${t.slug}`}
                      className="flex h-full flex-col gap-2 rounded-2xl p-[18px] no-underline"
                      style={{ background: "var(--color-tip-bg)", color: "var(--color-tip-text)" }}
                    >
                      <span className="text-xs font-bold tracking-[0.05em] uppercase" style={{ color: "var(--color-tip-label)" }}>
                        {isTriggered(t) ? "Podle počasí · " : ""}
                        {topicInfo(t.topic).label}
                      </span>
                      <strong className="text-[17px] leading-[1.3]" style={{ color: "var(--color-on-primary)" }}>
                        {t.title}
                      </strong>
                      <span className="text-[13px] leading-[1.45]">Proč teď: {lowerFirst(tipReason(t, tipCtx, monthLoc))}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <TipFilters filters={filters} topics={TOPIC_KEYS.map((k) => ({ slug: TOPIC_SLUGS[k], label: TOPICS[k].label }))} hasCrops={tipCtx.cropNames.size > 0} />

          <div className="flex flex-wrap items-start gap-[18px]">
            <section aria-labelledby="all-h" className="flex min-w-0 flex-[999_1_420px] flex-col gap-3">
              <h2 id="all-h" className="card-title">
                Všechny tipy <span className="font-semibold text-muted">({list.length})</span>
              </h2>
              {list.length ? (
                <ul className="m-0 grid list-none gap-3.5 p-0 [grid-template-columns:repeat(auto-fill,minmax(230px,1fr))]">
                  {list.map((t) => {
                    const ti = topicInfo(t.topic);
                    const ut = userTips.get(t.id);
                    return (
                      <li key={t.id} className="relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface">
                        <Link href={`/tipy/${t.slug}`} className="flex flex-1 flex-col gap-2 px-4 pt-4 pb-3 text-ink no-underline hover:text-ink">
                          <span className="flex flex-wrap gap-1.5 pr-10">
                            <span className="badge" style={{ background: ti.bg, color: ti.fg }}>
                              {ti.label}
                            </span>
                            {isTriggered(t) ? (
                              <span className="badge" style={{ background: "var(--color-warning-bg)", color: "var(--color-warning-text)" }}>
                                Podle počasí
                              </span>
                            ) : null}
                          </span>
                          <strong className="pr-8 text-base leading-[1.3]">{t.title}</strong>
                          <span className="text-sm leading-[1.45] text-ink-soft">{t.perex}</span>
                          <span className="mt-auto text-xs text-muted">
                            {monthsLabel(t.months)} · {readLabel(t.read_minutes)}
                            {ut?.tried ? " · vyzkoušeno" : ""}
                          </span>
                        </Link>
                        <span className="absolute top-1.5 right-1.5">
                          <SaveTipButton tipId={t.id} title={t.title} saved={!!ut?.saved} />
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="m-0 rounded-2xl border border-dashed border-border-strong p-6 text-center text-muted">
                  Žádný tip neodpovídá filtrům. Zkuste jiné slovo nebo téma <Link href="/tipy">Vše</Link>.
                </p>
              )}
            </section>

            {featured ? (
              <aside aria-labelledby="td-h" className="card flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 max-[599px]:hidden">
                <span className="badge self-start" style={{ background: topicInfo(featured.topic).bg, color: topicInfo(featured.topic).fg }}>
                  {topicInfo(featured.topic).label} · {monthsLabel(featured.months)}
                </span>
                <h2 id="td-h" className="m-0 text-[21px] leading-tight font-extrabold tracking-[-0.01em]">
                  <Link href={`/tipy/${featured.slug}`} className="text-ink no-underline hover:text-primary-dark">
                    {featured.title}
                  </Link>
                </h2>
                <p className="m-0 text-[15px] leading-[1.55] text-ink-soft">{featured.perex}</p>
                <p className="m-0 rounded-[10px] bg-primary-tint px-3 py-2.5 text-sm text-ink">
                  <strong>Proč vám:</strong> {tipReason(featured, tipCtx, monthLoc)}
                </p>
                <ol className="m-0 flex list-none flex-col gap-2 p-0">
                  {tipSteps(featured.steps).map((s, i) => (
                    <li key={i} className="flex gap-2.5 text-sm leading-[1.45]">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-tint text-xs font-extrabold text-primary-dark">{i + 1}</span>
                      {s}
                    </li>
                  ))}
                </ol>
                {featured.crop_pks.length ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] font-bold">Plodiny:</span>
                    {featured.crop_pks.map((pk) => {
                      const c = cropName.get(pk);
                      if (!c) return null;
                      return (
                        <Link key={pk} href={c.slug ? `/plodiny/${c.slug}` : "/plodiny"} className="chip min-h-9 text-[13px]">
                          {c.name}
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
                <TipActions tipId={featured.id} tried={!!userTips.get(featured.id)?.tried} />
                <SaveTipButton tipId={featured.id} title={featured.title} saved={!!userTips.get(featured.id)?.saved} variant="full" />
              </aside>
            ) : null}
          </div>
        </>
      )}
    </Page>
  );
}

function lowerFirst(s: string) {
  return s.charAt(0).toLocaleLowerCase("cs-CZ") + s.slice(1);
}
