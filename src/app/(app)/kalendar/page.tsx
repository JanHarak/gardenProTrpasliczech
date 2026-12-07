import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Page } from "@/components/ui";
import { mainWorks } from "@/data/work-calendar";
import { requireOnboarded } from "@/lib/app-context";
import { capitalize, formatDeg, MONTHS, todayISO, toISO } from "@/lib/dates";
import { holidayOn } from "@/lib/holidays";
import { isWaxing, lunarAdvice, MOON_LABELS, moonPhase, principalPhaseOn } from "@/lib/moon";
import { nameDayLine, nameDayOn } from "@/lib/namedays";
import { ensureTasks } from "@/lib/tasks";
import { gardenAlerts, getForecastSafe } from "@/lib/weather";
import { MonthCalendar } from "./_components/MonthCalendar";
import { layersFromPrefs } from "./_lib/layers";
import type { DayInfo } from "./_lib/types";

export const metadata: Metadata = { title: "Kalendář" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const monthKey = (y: number, m: number) => `${y}-${String(m).padStart(2, "0")}`;
const shiftMonth = (y: number, m: number, d: number) => {
  const t = y * 12 + (m - 1) + d;
  return { y: Math.floor(t / 12), m: (t % 12) + 1 };
};

export default async function KalendarPage(props: PageProps<"/kalendar">) {
  const sp = await props.searchParams;
  const ctx = await requireOnboarded();
  const today = todayISO();
  const [ty, tm] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))];

  // ?mesic=2026-12  ?den=2026-12-07  ?pohled=rok
  const den = /^\d{4}-\d{2}-\d{2}$/.test(one(sp.den)) ? one(sp.den) : null;
  const mm = /^(\d{4})-(\d{2})$/.exec(one(sp.mesic)) ?? (den ? /^(\d{4})-(\d{2})/.exec(den) : null);
  let year = mm ? Number(mm[1]) : ty;
  let month = mm ? Number(mm[2]) : tm;
  if (!(month >= 1 && month <= 12) || year < 2000 || year > 2100) [year, month] = [ty, tm];
  const isYear = one(sp.pohled) === "rok";
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);

  const viewSwitch = (
    <nav aria-label="Zobrazení" className="inline-flex rounded-xl border border-border bg-surface p-1">
      {[
        { href: `/kalendar?mesic=${monthKey(year, month)}`, label: "Měsíc", on: !isYear },
        { href: `/kalendar?pohled=rok&mesic=${monthKey(year, month)}`, label: "Celý rok", on: isYear },
      ].map((o) => (
        <Link
          key={o.label}
          href={o.href}
          aria-current={o.on ? "page" : undefined}
          className={`inline-flex min-h-10 items-center rounded-[9px] px-4 text-sm font-bold no-underline ${o.on ? "bg-primary text-on-primary hover:text-on-primary" : "text-ink-soft hover:text-ink"}`}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );

  if (isYear) {
    return (
      <Page>
        <header className="flex flex-wrap items-center justify-between gap-3.5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
            <h1 className="page-title">Kalendář</h1>
            <div className="flex items-center gap-1">
              <NavArrow href={`/kalendar?pohled=rok&mesic=${monthKey(year - 1, month)}`} label="Předchozí rok" dir="left" />
              <h2 className="m-0 min-w-20 text-center text-[19px] font-extrabold">{year}</h2>
              <NavArrow href={`/kalendar?pohled=rok&mesic=${monthKey(year + 1, month)}`} label="Další rok" dir="right" />
            </div>
          </div>
          {viewSwitch}
        </header>
        <p className="m-0 text-[15px] text-ink-soft">Co na zahradě dělat v každém měsíci. Klepněte na měsíc pro podrobný kalendář.</p>
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-3.5 p-0">
          {MONTHS.map((name, i) => {
            const m = i + 1;
            const now = year === ty && m === tm;
            return (
              <li key={name} className="flex">
                <Link
                  href={`/kalendar?mesic=${monthKey(year, m)}`}
                  aria-current={now ? "date" : undefined}
                  className={`flex w-full flex-col gap-2.5 rounded-2xl border p-[18px] no-underline ${now ? "border-primary bg-primary text-on-primary hover:text-on-primary" : "border-border bg-surface text-ink hover:border-primary hover:text-ink"}`}
                >
                  <span className="flex w-full items-center justify-between">
                    <strong className="text-lg">{capitalize(name)}</strong>
                    {now ? <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-extrabold text-primary-dark">Teď</span> : null}
                  </span>
                  <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                    {mainWorks(m).map((w) => (
                      <li key={w.key} className="flex gap-2 text-sm leading-snug">
                        <span className="mt-[7px] size-1.5 shrink-0 rounded-full" style={{ background: now ? "var(--color-tip-label)" : "var(--color-primary)" }} />
                        {w.title}
                      </li>
                    ))}
                  </ul>
                </Link>
              </li>
            );
          })}
        </ul>
      </Page>
    );
  }

  // ---- month view data ----
  const first = toISO(new Date(year, month - 1, 1, 12));
  const last = toISO(new Date(year, month, 0, 12));
  const forecast = await getForecastSafe(ctx.garden.lat, ctx.garden.lon);
  const tasks = await ensureTasks(ctx, first, last, forecast);
  const unit = ctx.prefs.temp_unit === "F" ? "F" : "C";
  const alerts = forecast ? gardenAlerts(forecast) : [];
  const wx = new Map((forecast?.daily ?? []).map((d) => [d.date, d]));

  const days: DayInfo[] = [];
  for (let d = 1; d <= Number(last.slice(8)); d++) {
    const iso = toISO(new Date(year, month - 1, d, 12));
    const w = wx.get(iso);
    const principal = principalPhaseOn(iso);
    days.push({
      iso,
      holiday: holidayOn(iso),
      nameday: nameDayOn(iso),
      nameLine: nameDayLine(iso),
      moonPrincipal: principal,
      moonLabel: principal ? MOON_LABELS[principal] : MOON_LABELS[moonPhase(iso)] ?? (isWaxing(iso) ? "Dorůstající Měsíc" : "Ubývající Měsíc"),
      lunar: lunarAdvice(iso),
      weather: w ? { max: formatDeg(w.max, unit), min: formatDeg(w.min, unit), label: w.label, frost: w.min < 0 } : null,
      alerts: alerts.filter((a) => a.date === iso).map((a) => ({ title: a.title, advice: a.advice })),
    });
  }

  const selected = den && den >= first && den <= last ? den : today >= first && today <= last ? today : first;

  return (
    <Page wide>
      <header className="flex flex-wrap items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <h1 className="page-title">Kalendář</h1>
          <div className="flex items-center gap-1">
            <NavArrow href={`/kalendar?mesic=${monthKey(prev.y, prev.m)}`} label="Předchozí měsíc" dir="left" />
            <h2 id="month-h" aria-live="polite" className="m-0 min-w-[170px] text-center text-[19px] font-extrabold">
              {capitalize(MONTHS[month - 1])} {year}
            </h2>
            <NavArrow href={`/kalendar?mesic=${monthKey(next.y, next.m)}`} label="Další měsíc" dir="right" />
            <Link href={`/kalendar?den=${today}`} className="ml-1 inline-flex min-h-11 items-center rounded-[10px] border border-border-strong bg-surface px-3.5 text-sm font-bold text-primary-dark no-underline">
              Dnes
            </Link>
          </div>
        </div>
        {viewSwitch}
      </header>

      <MonthCalendar
        key={monthKey(year, month)}
        year={year}
        month={month}
        today={today}
        initialSelected={selected}
        weekStart={ctx.prefs.week_start === 0 ? 0 : 1}
        days={days}
        tasks={tasks}
        initialLayers={layersFromPrefs(ctx.prefs.calendar_layers)}
      />
    </Page>
  );
}

function NavArrow({ href, label, dir }: { href: string; label: string; dir: "left" | "right" }) {
  return (
    <Link href={href} aria-label={label} className="flex size-11 items-center justify-center rounded-[10px] border border-border-strong bg-surface text-ink hover:text-primary">
      <Icon name={dir === "left" ? "chevronLeft" : "chevronRight"} size={20} />
    </Link>
  );
}
