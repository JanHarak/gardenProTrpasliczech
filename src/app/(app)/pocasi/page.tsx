import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/icons";
import { GardenSwitcher } from "@/components/shell/GardenSwitcher";
import { Card, EmptyState, Page, PageHeader } from "@/components/ui";
import { requireOnboarded } from "@/lib/app-context";
import { MONTHS_GEN, WEEKDAYS, capitalize, diffDays, parseISO, todayISO } from "@/lib/dates";
import { gardenCrops } from "@/lib/tasks";
import { gardenAlerts, getForecastSafe, sprayWindows, waterBalance, weatherIcon, type DailyWeather, type Forecast } from "@/lib/weather";
import { DayPicker, type DayCard } from "./_components/DayPicker";
import { TempChart } from "./_components/TempChart";
import { CHMI_WARNINGS_URL, chmiWarningsFor, gardenAdviceFor, type ChmiWarning } from "./_lib/chmi-warnings";
import { capTime, dayShort, deg, hhmm, num1, pragueClock } from "./_lib/format";

export const metadata: Metadata = { title: "Počasí" };

export default async function PocasiPage() {
  const ctx = await requireOnboarded();
  const { garden } = ctx;
  const today = todayISO();
  const [forecast, crops, chmi] = await Promise.all([getForecastSafe(garden.lat, garden.lon), gardenCrops(ctx), chmiWarningsFor(garden.region)]);
  const place = garden.municipality ?? garden.name;
  const sensitive = crops.filter((c) => c.frost_sensitive).map((c) => c.name);

  const header = (
    <PageHeader
      eyebrow={`${place}${forecast ? ` · aktualizováno v ${pragueClock(forecast.fetchedAt)}` : ""}`}
      title="Počasí pro zahradu"
      actions={<GardenSwitcher gardens={ctx.gardens.map((g) => ({ id: g.id, name: g.name, shared: g.shared }))} selectedId={garden.id} />}
    />
  );

  if (!forecast) {
    return (
      <Page>
        {header}
        <ChmiSection chmi={chmi} region={garden.region} />
        {garden.lat == null ? (
          <EmptyState icon="pin" title="U zahrady chybí poloha" action={<Link href="/nastaveni" className="btn btn-primary">Doplnit obec</Link>}>
            Předpověď počítáme podle souřadnic zahrady. Doplňte obec nebo PSČ v nastavení.
          </EmptyState>
        ) : (
          <EmptyState icon="cloud" title="Předpověď se nepodařilo načíst">
            Služba počasí teď neodpovídá. Zkuste stránku obnovit za chvíli.
          </EmptyState>
        )}
      </Page>
    );
  }

  const alerts = gardenAlerts(forecast, { protectedCrops: sensitive });
  const todayDaily = forecast.upcoming[0];
  const c = forecast.current;
  const facts = [
    { k: "Vítr", v: `${Math.round(c.windKmh)} km/h` },
    { k: "Nárazy", v: `${Math.round(c.gustKmh)} km/h` },
    { k: "Vlhkost", v: `${Math.round(c.humidity)} %` },
    { k: "Srážky dnes", v: `${num1(todayDaily?.precipitation ?? 0)} mm` },
    { k: "Východ slunce", v: todayDaily ? hhmm(todayDaily.sunrise) : "–" },
    { k: "Západ slunce", v: todayDaily ? hhmm(todayDaily.sunset) : "–" },
  ];

  const days: DayCard[] = forecast.upcoming.map((d) => ({
    date: d.date,
    name: dayShort(d.date),
    title: `${capitalize(WEEKDAYS[parseISO(d.date).getDay()])} ${parseISO(d.date).getDate()}. ${MONTHS_GEN[parseISO(d.date).getMonth()]}`,
    icon: weatherIcon(d.kind),
    label: d.label,
    hi: deg(d.max),
    lo: deg(d.min),
    loBelowZero: d.min < 0,
    rain: num1(d.precipitation),
    frost: d.min <= -1,
    wind: d.gustMaxKmh >= 50,
    text: dayAdvice(d),
  }));

  const cards = gardenCards(forecast, sensitive, today);

  return (
    <Page>
      {header}

      <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">
        {alerts.map((a) => (
          <section key={a.kind + a.date} role="alert" aria-labelledby={`app-${a.kind}`} className="flex gap-3.5 rounded-[14px] border border-warning-border bg-warning-bg px-[18px] py-4 text-warning-text">
            <Icon name={a.kind === "frost" ? "snowflake" : a.kind === "storm" ? "storm" : a.kind === "heat" ? "sun" : "drop"} size={24} className="mt-0.5 shrink-0" />
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold tracking-[0.05em] uppercase">Upozornění aplikace</span>
              <strong id={`app-${a.kind}`} className="text-base">
                {a.title}
              </strong>
              <span className="text-sm leading-snug">{a.advice}</span>
              <Link href="/prehled" className="mt-1 inline-flex min-h-11 items-center self-start text-sm font-bold" style={{ color: "inherit" }}>
                Přidáno do úkolů na {a.date > today ? relDayAcc(a.date, today, -1) : "dnes"}
              </Link>
            </div>
          </section>
        ))}
        <ChmiSection chmi={chmi} region={garden.region} inline />
      </div>

      <div className="flex flex-wrap items-stretch gap-[18px]">
        <section aria-labelledby="now-h" className="card flex min-w-0 flex-[1_1_280px] flex-col gap-4">
          <h2 id="now-h" className="card-title">
            Teď
          </h2>
          <div className="flex items-center gap-4">
            <Icon name={weatherIcon(c.kind)} size={64} strokeWidth={1.3} className="shrink-0 text-primary" />
            <div className="flex flex-col">
              <span className="text-[52px] leading-none font-extrabold tracking-[-0.03em]">{deg(c.temp)} °C</span>
              <span className="text-sm text-muted">
                {c.label} · pocitově {deg(c.feelsLike)} °C
              </span>
            </div>
          </div>
          <dl className="m-0 grid grid-cols-2 gap-2.5">
            {facts.map((f) => (
              <div key={f.k} className="rounded-[10px] bg-surface-alt px-3 py-2.5">
                <dt className="text-xs text-muted">{f.k}</dt>
                <dd className="m-0 mt-0.5 text-[15px] font-bold">{f.v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="h48-h" className="card flex min-w-0 flex-[2_1_460px] flex-col gap-3 max-[599px]:hidden">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="h48-h" className="card-title">
              Příštích 48 hodin
            </h2>
            <span className="flex gap-3.5 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-[3px] w-3.5 rounded-sm bg-primary" />
                Teplota
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ background: "#9CC3E8" }} />
                Srážky
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-3 rounded-sm" style={{ background: "var(--type-care-bg)" }} />
                Pod nulou
              </span>
            </span>
          </div>
          <TempChart hours={forecast.hourly} />
        </section>
      </div>

      <section aria-labelledby="w7-h" className="card flex flex-col gap-3.5">
        <h2 id="w7-h" className="card-title">
          Předpověď na 7 dní
        </h2>
        <div className="max-[599px]:hidden">
          <DayPicker days={days} />
        </div>
        <div className="min-[600px]:hidden">
          <DayPicker days={days} compact />
        </div>
      </section>

      <section aria-labelledby="gw-h" className="flex flex-col gap-3">
        <h2 id="gw-h" className="m-0 text-[19px] font-extrabold">
          Pro vaši zahradu
        </h2>
        <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
          {cards.map((card) => (
            <article key={card.title} className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-[18px]">
              <div className="flex items-center gap-2.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: card.tint, color: card.ink }}>
                  <Icon name={card.icon} size={22} strokeWidth={1.9} />
                </span>
                <span className="flex flex-col">
                  <h3 className="m-0 text-base font-bold">{card.title}</h3>
                  <span className="text-[13px] font-bold" style={{ color: card.ink }}>
                    {card.verdict}
                  </span>
                </span>
              </div>
              <p className="m-0 text-sm leading-normal text-ink-soft">{card.text}</p>
              <span className="mt-auto text-xs text-muted">{card.basis}</span>
            </article>
          ))}
        </div>
      </section>

      <p className="caption m-0">
        Předpověď: ČHMÚ ALADIN / ECMWF přes Open-Meteo (dny 1–3 model ALADIN, dále ECMWF). Výstrahy: ČHMÚ (CAP).
      </p>
    </Page>
  );
}

/** "pondělí" (accusative day name of `date + shift`), used in "Přidáno do úkolů na …" */
function relDayAcc(date: string, today: string, shift: number) {
  const n = diffDays(today, date) + shift;
  if (n <= 0) return "dnes";
  if (n === 1) return "zítra";
  const d = parseISO(date);
  d.setDate(d.getDate() + shift);
  return ["neděli", "pondělí", "úterý", "středu", "čtvrtek", "pátek", "sobotu"][d.getDay()];
}

const EVENING_GEN: Record<string, string> = {
  dnes: "dnešního",
  zítra: "zítřejšího",
  neděli: "nedělního",
  pondělí: "pondělního",
  úterý: "úterního",
  středu: "středečního",
  čtvrtek: "čtvrtečního",
  pátek: "pátečního",
  sobotu: "sobotního",
};

function dayAdvice(d: DailyWeather): string {
  const parts: string[] = [`${d.label}, ${deg(d.min)} až ${deg(d.max)} °C.`];
  if (d.min <= -1) parts.push(`V noci mráz až ${deg(d.min)} °C, citlivé rostliny mějte zakryté od předchozího večera.`);
  if (d.kind === "storm") parts.push("Bouřky: přivažte vysoké rostliny a ukliďte lehké předměty.");
  else if (d.gustMaxKmh >= 50) parts.push(`Nárazy větru až ${Math.round(d.gustMaxKmh)} km/h, zatižte textilie a fólie, nestříkejte.`);
  if (d.precipitation >= 5) parts.push(`Vydatné srážky ${num1(d.precipitation)} mm, zálivka není potřeba a práce v půdě odložte.`);
  else if (d.precipitation >= 1) parts.push(`Slabé srážky ${num1(d.precipitation)} mm.`);
  if (d.max >= 30) parts.push("Vedro: zalévejte ráno ke kořenům a přistiňte.");
  if (parts.length === 1) parts.push(d.max >= 5 ? "Vhodný den na práce venku." : "Chladno, vhodné na úklid, údržbu nářadí a plánování.");
  return parts.join(" ");
}

type GardenCard = { title: string; verdict: string; text: string; basis: string; icon: IconName; tint: string; ink: string };

function gardenCards(f: Forecast, sensitive: string[], today: string): GardenCard[] {
  const green = { tint: "var(--color-primary-tint)", ink: "var(--color-primary-dark)" };
  const blue = { tint: "var(--type-care-bg)", ink: "var(--color-frost)" };
  const orange = { tint: "var(--color-warning-bg)", ink: "var(--color-warning-text)" };

  // Zálivka
  const wb = waterBalance(f);
  const cold = f.upcoming.slice(0, 3).every((d) => d.max < 8);
  const water: GardenCard =
    cold || wb.deficitMm < 5 || wb.nextRainMm >= 5
      ? {
          title: "Zálivka",
          verdict: "Nezalévat",
          text: cold
            ? "V chladu se z půdy skoro nic neodpaří. Zalévejte jen rostliny v nádobách a ve skleníku, a to střídmě."
            : wb.nextRainMm >= 5
              ? `V příštích dnech naprší asi ${num1(wb.nextRainMm)} mm, zálivku si můžete ušetřit.`
              : "Srážky pokryly výpar, půda je dost vlhká.",
          basis: `Srážky 3 dny zpět a 3 dopředu: ${num1(wb.rainMm)} mm · výpar ET₀: ${num1(wb.et0Mm)} mm`,
          icon: "drop",
          ...blue,
        }
      : {
          title: "Zálivka",
          verdict: wb.deficitMm >= 12 ? "Zalít vydatně" : "Zalít mladé rostliny",
          text:
            wb.deficitMm >= 12
              ? `Odpaří se o ${Math.round(wb.deficitMm)} mm víc, než naprší. Zalijte ráno ke kořenům, zhruba 15–20 l/m² jednou za 3–4 dny.`
              : "Výpar mírně převyšuje srážky. Zalijte sadbu a čerstvé výsevy, vzrostlé rostliny vydrží.",
          basis: `Srážky 3 dny zpět a 3 dopředu: ${num1(wb.rainMm)} mm · výpar ET₀: ${num1(wb.et0Mm)} mm`,
          icon: "drop",
          ...blue,
        };

  // Mráz
  const nights = f.upcoming.slice(0, 4);
  const coldest = nights.reduce((a, b) => (b.min < a.min ? b : a), nights[0]);
  const frostDay = nights.find((d) => d.min <= 0);
  const cropText = sensitive.length ? sensitive.slice(0, 3).join(", ") : "jahodník, mladé výsadby a rostliny v nádobách";
  const frost: GardenCard = frostDay
    ? {
        title: "Mráz",
        verdict: frostDay.date === today ? "Zakrýt ještě dnes večer" : `Zakrýt do ${EVENING_GEN[relDayAcc(frostDay.date, today, -1)] ?? "zítřejšího"} večera`,
        text: `Zakryjte ${cropText} netkanou textilií nebo chvojím, nádoby přeneste ke zdi domu. Ozimý česnek, kapusta a pór mráz snesou.`,
        basis: `Nejnižší teplota: ${deg(coldest.min)} °C (${dayShort(coldest.date)})`,
        icon: "snowflake",
        ...orange,
      }
    : {
        title: "Mráz",
        verdict: "Mráz nehrozí",
        text: "V příštích čtyřech nocích teplota neklesne pod nulu. Zakrytí můžete přes den sundat, ať rostliny větrají.",
        basis: `Nejnižší teplota: ${deg(coldest.min)} °C (${dayShort(coldest.date)})`,
        icon: "thermometer",
        ...green,
      };

  // Postřik
  const windows = sprayWindows(f);
  const w = windows[0];
  const spray: GardenCard = w
    ? {
        title: "Postřik a hnojení",
        verdict: `Vhodné okno: ${dayShort(w.start.slice(0, 10)).replace(/ \d+\.$/, "")} ${hhmm(w.start).split(":")[0]}–${Number(hhmm(w.end).split(":")[0]) + 1} h`,
        text: `Bez deště a s mírným větrem.${windows.length > 1 ? ` Další okno: ${dayShort(windows[1].start.slice(0, 10))} od ${hhmm(windows[1].start)}.` : ""} Za větru nad 15 km/h postřik rozfouká.`,
        basis: "Den, bez srážek ±2 h, vítr do 15 km/h, 8–25 °C",
        icon: "leaf",
        ...green,
      }
    : {
        title: "Postřik a hnojení",
        verdict: "Nestříkat",
        text: "V příštích 48 hodinách není vhodné okno: je chladno, prší nebo fouká. Postřik i listové hnojení odložte.",
        basis: "Den, bez srážek ±2 h, vítr do 15 km/h, 8–25 °C",
        icon: "leaf",
        ...orange,
      };

  // Sázení a výsev
  const soil = f.hourly.find((h) => h.soilTemp != null)?.soilTemp ?? null;
  const sow: GardenCard =
    soil == null
      ? { title: "Sázení a výsev", verdict: "Teplota půdy neznámá", text: "Zdroj teploty půdy teď nedodal data. Řiďte se kalendářem výsevů v detailu plodin.", basis: "Teplota půdy v 6 cm: –", icon: "sprout", ...green }
      : soil < 5
        ? { title: "Sázení a výsev", verdict: "Venku nevysévat", text: "Půda je příliš studená, semena by nevzešla. Předpěstujte sadbu doma nebo ve skleníku.", basis: `Teplota půdy v 6 cm: ${deg(soil)} °C`, icon: "sprout", ...orange }
        : soil < 8
          ? { title: "Sázení a výsev", verdict: "Jen otužilé plodiny", text: "Hrách, ředkvička, špenát a cibule klíčí už od 5 °C. Ostatní výsevy počkají.", basis: `Teplota půdy v 6 cm: ${deg(soil)} °C`, icon: "sprout", ...green }
          : soil < 12
            ? { title: "Sázení a výsev", verdict: "Vhodné pro většinu zeleniny", text: "Mrkev, petržel, salát a brambory. Teplomilné plodiny (fazol, okurky) až od 12 °C.", basis: `Teplota půdy v 6 cm: ${deg(soil)} °C`, icon: "sprout", ...green }
            : { title: "Sázení a výsev", verdict: "Vhodné i pro teplomilné", text: "Půda je dost teplá i pro fazol, okurky, cukety a kukuřici.", basis: `Teplota půdy v 6 cm: ${deg(soil)} °C`, icon: "sprout", ...green };

  return [water, frost, spray, sow];
}

const LEVEL_COLORS: Record<ChmiWarning["color"], { border: string; ink: string }> = {
  green: { border: "#2E7D32", ink: "var(--color-primary-dark)" },
  yellow: { border: "#D9A400", ink: "var(--color-warning-text)" },
  orange: { border: "#E07000", ink: "var(--color-warning-text)" },
  red: { border: "#C62828", ink: "var(--color-danger)" },
};

function ChmiSection({ chmi, region, inline = false }: { chmi: Awaited<ReturnType<typeof chmiWarningsFor>>; region: string | null; inline?: boolean }) {
  const wrap = (children: ReactNode) => (inline ? <>{children}</> : <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(300px,1fr))]">{children}</div>);
  if (!chmi.ok || !chmi.matched) {
    return wrap(
      <Card as="div">
        <div className="flex gap-3.5">
          <Icon name="info" size={24} className="mt-0.5 shrink-0 text-muted" />
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold tracking-[0.05em] text-muted uppercase">Výstrahy ČHMÚ</span>
            <span className="text-sm text-ink-soft">
              {!chmi.ok ? "Výstrahy ČHMÚ se teď nepodařilo načíst." : "Neznáme kraj vaší zahrady, výstrahy proto nefiltrujeme."} Aktuální výstrahy najdete na webu ČHMÚ.
            </span>
            <a href={CHMI_WARNINGS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center self-start text-sm font-bold">
              Výstrahy na chmi.cz
            </a>
          </div>
        </div>
      </Card>,
    );
  }
  if (!chmi.warnings.length) {
    return wrap(
      <Card as="div">
        <div className="flex gap-3.5">
          <Icon name="shield" size={24} className="mt-0.5 shrink-0 text-primary" />
          <div className="flex flex-col gap-1">
            <span className="text-xs font-bold tracking-[0.05em] text-muted uppercase">Výstrahy ČHMÚ</span>
            <strong className="text-base">Žádné platné výstrahy{region ? ` (${region})` : ""}</strong>
            <a href={CHMI_WARNINGS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center self-start text-sm font-semibold">
              Výstrahy na chmi.cz
            </a>
          </div>
        </div>
      </Card>,
    );
  }
  return wrap(
    <>
      {chmi.warnings.slice(0, 4).map((w) => {
        const col = LEVEL_COLORS[w.color];
        const upcoming = w.upcoming;
        const headId = `chmi-${w.id.replace(/[^a-z0-9]/gi, "")}`;
        return (
          <section key={w.id} aria-labelledby={headId} className="flex gap-3.5 rounded-[14px] border border-border bg-surface px-[18px] py-4" style={{ borderLeft: `6px solid ${col.border}` }}>
            <Icon name={/vítr|větr/i.test(w.event) ? "wind" : /sníh|sněh/i.test(w.event) ? "snow" : /bouř/i.test(w.event) ? "storm" : "warning"} size={24} className="mt-0.5 shrink-0" style={{ color: col.ink }} />
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-bold tracking-[0.05em] uppercase" style={{ color: col.ink }}>
                {w.outlook ? "Výhled ČHMÚ" : "Výstraha ČHMÚ"} · {w.levelLabel} · {upcoming ? "nadcházející" : "platná"}
              </span>
              <strong id={headId} className="text-base">
                {w.event}
              </strong>
              <span className="text-sm text-ink-soft">
                {capTime(w.onset)}
                {w.expires ? ` – ${capTime(w.expires)}` : ""}
              </span>
              {w.description ? <span className="text-sm leading-snug text-ink-soft">{w.description}</span> : null}
              <span className="text-sm leading-snug text-ink-soft">
                <strong>Na zahradě:</strong> {gardenAdviceFor(w.event + " " + w.description)}
              </span>
              <a href={CHMI_WARNINGS_URL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center self-start text-sm font-semibold">
                Podrobnosti na chmi.cz
              </a>
            </div>
          </section>
        );
      })}
    </>,
  );
}
