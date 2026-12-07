import type { Metadata } from "next";
import Link from "next/link";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { Icon, type IconName } from "@/components/icons";
import { PublicFooter, PublicHeader } from "@/components/public/PublicShell";
import { WORK_CALENDAR } from "@/data/work-calendar";
import { capitalize, formatLong, MONTHS, MONTHS_LOC, todayISO, WEEKDAYS, WEEKDAYS_SHORT, parseISO } from "@/lib/dates";
import { TYPE_STYLES } from "@/lib/labels";
import { nameDayLine } from "@/lib/namedays";
import { createClient } from "@/lib/supabase/server";
import type { TaskType } from "@/lib/types";

export const metadata: Metadata = {
  title: { absolute: "GardenPro Trpasliczech – zahrádkářský deník a plánovač" },
  description: "Zakreslete si zahradu, zapisujte, co jste zasadili a sklidili, a každý den dostanete doporučené práce podle počasí a sezóny.",
};

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "journal", title: "Zahrádkářský deník", text: "Zápisy s fotkami a počasím. Uvidíte, co jste dělali před rokem, a kolik jste sklidili." },
  { icon: "map", title: "Plánovač 2D a 3D", text: "Zakreslete záhony i objekty a prohlédněte si zahradu v prostoru." },
  { icon: "check", title: "Doporučené úkoly", text: "Každý den seznam prací podle sezóny, počasí a toho, co pěstujete." },
  { icon: "cloud", title: "Počasí a upozornění", text: "Předpověď na týden a včasné varování před mrazem, suchem nebo bouřkou." },
  { icon: "sprout", title: "Katalog plodin", text: "Termíny výsevu a sklizně, spon, sousedé, choroby a osvědčené triky." },
  { icon: "calendar", title: "Kalendář se svátky", text: "Datum, svátek a zahradní práce na každý den v roce." },
];

const STEPS = [
  ["Založte si účet", "E-mailem, nebo jedním klepnutím přes účet Google."],
  ["Zakreslete zahradu", "Záhony, skleník, altán i bazén. Průvodce vás provede krok za krokem."],
  ["Pěstujte a zapisujte", "Každý den doporučené práce, upozornění na mráz a deník, který si pamatuje za vás."],
];

const PLANNER_POINTS = [
  "Záhony, skleník, altán, bazén, jezírko a další objekty",
  "Upozornění na plodiny, které si v sousedství nesedí",
  "Střídání plodin s doporučením na další rok",
  "Pohled na zahradu v každém ročním období",
];

type NowCard = { type: TaskType; label: string; title: string; text: string };

function shorten(text: string | null | undefined, max = 120): string {
  if (!text) return "";
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.–-]+$/, "") + "…";
}

/** "Co dělat na zahradě teď": one crop to sow, one to harvest (catalog) and one main work of the month. */
async function nowCards(month: number, day: number): Promise<NowCard[]> {
  const cards: NowCard[] = [];
  // Outside try: cookies() must be able to signal dynamic rendering to Next.js
  const supabase = await createClient();
  try {
    const cols = "crop_pk, name, short_description, sowing_text, is_common";
    const [sow, harvest] = await Promise.all([
      supabase.from("crops").select(cols).contains("sow_months", [month]).eq("is_common", true).order("name").limit(30),
      supabase.from("crops").select(cols).contains("harvest_months", [month]).eq("is_common", true).order("name").limit(30),
    ]);
    const pick = <T,>(list: T[] | null | undefined, offset = 0) => (list && list.length ? list[(day + offset) % list.length] : null);
    const s = pick(sow.data);
    const h = pick(harvest.data?.filter((c) => c.crop_pk !== s?.crop_pk), 3);
    if (s?.name) cards.push({ type: "sow", label: "Sázet", title: s.name, text: shorten(s.sowing_text || s.short_description) });
    if (h?.name) cards.push({ type: "harvest", label: "Sklízet", title: h.name, text: shorten(h.short_description) });
  } catch (err) {
    console.error("landing crops", err);
  }
  const works = (WORK_CALENDAR[month] ?? []).filter((w) => w.type !== "sow" && w.type !== "harvest");
  for (const w of works.sort((a, b) => Number(Boolean(b.main)) - Number(Boolean(a.main)))) {
    if (cards.length >= 3) break;
    cards.push({ type: w.type, label: w.type === "care" ? "Péče" : "Práce", title: w.title, text: w.meta });
  }
  return cards.slice(0, 3);
}

export default async function LandingPage() {
  const today = todayISO();
  const d = parseISO(today);
  const month = d.getMonth() + 1;
  const nameDay = nameDayLine(today);
  const longDate = `Dnes je ${WEEKDAYS[d.getDay()]} ${formatLong(today, false)}`;
  const shortDate = `${WEEKDAYS_SHORT[d.getDay()]} ${d.getDate()}. ${month}.`;
  const nameDayLower = nameDay ? nameDay.charAt(0).toLocaleLowerCase("cs-CZ") + nameDay.slice(1) : "";
  const cards = await nowCards(month, d.getDate());

  return (
    <div className="bg-surface pb-[132px] text-ink min-[600px]:pb-0">
      <a href="#obsah" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:p-3">
        Přeskočit na obsah
      </a>
      <PublicHeader nav />

      <main id="obsah">
        {/* Hero */}
        <section aria-labelledby="hero-h" className="bg-background">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-[clamp(16px,3vw,32px)] py-[clamp(28px,6vw,80px)]">
            <div className="flex flex-[1_1_420px] flex-col gap-[22px]">
              <span className="self-start rounded-full bg-primary-tint px-3 py-1.5 text-sm font-semibold text-primary-dark">
                <span className="hidden sm:inline">{longDate}</span>
                <span className="sm:hidden">{shortDate}</span>
                {nameDayLower ? ` · ${nameDayLower}` : ""}
              </span>
              <h1 id="hero-h" className="m-0 text-[clamp(30px,5vw,58px)] leading-[1.05] font-extrabold tracking-[-0.03em]">
                Váš zahrádkářský deník, plánovač a kalendář <span className="text-primary">v jednom</span>
              </h1>
              <p className="m-0 max-w-[52ch] text-[clamp(16px,1.6vw,19px)] leading-relaxed text-ink-soft">
                Zakreslete si zahradu, zapisujte, co jste zasadili a sklidili, a každý den dostanete doporučené práce podle počasí a sezóny.
              </p>
              <div className="hidden flex-wrap items-start gap-2.5 min-[600px]:flex">
                <Link href="/prihlaseni?rezim=registrace" className="btn btn-primary min-h-[52px] rounded-xl px-6 text-base">
                  Vytvořit účet
                </Link>
                <GoogleButton />
              </div>
              <span className="hidden text-sm text-muted min-[600px]:inline">Stačí e-mail, nebo se přihlaste svým účtem Google.</span>
            </div>
            <HeroPreview shortDate={shortDate} />
          </div>
        </section>

        {/* Features */}
        <section id="funkce" aria-labelledby="f-h" className="mx-auto flex max-w-[1200px] scroll-mt-4 flex-col gap-8 px-[clamp(16px,3vw,32px)] py-[clamp(40px,6vw,88px)]">
          <div className="flex max-w-[640px] flex-col gap-2.5">
            <span className="text-sm font-bold tracking-[0.06em] text-primary uppercase">Funkce</span>
            <h2 id="f-h" className="m-0 text-[clamp(24px,3.4vw,40px)] leading-[1.15] font-extrabold tracking-[-0.02em]">
              Všechno, co na zahradě potřebujete, na jednom místě
            </h2>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
            {FEATURES.map((f) => (
              <article key={f.title} className="flex flex-col gap-3 rounded-[18px] border border-border bg-surface p-[22px]">
                <span className="flex size-12 items-center justify-center rounded-[14px] bg-primary-tint text-primary">
                  <Icon name={f.icon} size={24} strokeWidth={1.8} />
                </span>
                <h3 className="m-0 text-[19px] font-bold">{f.title}</h3>
                <p className="m-0 text-[15px] leading-relaxed text-ink-soft">{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="jak" aria-labelledby="j-h" className="scroll-mt-4 border-y border-border bg-background">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-[clamp(16px,3vw,32px)] py-[clamp(40px,6vw,88px)]">
            <h2 id="j-h" className="m-0 text-[clamp(24px,3.4vw,40px)] font-extrabold tracking-[-0.02em]">
              Jak to funguje
            </h2>
            <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4 p-0">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="flex flex-col gap-2.5">
                  <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-primary text-lg font-extrabold text-on-primary">
                    {i + 1}
                  </span>
                  <strong className="text-[19px]">
                    <span className="sr-only">{i + 1}. </span>
                    {title}
                  </strong>
                  <span className="text-[15px] leading-relaxed text-ink-soft">{text}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Planner */}
        <section id="planovac" aria-labelledby="p-h" className="mx-auto flex max-w-[1200px] scroll-mt-4 flex-wrap items-center gap-10 px-[clamp(16px,3vw,32px)] py-[clamp(40px,6vw,88px)]">
          <PlannerPreview />
          <div className="flex flex-[1_1_380px] flex-col gap-4">
            <span className="text-sm font-bold tracking-[0.06em] text-primary uppercase">Plánovač zahrady</span>
            <h2 id="p-h" className="m-0 text-[clamp(24px,3.4vw,40px)] leading-[1.15] font-extrabold tracking-[-0.02em]">
              Celá zahrada ve 2D i 3D
            </h2>
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {PLANNER_POINTS.map((p) => (
                <li key={p} className="flex gap-3 text-base leading-normal">
                  <Icon name="check" size={22} strokeWidth={2.5} className="shrink-0 text-primary" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Now in the garden */}
        <section id="plodiny" aria-labelledby="s-h" className="scroll-mt-4 border-t border-border bg-background">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-[clamp(16px,3vw,32px)] py-[clamp(40px,6vw,88px)]">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="s-h" className="m-0 text-[clamp(24px,3.4vw,40px)] font-extrabold tracking-[-0.02em]">
                <span className="hidden sm:inline">Co dělat na zahradě teď</span>
                <span className="sm:hidden">Teď v {MONTHS_LOC[month - 1]}</span>
              </h2>
              <span className="text-[15px] text-muted">
                {capitalize(MONTHS[month - 1])} {d.getFullYear()}
              </span>
            </div>
            {cards.length ? (
              <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
                {cards.map((c) => {
                  const s = TYPE_STYLES[c.type];
                  return (
                    <article key={c.title} className="flex flex-col gap-2 rounded-[18px] border border-border bg-surface p-5">
                      <span className="badge self-start" style={{ background: s.bg, color: s.fg }}>
                        {c.label}
                      </span>
                      <h3 className="m-0 text-lg font-bold">{c.title}</h3>
                      {c.text ? <p className="m-0 text-[15px] leading-normal text-ink-soft">{c.text}</p> : null}
                    </article>
                  );
                })}
              </div>
            ) : null}
          </div>
        </section>

        {/* Final CTA */}
        <section aria-labelledby="cta-h" className="bg-background px-[clamp(16px,3vw,32px)] pb-[clamp(40px,6vw,80px)]">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-6 rounded-[26px] bg-[#2E7D32] p-[clamp(28px,5vw,56px)] text-white">
            <div className="flex max-w-[560px] flex-col gap-2">
              <h2 id="cta-h" className="m-0 text-[clamp(24px,3vw,36px)] font-extrabold tracking-[-0.02em]">
                Začněte svůj zahrádkářský deník
              </h2>
              <p className="m-0 text-[17px] leading-normal text-[#E2F2E3]">{ctaLine(month)}</p>
            </div>
            <div className="flex flex-wrap items-start gap-2.5">
              <Link href="/prihlaseni?rezim=registrace" className="btn min-h-[52px] rounded-xl bg-white px-6 text-base font-extrabold text-[#1F5F24] hover:bg-[#EEF6EF] hover:text-[#1F5F24]">
                Vytvořit účet
              </Link>
              <GoogleButton inverse />
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />

      {/* Mobile: CTA pinned to the bottom */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 pt-3 shadow-[0_-8px_24px_rgba(23,37,26,0.08)] backdrop-blur min-[600px]:hidden">
        <div className="flex flex-col gap-2 pb-3">
          <Link href="/prihlaseni?rezim=registrace" className="btn btn-primary min-h-[52px] w-full rounded-xl text-base">
            Vytvořit účet
          </Link>
          <GoogleButton fullWidth size="md" />
        </div>
      </div>
    </div>
  );
}

function ctaLine(month: number) {
  if (month === 12 || month <= 2) return "Zima je ideální čas zakreslit zahradu a naplánovat jaro.";
  if (month <= 5) return "Jaro je v plném proudu. Naplánujte výsevy a nic nezmeškejte.";
  if (month <= 8) return "Zapisujte sklizně a hlídejte zálivku podle počasí.";
  return "Zapište si letošní úrodu a připravte zahradu na zimu.";
}

/** Decorative dashboard mock in the hero (aria-hidden). */
function HeroPreview({ shortDate }: { shortDate: string }) {
  return (
    <div aria-hidden="true" className="relative hidden min-h-[420px] flex-[1_1_440px] min-[600px]:block">
      <div className="absolute inset-[0_40px_40px_0] flex flex-col gap-3.5 overflow-hidden rounded-[22px] border border-[#E2EBE3] bg-white p-5 text-[#17251A] shadow-[0_24px_60px_rgba(23,37,26,0.10)]">
        <div className="flex items-center justify-between">
          <span className="text-base font-extrabold">Dobré ráno, Jano</span>
          <span className="text-[13px] font-semibold text-[#2E7D32]">{shortDate}</span>
        </div>
        <div className="grid grid-cols-12 grid-rows-[repeat(6,26px)] gap-1 rounded-xl bg-[#F2F7F1] p-2.5">
          <span className="col-[1/5] row-[1/3] rounded-md bg-[#9FD0A3]" />
          <span className="col-[5/7] row-[1/3] rounded-md bg-[#B5DCB4]" />
          <span className="col-[7/10] row-[1/3] rounded-md bg-[#A9D5AC]" />
          <span className="col-[10/13] row-[1/3] rounded-md border-2 border-[#A9875A] bg-[#EAD9BC]" />
          <span className="col-[1/13] row-[3/4] my-1.5 bg-[#E8E1D3]" />
          <span className="col-[1/4] row-[4/6] rounded-md bg-[#7FBF84]" />
          <span className="col-[5/9] row-[4/7] rounded-md border-2 border-[#6FA8CC] bg-[#C4E2F3]" />
          <span className="col-[9/12] row-[4/7] rounded-md border-2 border-[#9DBFA2] bg-[#E3EFE4]" />
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <span className="font-bold">Doporučeno na dnes</span>
          <span className="flex items-center gap-2.5">
            <span className="size-[18px] rounded-md bg-[#2E7D32]" />
            <span className="text-[#5B6B5E] line-through">Shrabat listí na kompost</span>
          </span>
          <span className="flex items-center gap-2.5">
            <span className="size-[18px] rounded-md border-2 border-[#A9BDAC]" />
            Zakrýt jahodník textilií
          </span>
          <span className="flex items-center gap-2.5">
            <span className="size-[18px] rounded-md border-2 border-[#A9BDAC]" />
            Přihrnout zeminu k růžím
          </span>
        </div>
      </div>
      <div className="absolute right-0 bottom-0 flex w-[230px] flex-col gap-2 rounded-[18px] border border-[#E2EBE3] bg-white p-4 text-[#17251A] shadow-[0_16px_40px_rgba(23,37,26,0.12)]">
        <span className="text-[13px] font-bold text-[#2E7D32]">Počasí na týden</span>
        <span className="text-[30px] leading-none font-extrabold">4 °C</span>
        <span className="rounded-[10px] bg-[#FFF4E5] px-2.5 py-2 text-[13px] font-semibold text-[#6B3A00]">Mráz v úterý až −4 °C</span>
      </div>
      <div className="absolute -top-3.5 right-[70px] rounded-[14px] bg-[#2E7D32] px-3.5 py-2.5 text-[13px] font-bold text-white shadow-[0_10px_24px_rgba(46,125,50,0.3)]">
        Zápis uložen do deníku
      </div>
    </div>
  );
}

/** Isometric planner illustration (aria-hidden). */
function PlannerPreview() {
  const shadow = "shadow-[6px_6px_0_rgba(40,70,45,0.35)]";
  return (
    <div aria-hidden="true" className="flex-[1_1_440px] overflow-hidden rounded-[22px] border border-[#DCE9DD] bg-[#F2F7F1] p-[22px] [perspective:1200px]">
      <div
        className="grid aspect-[12/8] grid-cols-12 grid-rows-8 rounded-lg border-2 border-[#B9D3BC] bg-[#FAFCFA] shadow-[14px_14px_0_#C9DDCB]"
        style={{
          backgroundImage: "linear-gradient(#DFEAE0 1px, transparent 1px), linear-gradient(90deg, #DFEAE0 1px, transparent 1px)",
          backgroundSize: "calc(100% / 12) calc(100% / 8)",
          transform: "rotateX(48deg) rotateZ(-24deg) scale(0.86)",
        }}
      >
        <span className={`col-[1/5] row-[1/3] m-1 rounded-md bg-[#9FD0A3] ${shadow}`} />
        <span className={`col-[5/7] row-[1/3] m-1 rounded-md bg-[#B5DCB4] ${shadow}`} />
        <span className={`col-[7/10] row-[1/3] m-1 rounded-md bg-[#A9D5AC] ${shadow}`} />
        <span className="col-[10/13] row-[1/3] m-1 rounded-md border-2 border-[#A9875A] bg-[#EAD9BC] shadow-[16px_16px_0_rgba(40,70,45,0.35)]" />
        <span className="col-[1/13] row-[3/4] my-2 bg-[#E8E1D3]" />
        <span className={`col-[1/4] row-[4/6] m-1 rounded-md bg-[#7FBF84] ${shadow}`} />
        <span className="col-[4/8] row-[5/8] m-1 rounded-md border-[3px] border-[#6FA8CC] bg-[#C4E2F3]" />
        <span className="col-[9/12] row-[4/7] m-1 rounded-md border-2 border-[#9DBFA2] bg-[#E3EFE4] shadow-[12px_12px_0_rgba(40,70,45,0.35)]" />
        <span className="col-[1/3] row-[7/9] m-1 rounded-full border-2 border-dashed border-[#8BB98A] bg-[#C7E0C3] shadow-[18px_18px_0_rgba(40,70,45,0.25)]" />
      </div>
    </div>
  );
}
