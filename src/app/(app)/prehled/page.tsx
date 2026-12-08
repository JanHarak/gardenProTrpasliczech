import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { GardenSwitcher } from "@/components/shell/GardenSwitcher";
import { AlertBar, Card, CardLink, CropTile, EmptyState, LegendDot, Page, PageHeader, TypeBadge } from "@/components/ui";
import { displayName, requireOnboarded, vocative } from "@/lib/app-context";
import {
  MONTHS,
  MONTHS_LOC,
  WEEKDAYS_SHORT,
  addDays,
  capitalize,
  formatCompact,
  formatWithWeekday,
  greeting,
  isoOfTimestamp,
  monthGrid,
  relativeDay,
  todayISO,
  toISO,
  weekdayHeaders,
  parseISO,
} from "@/lib/dates";
import { holidayOn } from "@/lib/holidays";
import { footprint } from "@/app/(app)/planovac/_lib/geometry";
import { ITEM_KINDS } from "@/lib/labels";
import { nameDayLine } from "@/lib/namedays";
import { createClient } from "@/lib/supabase/server";
import { ensureTasks, gardenCrops, todaysTasks } from "@/lib/tasks";
import type { Task } from "@/lib/types";
import { gardenAlerts, getForecastSafe, weatherIcon } from "@/lib/weather";
import { deg } from "../pocasi/_lib/format";
import { loadTipContext } from "../tipy/_lib/tip-context";
import { pickTipOfDay, topicInfo } from "../tipy/_lib/tips";
import { TodayTasks } from "./_components/TodayTasks";
import { cropIconName } from "./_lib/crop-icon";

export const metadata: Metadata = { title: "Přehled" };

export default async function PrehledPage() {
  const ctx = await requireOnboarded();
  const { garden, profile, prefs } = ctx;
  const today = todayISO();
  const now = parseISO(today);
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthStart = toISO(new Date(year, month - 1, 1, 12));
  const monthEnd = toISO(new Date(year, month, 0, 12));
  const horizon = addDays(today, 14) > monthEnd ? addDays(today, 14) : monthEnd;

  const supabase = await createClient();

  // Stage 1 — everything independent runs concurrently, so the external
  // weather call no longer serializes ahead of the DB queries (and the DB
  // queries no longer wait for the forecast). Previously forecast and crops
  // were awaited one after another before any of these even started.
  const [forecast, crops, journalRes, tipsRes, itemsRes] = await Promise.all([
    getForecastSafe(garden.lat, garden.lon),
    gardenCrops(ctx),
    supabase
      .from("journal_entries")
      .select("id, type, text, occurred_at, photos")
      .eq("user_id", ctx.userId)
      .or(`garden_id.eq.${garden.id},garden_id.is.null`)
      .order("occurred_at", { ascending: false })
      .limit(3),
    supabase.from("tips").select("id, slug, title, perex, topic, weather_trigger, crop_pks, months"),
    supabase.from("garden_items").select("id, kind, name, x, y, width, length, rotation, plantable, updated_at").eq("garden_id", garden.id),
  ]);

  // Stage 2 — work that needs the forecast (tasks) or the crop list.
  const [tasks, rangeTasks, cropRows, tipCtx] = await Promise.all([
    todaysTasks(ctx, forecast, 6),
    ensureTasks(ctx, monthStart, horizon, forecast),
    crops.length
      ? supabase.from("crops").select("crop_pk, slug, icon, category").in("crop_pk", crops.map((c) => c.crop_pk))
      : Promise.resolve({ data: [] as { crop_pk: number | null; slug: string | null; icon: string | null; category: string | null }[] }),
    loadTipContext(ctx, null, crops),
  ]);

  // weather triggers for the tip of the day
  const sensitive = crops.filter((c) => c.frost_sensitive).map((c) => c.name);
  const alerts = forecast ? gardenAlerts(forecast, { protectedCrops: sensitive }) : [];
  tipCtx.triggers = new Set(alerts.map((a) => a.kind));
  const tip = pickTipOfDay(tipsRes.data ?? [], tipCtx, today);

  const first = profile.first_name || profile.nickname || displayName(profile).split(" ")[0];
  const nameDay = nameDayLine(today);

  return (
    <Page>
      <PageHeader
        eyebrow={
          <>
            <span className="max-[599px]:hidden">{formatWithWeekday(today)}</span>
            <span className="min-[600px]:hidden">{formatCompact(today)}</span>
            {nameDay ? ` · ${nameDay}` : null}
          </>
        }
        title={`${greeting()}, ${vocative(first)}`}
        actions={
          <>
            <GardenSwitcher gardens={ctx.gardens.map((g) => ({ id: g.id, name: g.name, shared: g.shared }))} selectedId={garden.id} />
            <form action="/plodiny" method="get" role="search" className="max-[599px]:hidden">
              <label className="flex min-h-11 min-w-[220px] items-center gap-2 rounded-[10px] border border-border-strong bg-surface px-3.5">
                <Icon name="search" size={18} className="text-muted" />
                <span className="sr-only">Hledat plodinu</span>
                <input type="search" name="q" placeholder="Hledat plodinu…" className="w-full border-0 bg-transparent text-[15px] text-ink outline-none" />
              </label>
            </form>
            <Link href="/planovac" className="btn btn-primary max-[599px]:hidden">
              <Icon name="plus" size={18} />
              Nový záhon
            </Link>
          </>
        }
      />

      {alerts.slice(0, 2).map((a) => (
        <AlertBar key={a.kind + a.date} title={`Upozornění: ${lowerFirst(a.title)}`}>
          {a.advice}
        </AlertBar>
      ))}

      <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr))]">
        {/* Weather */}
        <Card title="Počasí" titleId="pocasi-h" action={<span className="caption">{garden.municipality ?? garden.name}</span>}>
          {forecast ? (
            <>
              <div className="flex items-center gap-4">
                <Icon name={weatherIcon(forecast.current.kind)} size={56} strokeWidth={1.4} className="shrink-0 text-primary" />
                <div className="flex min-w-0 flex-col">
                  <span className="text-[44px] leading-none font-extrabold tracking-[-0.03em]">{deg(forecast.current.temp)} °C</span>
                  <span className="text-sm text-muted">
                    {forecast.current.label} · vítr {Math.round(forecast.current.windKmh)} km/h · vlhkost {Math.round(forecast.current.humidity)} %
                  </span>
                </div>
                <Link href="/pocasi" className="ml-auto inline-flex min-h-11 items-center text-sm font-bold min-[600px]:hidden">
                  7 dní
                </Link>
              </div>
              <ul className="m-0 grid list-none grid-cols-7 gap-1 border-t border-border p-0 pt-3.5 max-[599px]:hidden" aria-label="Předpověď na 7 dní">
                {forecast.upcoming.map((d) => (
                  <li key={d.date} className="flex flex-col items-center gap-1 py-1.5">
                    <span className="text-xs font-semibold text-muted">{WEEKDAYS_SHORT[parseISO(d.date).getDay()]}</span>
                    <Icon name={weatherIcon(d.kind)} size={20} className="text-primary" label={d.label} />
                    <span className="text-[15px] font-bold">{deg(d.max)}°</span>
                    <span className="text-[13px]" style={{ color: d.min < 0 ? "var(--color-frost)" : "var(--color-muted)" }}>
                      {deg(d.min)}°
                    </span>
                  </li>
                ))}
              </ul>
              <Link href="/pocasi" className="inline-flex min-h-11 items-center self-start text-sm font-semibold no-underline max-[599px]:hidden">
                Podrobná předpověď
              </Link>
            </>
          ) : garden.lat == null ? (
            <p className="m-0 text-sm text-muted">
              U zahrady chybí poloha. <Link href="/nastaveni">Doplňte obec v nastavení</Link> a ukážeme předpověď.
            </p>
          ) : (
            <p className="m-0 text-sm text-muted">Předpověď se teď nepodařilo načíst. Zkuste to za chvíli znovu.</p>
          )}
        </Card>

        {/* Doporučeno na dnes */}
        <section aria-labelledby="todo-h" className="card flex flex-col gap-3 min-[700px]:row-span-2">
          {tasks.length ? (
            <TodayTasks
              titleId="todo-h"
              tasks={tasks.map((t) => ({ id: t.id, title: t.title, meta: t.meta, done: t.done, overdue: t.date < today && t.source !== "weather" }))}
            />
          ) : (
            <>
              <h2 id="todo-h" className="card-title">
                Doporučeno na dnes
              </h2>
              <p className="m-0 text-sm text-muted">Na dnešek nemáte žádné úkoly. Užijte si volno, nebo se podívejte do kalendáře.</p>
            </>
          )}
          <Link href="/kalendar" className="mt-auto inline-flex min-h-11 items-center self-start text-sm font-semibold no-underline">
            Všechny úkoly v kalendáři
          </Link>
        </section>

        {/* Mini calendar + upcoming works */}
        <MiniCalendar
          className="max-[599px]:hidden"
          year={year}
          month={month}
          today={today}
          weekStart={prefs.week_start === 0 ? 0 : 1}
          tasks={rangeTasks}
        />

        {/* Plodiny v sezóně */}
        <Card title="Plodiny v sezóně" titleId="plod-h" action={<CardLink href="/plodiny">Všechny</CardLink>}>
          {crops.length ? (
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {crops
                .map((c) => ({ c, s: seasonLine(c, month) }))
                .sort((a, b) => a.s.rank - b.s.rank)
                .slice(0, 3)
                .map(({ c, s }) => {
                  const row = cropRows.data?.find((r) => r.crop_pk === c.crop_pk);
                  const href = row?.slug ? `/plodiny/${row.slug}` : "/plodiny";
                  return (
                    <li key={c.crop_pk}>
                      <Link href={href} className="flex items-center gap-3.5 rounded-xl bg-surface-alt p-2.5 text-ink no-underline hover:text-ink">
                        <CropTile icon={cropIconName(row?.icon, row?.category)} />
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <strong className="text-[15px]">{c.name}</strong>
                          <span className="text-[13px] text-muted">
                            {s.text}
                            {c.item_name ? ` · ${c.item_name}` : ""}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p className="m-0 text-sm text-muted">
              Zatím nepěstujete žádné plodiny. Vyberte je v <Link href="/plodiny">katalogu plodin</Link> nebo je zasaďte do záhonu v plánovači.
            </p>
          )}
        </Card>

        {/* Tip dne */}
        <section aria-labelledby="tip-h" className="flex flex-col gap-3 rounded-2xl p-[22px]" style={{ background: "var(--color-tip-bg)", color: "var(--color-on-primary)" }}>
          <span className="text-[13px] font-bold tracking-[0.06em] uppercase" style={{ color: "var(--color-tip-label)" }}>
            Tip dne{tip ? ` · ${topicInfo(tip.topic).label}` : ""}
          </span>
          {tip ? (
            <>
              <h2 id="tip-h" className="m-0 text-xl leading-[1.3] font-bold" style={{ color: "var(--color-tip-text)" }}>
                <Link href={`/tipy/${tip.slug}`} className="no-underline" style={{ color: "inherit" }}>
                  {tip.title}
                </Link>
              </h2>
              <p className="m-0 text-[15px] leading-[1.55]" style={{ color: "var(--color-tip-text)" }}>
                {tip.perex}
              </p>
            </>
          ) : (
            <h2 id="tip-h" className="m-0 text-xl leading-[1.3] font-bold" style={{ color: "var(--color-tip-text)" }}>
              Tipy pro {MONTHS[month - 1]} připravujeme
            </h2>
          )}
          <Link
            href="/tipy"
            className="mt-auto inline-flex min-h-11 items-center self-start rounded-[10px] bg-surface px-4 text-sm font-bold text-primary-dark no-underline hover:text-primary-dark"
          >
            Další tipy a triky
          </Link>
        </section>

        {/* Moje zahrada */}
        <GardenPreview
          className="max-[599px]:hidden"
          widthM={Number(garden.width_m)}
          lengthM={Number(garden.length_m)}
          items={itemsRes.data ?? []}
          today={today}
        />

        {/* Deník */}
        <Card title="Z deníku" titleId="denik-h" action={<CardLink href="/denik">Celý deník</CardLink>}>
          {journalRes.data?.length ? (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {journalRes.data.map((j) => (
                <li key={j.id} className="flex flex-col gap-1 border-b border-border pb-3 last:border-0 last:pb-0">
                  <span className="flex items-center gap-2">
                    <TypeBadge type={j.type} />
                    <span className="caption">{relativeDay(isoOfTimestamp(j.occurred_at), today)}</span>
                    {j.photos.length ? <Icon name="image" size={16} className="text-muted" label="S fotkou" /> : null}
                  </span>
                  <span className="line-clamp-2 text-sm">{j.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="journal" title="Deník je zatím prázdný" action={<Link href="/denik" className="btn btn-secondary">Nový zápis</Link>}>
              Zapisujte výsevy, sklizně a pozorování. Počasí se připojí samo.
            </EmptyState>
          )}
        </Card>
      </div>

      {forecast ? <p className="caption m-0">Předpověď: ČHMÚ ALADIN / ECMWF přes Open-Meteo.</p> : null}
    </Page>
  );
}

function lowerFirst(s: string) {
  return s.charAt(0).toLocaleLowerCase("cs-CZ") + s.slice(1);
}

function seasonLine(c: { sow_months: number[]; harvest_months: number[]; care_months: number[] }, month: number) {
  if (c.harvest_months.includes(month)) return { rank: 0, text: "Sklizeň právě teď" };
  if (c.sow_months.includes(month)) return { rank: 1, text: `Výsev a výsadba v ${MONTHS_LOC[month - 1]}` };
  if (c.care_months.includes(month)) return { rank: 2, text: "Pravidelná péče" };
  const next = [...c.sow_months, ...c.harvest_months].map((m) => (m - month + 12) % 12).filter((d) => d > 0).sort((a, b) => a - b)[0];
  if (next != null) {
    const m = ((month - 1 + next) % 12) + 1;
    return { rank: 3, text: `Další práce v ${MONTHS_LOC[m - 1]}` };
  }
  return { rank: 4, text: "Mimo sezónu" };
}

function MiniCalendar({ year, month, today, weekStart, tasks, className = "" }: { year: number; month: number; today: string; weekStart: 0 | 1; tasks: Task[]; className?: string }) {
  const weeks = monthGrid(year, month, weekStart);
  const withTasks = new Set(tasks.map((t) => t.date));
  const upcoming = tasks.filter((t) => t.date > today && !t.done).slice(0, 3);
  return (
    <section aria-labelledby="kal-h" className={`card flex flex-col gap-3.5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="kal-h" className="card-title">
          {capitalize(MONTHS[month - 1])} {year}
        </h2>
        <CardLink href="/kalendar">Celý kalendář</CardLink>
      </div>
      <table className="w-full table-fixed border-collapse text-center">
        <thead>
          <tr>
            {weekdayHeaders(weekStart).map((d) => (
              <th key={d} scope="col" className="pb-1 text-xs font-semibold text-muted">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((w, i) => (
            <tr key={i}>
              {w.map((iso, j) => {
                if (!iso) return <td key={j} />;
                const isToday = iso === today;
                const holiday = holidayOn(iso);
                const dot = isToday ? "var(--color-on-primary)" : holiday ? "var(--color-holiday)" : withTasks.has(iso) ? "var(--color-primary)" : "transparent";
                return (
                  <td key={j} className="p-0.5">
                    <span
                      className={`flex h-[34px] flex-col items-center justify-center rounded-[9px] text-sm ${isToday ? "font-extrabold" : "font-medium"}`}
                      style={{
                        background: isToday ? "var(--color-primary)" : "transparent",
                        color: isToday ? "var(--color-on-primary)" : holiday ? "var(--color-holiday)" : "var(--color-ink)",
                      }}
                      title={holiday ?? undefined}
                      aria-current={isToday ? "date" : undefined}
                    >
                      {Number(iso.slice(8))}
                      <span className="mt-0.5 size-1 rounded-full" style={{ background: dot }} aria-hidden="true" />
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-3.5">
        <LegendDot color="var(--color-primary)">Zahradní práce</LegendDot>
        <LegendDot color="var(--color-holiday)">Státní svátek</LegendDot>
      </div>
      {upcoming.length ? (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <h3 className="m-0 text-sm font-bold">Nadcházející práce</h3>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {upcoming.map((t) => (
              <li key={t.id} className="flex items-start gap-2.5 text-sm">
                <span className="w-[72px] shrink-0 text-[13px] font-semibold text-muted">{relativeDay(t.date, today)}</span>
                <span className="min-w-0 flex-1">{t.title}</span>
                <TypeBadge type={t.type} className="shrink-0" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

type PreviewItem = { id: string; kind: keyof typeof ITEM_KINDS; name: string; x: number; y: number; width: number; length: number; rotation: number; plantable: boolean; updated_at: string };

function GardenPreview({ widthM, lengthM, items, today, className = "" }: { widthM: number; lengthM: number; items: PreviewItem[]; today: string; className?: string }) {
  const beds = items.filter((i) => i.plantable).length;
  const area = Math.round(widthM * lengthM);
  const last = items.reduce<string | null>((a, i) => (!a || i.updated_at > a ? i.updated_at : a), null);
  const w = Math.max(1, widthM);
  const l = Math.max(1, lengthM);
  return (
    <section aria-labelledby="zah-h" className={`card flex flex-col gap-3.5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="zah-h" className="card-title">
          Moje zahrada
        </h2>
        <CardLink href="/planovac">Otevřít plánovač</CardLink>
      </div>
      {items.length ? (
        <svg
          viewBox={`0 0 ${w} ${l}`}
          role="img"
          aria-label={`Náhled zahrady: ${items.map((i) => i.name).slice(0, 8).join(", ")}`}
          className="max-h-[200px] w-full rounded-xl border border-dashed border-border-strong bg-surface-alt"
          preserveAspectRatio="xMidYMid meet"
        >
          {items.map((i) => {
            const k = ITEM_KINDS[i.kind];
            const rot = Number(i.rotation) || 0;
            const iw = Number(i.width);
            const il = Number(i.length);
            // x, y = top-left of the rotated footprint
            const fp = footprint({ width: iw, length: il, rotation: rot });
            const cx = Number(i.x) + fp.w / 2;
            const cy = Number(i.y) + fp.h / 2;
            return (
              <g key={i.id} transform={rot ? `rotate(${rot} ${cx} ${cy})` : undefined}>
                {k?.round ? (
                  <ellipse cx={cx} cy={cy} rx={iw / 2} ry={il / 2} fill={k.fill} />
                ) : (
                  <rect x={cx - iw / 2} y={cy - il / 2} width={iw} height={il} rx={Math.min(iw, il) * 0.08} fill={k?.fill ?? "#ccc"} />
                )}
              </g>
            );
          })}
        </svg>
      ) : (
        <p className="m-0 text-sm text-muted">Zahrada je zatím prázdná. Zakreslete záhony a objekty v plánovači.</p>
      )}
      <span className="caption">
        {beds} {beds === 1 ? "záhon" : beds >= 2 && beds <= 4 ? "záhony" : "záhonů"} · {area} m²
        {last ? ` · naposledy upraveno ${relativeDay(isoOfTimestamp(last), today).toLocaleLowerCase("cs-CZ")}` : ""}
      </span>
    </section>
  );
}
